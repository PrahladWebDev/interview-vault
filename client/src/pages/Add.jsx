import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ai, packs, questions } from '../api/index.js';
import { readFile } from '../api/exportImport.js';
import { useSubmit } from '../hooks/useSubmit.js';
import { toast } from '../lib/toast.js';
import { DIFFICULTIES, plural } from '../lib/words.js';
import { Difficulty, Field, Loading, PageTitle, Select, Tabs } from '../components/ui.jsx';

const FROM = { write: 'Write one', packs: 'Ready packs', leetcode: 'LeetCode link', text: 'Pasted text', file: 'Upload a file' };

const useRefresh = () => { const qc = useQueryClient(); return () => ['questions', 'summary', 'facets', 'topics', 'companies', 'collections', 'packs', 'weak', 'graph', 'heatmap'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); };
const Problem = ({ text }) => text && <p role="alert" className="text-red">{text}</p>;

export default function Add() {
  const [params, setParams] = useSearchParams();
  const from = FROM[params.get('from')] ? params.get('from') : 'write';
  const Page = { write: Write, packs: Packs, leetcode: Leetcode, text: Paste, file: File }[from];
  return (
    <>
      <PageTitle title="Add questions" />
      <Tabs tabs={Object.values(FROM)} value={FROM[from]} onChange={(l) => setParams({ from: Object.keys(FROM).find((k) => FROM[k] === l) }, { replace: true })} />
      <div className="sheet rounded-tl-none p-5 sm:p-7"><Page key={from} /></div>
    </>
  );
}

function Write({ start, note }) {
  const go = useNavigate();
  const refresh = useRefresh();
  const { data } = useQuery({ queryKey: ['facets'], queryFn: questions.facets });
  const [q, setQ] = useState({ title: '', description: '', topic: '', company: '', difficulty: 'Medium', ...start });
  const [tags, setTags] = useState((start?.tags || []).join(', '));
  const set = (k) => (v) => setQ((x) => ({ ...x, [k]: v }));
  const [again, setAgain] = useState(false);
  const { submit, busy, error } = useSubmit(async () => {
    const saved = await questions.add({ ...q, title: q.title.trim(), tags: [...new Set(tags.split(',').map((t) => t.trim()).filter(Boolean))] });
    refresh(); toast('Question added');
    if (again) { setQ((x) => ({ ...x, title: '', description: '' })); document.getElementById('new-title')?.focus(); } else go(`/questions/${saved._id}`);
  });
  return (
    <form onSubmit={submit} className="max-w-2xl space-y-4">
      {note && <p className="text-soft">{note}</p>}
      <div><label className="label" htmlFor="new-title">Question</label><input id="new-title" autoFocus required maxLength={200} className="input text-lg" value={q.title} onChange={(e) => set('title')(e.target.value)} placeholder="What does the event loop do?" /></div>
      <Field area label="Details (optional)" value={q.description} onChange={set('description')} placeholder="An example, limits, or how they asked it" />
      <div className="grid gap-4 sm:grid-cols-3"><Select label="Difficulty" value={q.difficulty} onChange={set('difficulty')} options={DIFFICULTIES} /><Field label="Topic" value={q.topic} onChange={set('topic')} list={data?.topics} /><Field label="Company" value={q.company} onChange={set('company')} list={data?.companies} /></div>
      <Field label="Tags" value={tags} onChange={setTags} hint="Put commas between them." />
      <div className="flex flex-wrap gap-2"><button className="btn btn-pen" disabled={busy || !q.title.trim()} onClick={() => setAgain(false)}>Add and write the answer</button><button className="btn" disabled={busy || !q.title.trim()} onClick={() => setAgain(true)}>Add another</button></div>
    </form>
  );
}

