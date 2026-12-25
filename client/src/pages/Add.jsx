import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ai, packs, questions } from '../api/index.js';
import { readExportFile } from '../api/exportImport.js';
import { useSubmit } from '../hooks/useSubmit.js';
import { toast } from '../lib/toast.js';
import { DIFFICULTIES, plural } from '../lib/words.js';
import { Difficulty, Field, Loading, PageTitle, Select, Tabs } from '../components/ui.jsx';

const FROM = { write: 'Write one', packs: 'Ready packs', leetcode: 'LeetCode link', text: 'Pasted text', file: 'From a file' };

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

// A list to look over before anything is saved
function Choose({ list, onBack }) {
  const go = useNavigate();
  const refresh = useRefresh();
  const [on, setOn] = useState(() => new Set(list.keys()));
  const { submit, busy, error } = useSubmit(async () => {
    const r = await questions.import(list.filter((_, i) => on.has(i)));
    refresh(); toast(`${plural(r.imported, 'question')} added${r.skipped ? `, ${r.skipped} could not be read` : ''}`); go('/library');
  });
  return (
    <form onSubmit={submit} className="space-y-4">
      <p>Found {plural(list.length, 'question')}. Untick what you do not want.</p>
      <ul className="max-h-[55vh] divide-y divide-rule overflow-auto border-y border-rule">{list.map((q, i) => <li key={i}><label className="flex cursor-pointer items-start gap-3 py-2.5"><input type="checkbox" className="mt-1.5 h-[18px] w-[18px] accent-[rgb(var(--pen))]" checked={on.has(i)} onChange={() => setOn((s) => { const n = new Set(s); if (!n.delete(i)) n.add(i); return n; })} /><span className="flex-1"><span className="font-semibold">{String(q.title || 'No title')}</span><span className="block text-[15px] text-soft">{String(q.topic || '')}{q.theoryAnswer ? ' with an answer' : ''}</span></span><Difficulty value={String(q.difficulty || '')} /></label></li>)}</ul>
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
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const read = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; setError(''); try { setList(await readExportFile(f)); } catch (err) { setError(err.message); } };
  if (list) return <Choose list={list} onBack={() => setList(null)} />;
  return (
    <div className="max-w-2xl space-y-4">
      <p>Choose a JSON file that was downloaded from InterviewVault. Answers, code, test cases and notes come back too.</p>
      <label className="btn btn-pen cursor-pointer focus-within:outline focus-within:outline-[3px]">Choose a file<input type="file" accept=".json,application/json" className="sr-only" onChange={read} /></label>
    </div>
  );
}