function Packs() {
  const refresh = useRefresh();
  const { data } = useQuery({ queryKey: ['packs'], queryFn: packs.list });
  const [doing, setDoing] = useState('');
  const add = async (p) => { setDoing(p.id); try { const r = await packs.add(p.id); toast(r.added ? `${plural(r.added, 'question')} added` : 'You already have all of them'); refresh(); } catch { toast('The pack was not added. Try again.', 'error'); } setDoing(''); };
  if (!data) return <Loading rows={3} />;
  return (
    <ul className="divide-y divide-rule">
      {data.map((p) => <li key={p.id} className="flex flex-wrap items-start gap-4 py-5 first:pt-0 last:pb-0">
        <div className="min-w-[240px] flex-1"><h2 className="text-xl">{p.name}</h2><p className="text-soft">{p.about}</p><ul className="mt-2 list-disc pl-5 text-[15px]">{p.sample.map((s) => <li key={s}>{s}</li>)}<li className="text-soft">and {p.count - p.sample.length} more, each with an answer</li></ul></div>
        {p.have >= p.count ? <Link className="btn" to="/collections">In your vault</Link> : <button className="btn btn-pen" disabled={!!doing} onClick={() => add(p)}>{doing === p.id ? 'Adding' : `Add ${plural(p.count - p.have, 'question')}`}</button>}
      </li>)}
    </ul>
  );
}

function Leetcode() {
  const [url, setUrl] = useState('');
  const [found, setFound] = useState(null);
  const { submit, busy, error } = useSubmit(async () => setFound(await questions.leetcode(url)));
  if (found) return <Write start={found.question} note={found.complete ? 'Check it, then add it. The link to the problem is kept on the card.' : 'LeetCode did not answer, so the name comes from the link. Check the difficulty before you add it.'} />;
  return (
    <form onSubmit={submit} className="max-w-2xl space-y-4">
      <Field label="Link to the problem" autoFocus value={url} onChange={setUrl} placeholder="https://leetcode.com/problems/two-sum/" hint="Takes the title, difficulty and tags. The problem text stays on LeetCode." />
      <Problem text={error} /><button className="btn btn-pen" disabled={busy || !url.trim()}>{busy ? 'Reading' : 'Read the problem'}</button>
    </form>
  );
}

// A list to look over before anything is saved. With a name, it becomes a collection.
function Choose({ list, name = '', onBack }) {
  const go = useNavigate();
  const refresh = useRefresh();
  const [on, setOn] = useState(() => new Set(list.keys()));
  const [collection, setCollection] = useState(name);
  const groups = [];
  list.forEach((q, i) => { const topic = String(q.topic || 'No topic'); if (groups.at(-1)?.topic !== topic) groups.push({ topic, items: [] }); groups.at(-1).items.push(i); });
  const set = (ids, yes) => setOn((s) => { const n = new Set(s); ids.forEach((i) => (yes ? n.add(i) : n.delete(i))); return n; });
  const { submit, busy, error } = useSubmit(async () => {
    const r = await questions.import(list.filter((_, i) => on.has(i)), collection.trim());
    refresh();
    toast([r.imported ? `${plural(r.imported, 'question')} added` : 'Nothing new in this file', r.already && `${r.already} were there already`, r.skipped && `${r.skipped} could not be read`].filter(Boolean).join(', '));
    go(r.collectionId ? `/collections/${r.collectionId}/read` : '/library');
  });
  return (
    <form onSubmit={submit} className="space-y-4">
      <p>Found {plural(list.length, 'question')}. Untick what you do not want.</p>
      {name && <Field className="max-w-xl" label="Collection" maxLength={100} value={collection} onChange={setCollection} hint="Keeps the file together, in its own order. Leave it empty to add only the questions." />}
      <div className="max-h-[55vh] overflow-auto border-y border-rule">
        {groups.map((g, n) => { const count = g.items.filter((i) => on.has(i)).length; return (
          <section key={n}>
            <label className="sticky top-0 flex cursor-pointer items-center gap-3 border-b border-rule bg-well px-2 py-2 font-display font-semibold"><input type="checkbox" className="h-[18px] w-[18px] accent-[rgb(var(--pen))]" checked={count === g.items.length} ref={(el) => { if (el) el.indeterminate = count > 0 && count < g.items.length; }} onChange={() => set(g.items, count < g.items.length)} /><span className="flex-1">{g.topic}</span><span className="text-[15px] font-normal text-soft">{count} of {g.items.length}</span></label>
            <ul className="divide-y divide-rule border-b border-rule">{g.items.map((i) => { const q = list[i]; return <li key={i}><label className="flex cursor-pointer items-start gap-3 px-2 py-2"><input type="checkbox" className="mt-1.5 h-[18px] w-[18px] accent-[rgb(var(--pen))]" checked={on.has(i)} onChange={() => set([i], !on.has(i))} /><span className="flex-1">{String(q.title || 'No title')}{!q.theoryAnswer && !name && <span className="block text-[15px] text-soft">No written answer</span>}</span>{q.difficulty && <Difficulty value={String(q.difficulty)} />}</label></li>; })}</ul>
          </section>); })}
      </div>
      <Problem text={error} /><div className="flex gap-2"><button className="btn btn-pen" disabled={busy || !on.size}>{busy ? 'Adding' : `Add ${plural(on.size, 'question')}`}</button><button type="button" className="btn" onClick={onBack}>Back</button></div>
    </form>
  );
}

function Paste() {
  const [text, setText] = useState('');
  const [list, setList] = useState(null);
  const { submit, busy, error } = useSubmit(async () => { const l = await ai.parse(text); if (!l.length) throw new Error('No questions were found in this text.'); setList(l); });
  if (list) return <Choose list={list} onBack={() => setList(null)} />;
  return (
    <form onSubmit={submit} className="max-w-2xl space-y-4">
      <Field area label="Text with questions in it" autoFocus rows={10} maxLength={12000} value={text} onChange={setText} placeholder="A list from a friend, an interview experience, your old notes" hint="The AI only picks out the questions. You choose which ones to keep." />
      <Problem text={error} /><button className="btn btn-pen" disabled={busy || text.trim().length < 10}>{busy ? 'Looking for questions' : 'Find the questions'}</button>
    </form>
  );
}

function File() {
  const [found, setFound] = useState(null);
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const read = async (f) => { if (!f) return; setError(''); try { setFound(await readFile(f)); } catch (err) { setError(err.message); } };
  if (found) return <Choose list={found.questions} name={found.name} onBack={() => setFound(null)} />;
  return (
    <div className="max-w-2xl space-y-5">
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]); }} className={`rounded-card border-2 border-dashed px-5 py-9 text-center ${over ? 'border-pen bg-well' : 'border-rule'}`}>
        <p className="mb-3 font-display text-lg font-semibold">Your preparation notes as a Markdown file</p>
        <label className="btn btn-pen cursor-pointer focus-within:outline focus-within:outline-[3px]">Choose a file<input type="file" accept=".md,.markdown,.txt,.json,text/markdown,text/plain,application/json" className="sr-only" onChange={(e) => { const f = e.target.files[0]; read(f); e.target.value = ''; }} /></label>
        <p className="mt-3 text-[15px] text-soft">Or drop it here. .md, .txt or a JSON download from InterviewVault.</p>
      </div>
      <Problem text={error} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div><h2 className="mb-1 text-lg">How a file is read</h2><p className="text-soft">Each heading with text below it becomes a card. The heading above it becomes the topic. You see the list before anything is saved, and no AI is used.</p></div>
        <pre className="overflow-x-auto rounded-card border border-rule bg-well p-3 font-mono text-[15px] leading-normal">{'# My preparation\n## JavaScript\n### Q1. What is a closure?\nA function that remembers\nits outer variables.'}</pre>
      </div>
    </div>
  );
}
