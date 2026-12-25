import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FolderPlus, MessagesSquare, Trash2 } from 'lucide-react';
import { ai, questions } from '../api/index.js';
import { settled, useDraft } from '../hooks/useDraft.js';
import { useSubmit } from '../hooks/useSubmit.js';
import { errorText, toast } from '../lib/toast.js';
import { BOX_DAYS, DIFFICULTIES, LEVELS, ROUNDS, dateOf } from '../lib/words.js';
import MarkdownBox from '../components/MarkdownBox.jsx';
import AnswerCheck from '../components/AnswerCheck.jsx';
import CollectionPicker from '../components/CollectionPicker.jsx';
import Markdown from '../components/Markdown.jsx';
import { Difficulty, Field, LoadError, Loading, Rating, Select, StarButton, Tabs } from '../components/ui.jsx';

const CodeTab = lazy(() => import('../components/CodeTab.jsx'));
const TABS = ['Answer', 'Code', 'Practise', 'Notes', 'Details', 'Links'];
const STATE = { saved: 'Saved', waiting: 'Saving soon', saving: 'Saving', error: 'Not saved', title: 'Give it a title to save it' };
const PARTS = [['detailed', 'How it works'], ['timeComplexity', 'Time complexity'], ['spaceComplexity', 'Space complexity'], ['edgeCases', 'Edge cases'], ['commonMistakes', 'Common mistakes'], ['interviewTips', 'Interview tips'], ['alternativeSolutions', 'Other solutions']];
const KINDS = [['docs', 'Documentation'], ['blog', 'Articles'], ['youtube', 'Videos'], ['pdf', 'PDFs']];

export default function QuestionPage() {
  const { id } = useParams();
  // Always read fresh, after any save that is still on its way
  const { data, error, refetch } = useQuery({ queryKey: ['question', id], queryFn: async () => { await settled(id); return questions.one(id); }, gcTime: 0, staleTime: Infinity, retry: 0 });
  if (error) return <LoadError error={error.response?.status === 404 || error.response?.status === 400 ? 'This question does not exist any more.' : errorText(error)} retry={refetch} />;
  if (!data) return <Loading />;
  return <Editor key={id} question={data} />;
}

function Editor({ question }) {
  const { draft, set, merge, flush, state } = useDraft(question);
  const [tab, setTab] = useState(() => (question.theoryAnswer?.trim() || !question.codeExamples?.some((c) => c.code?.trim()) ? 'Answer' : 'Code'));
  const [picker, setPicker] = useState(false);
  const qc = useQueryClient();
  const go = useNavigate();
  const id = question._id;
  const refresh = () => ['questions', 'summary', 'topics', 'companies', 'weak', 'heatmap', 'activity', 'collection', 'collections', 'graph'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const act = (fn, msg) => async () => { try { merge(await fn()); refresh(); if (msg) toast(msg); } catch (e) { toast(errorText(e), 'error'); } };
  const star = act(() => questions.star(id));
  const solve = act(() => questions.solve(id, !draft.solved), draft.solved ? 'Marked as not solved' : draft.revision.status === 'new' ? 'Solved. It is in your revision box and comes back tomorrow.' : 'Solved');
  const remove = async () => {
    if (!window.confirm(`Delete “${draft.title || 'this question'}” with its answer, code and notes? This cannot be undone.`)) return;
    try { await flush(); await questions.remove(id); refresh(); toast('Question deleted'); go('/library', { replace: true }); } catch (e) { toast(errorText(e), 'error'); }
  };
  const r = draft.revision;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Link to="/library" className="link mr-auto text-[15px]">Back to questions</Link>
        <span role="status" className={`text-[15px] ${state === 'error' || state === 'title' ? 'font-semibold text-red' : 'text-soft'}`}>{STATE[state]}</span>
        {state === 'error' && <button className="btn" onClick={flush}>Try again</button>}
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_290px]">
        <div className="min-w-0">
          <article className="index-card mb-6">
            <div className="head flex items-start gap-3 px-5 py-4 sm:px-7">
              <div className="min-w-0 flex-1">
                <label className="sr-only" htmlFor="title">Title</label>
                <textarea id="title" rows={1} maxLength={200} value={draft.title} onChange={(e) => set('title', e.target.value.replace(/\n/g, ' '))} placeholder="The question"
                  className="-mx-1 block w-full resize-none rounded-sm bg-transparent px-1 font-display text-[1.7rem] font-semibold leading-tight tracking-tight" style={{ fieldSizing: 'content' }} />
                <p className="mt-1 flex flex-wrap items-center gap-x-4 text-[15px] text-soft"><Difficulty value={draft.difficulty} />{draft.topic && <Link className="hover:underline" to={`/topics/${encodeURIComponent(draft.topic)}`}>{draft.topic}</Link>}{draft.company && <Link className="hover:underline" to={`/companies/${encodeURIComponent(draft.company)}`}>Asked at {draft.company}</Link>}
                  {draft.sourceUrl && <a className="inline-flex items-center gap-1 text-pen hover:underline" href={draft.sourceUrl} target="_blank" rel="noreferrer">Open the problem <ExternalLink size={14} /></a>}</p>
              </div>
              <StarButton on={draft.favorite} onClick={star} />
            </div>
            <div className="px-5 py-4 sm:px-7"><MarkdownBox label="Question details" hideLabel value={draft.description} onChange={(v) => set('description', v)} rows={3} placeholder="Details, an example, or what the interviewer said" /></div>
          </article>

          <Tabs tabs={TABS} value={tab} onChange={setTab} />
          <div className="sheet rounded-tl-none px-5 py-5 sm:px-7" role="tabpanel" aria-label={tab}>
            {tab === 'Answer' && <MarkdownBox label="Your answer" value={draft.theoryAnswer} onChange={(v) => set('theoryAnswer', v)} rows={12} placeholder="Write it in your own words. **Bold**, lists and `code` work here." />}
            {tab === 'Code' && <Suspense fallback={<p className="text-soft">Opening the editor</p>}><CodeTab draft={draft} set={set} flush={flush} /></Suspense>}
            {tab === 'Practise' && <Practise id={id} flush={flush} />}
            {tab === 'Notes' && <Notes draft={draft} set={set} flush={flush} />}
            {tab === 'Details' && <div className="space-y-6">{PARTS.map(([k, l]) => <MarkdownBox key={k} label={l} rows={2} value={draft.explanation?.[k]} onChange={(v) => set('explanation', { ...draft.explanation, [k]: v })} />)}</div>}
            {tab === 'Links' && <Links resources={draft.resources} set={(v) => set('resources', v)} />}
          </div>
        </div>

        <aside className="space-y-5" aria-label="About this question">
          <div className="sheet space-y-3 p-4">
            <button className={`btn w-full ${draft.solved ? '' : 'btn-pen'}`} onClick={solve}>{draft.solved ? 'Mark as not solved' : 'Mark as solved'}</button>
            <p className="text-[15px] text-soft">{!draft.solved ? 'Solved questions go into your revision box.' : r.status === 'mastered' ? 'Remembered for good. It left the box.' : `In the ${BOX_DAYS[r.stage]}-day slot. Comes back on ${dateOf(r.nextRevisionDate)}.`}</p>
            <button className="btn w-full" onClick={() => setPicker(true)}><FolderPlus size={18} />Add to a collection</button>
            <Link className="btn w-full" to={`/mocks?question=${id}`}><MessagesSquare size={18} />Mock interview</Link>
          </div>
          <Facts draft={draft} set={set} />
          <button className="btn btn-plain btn-red w-full" onClick={remove}><Trash2 size={17} />Delete question</button>
        </aside>
      </div>
      {picker && <CollectionPicker questionId={id} onClose={() => setPicker(false)} />}
    </>
  );
}

function Facts({ draft, set }) {
  const { data } = useQuery({ queryKey: ['facets'], queryFn: questions.facets });
  const [tags, setTags] = useState((draft.tags || []).join(', '));
  return (
    <div className="sheet space-y-3 p-4">
      <Rating value={draft.personalRating || 0} onChange={(v) => set('personalRating', v)} />
      <Select label="Difficulty" value={draft.difficulty} onChange={(v) => set('difficulty', v)} options={DIFFICULTIES} />
      <Field label="Topic" value={draft.topic || ''} onChange={(v) => set('topic', v)} list={data?.topics} />
      <Field label="Company" value={draft.company || ''} onChange={(v) => set('company', v)} list={data?.companies} />
      <Field label="Tags" hint="Put commas between them." value={tags} onChange={(v) => { setTags(v); set('tags', [...new Set(v.split(',').map((t) => t.trim()).filter(Boolean))]); }} />
      <Select label="Round" value={draft.round} onChange={(v) => set('round', v)} options={ROUNDS} />
      <Select label="Level" value={draft.experienceLevel} onChange={(v) => set('experienceLevel', v)} options={LEVELS} />
    </div>
  );
}

function Notes({ draft, set, flush }) {
  const [summary, setSummary] = useState('');
  const [round, setRound] = useState(0); // shows the box again after a summary is added
  const { submit, busy, error } = useSubmit(async () => { await flush(); setSummary(await ai.summary(draft._id)); });
  return (
    <div className="space-y-4">
      <MarkdownBox key={round} label="Private notes" value={draft.notes} onChange={(v) => set('notes', v)} rows={10} placeholder="Only you see these, also when you share a collection." />
      <button className="btn" onClick={submit} disabled={busy || !draft.notes?.trim()}>{busy ? 'Reading your notes' : 'Summarise my notes'}</button>
      {error && <p role="alert" className="text-red">{error}</p>}
      {summary && <div className="space-y-3 border-l-4 border-mark pl-4"><Markdown>{summary}</Markdown><button className="btn" onClick={() => { set('notes', `${draft.notes.trimEnd()}\n\n## Summary\n\n${summary}`); setSummary(''); setRound((n) => n + 1); toast('Added to your notes'); }}>Add to my notes</button></div>}
    </div>
  );
}

function Practise({ id, flush }) {
  const qc = useQueryClient();
  const [similar, setSimilar] = useState(null);
  const { submit, busy, error } = useSubmit(async () => { await flush(); setSimilar(await ai.similar(id)); });
  const add = async (s, i) => {
    try { await questions.add({ title: s.title.slice(0, 200), description: s.description, difficulty: s.difficulty, topic: s.topic || '' }); setSimilar((l) => l.map((x, n) => (n === i ? { ...x, added: true } : x))); ['questions', 'summary', 'topics', 'facets'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); } catch (e) { toast(errorText(e), 'error'); }
  };
  return (
    <div className="space-y-8">
      <AnswerCheck id={id} before={flush} history />
      <section className="border-t border-rule pt-5">
        <h3 className="mb-1 text-lg">What could they ask next?</h3>
        {!similar && <button className="btn mt-2" onClick={submit} disabled={busy}>{busy ? 'Thinking' : 'Suggest similar questions'}</button>}
        {error && <p role="alert" className="mt-2 text-red">{error}</p>}
        <ul className="divide-y divide-rule">{similar?.map((s, i) => <li key={i} className="flex items-start gap-4 py-3"><div className="min-w-0 flex-1"><p className="font-semibold">{s.title} <Difficulty value={s.difficulty} /></p><p>{s.description}</p><p className="text-[15px] text-soft">{s.whyRelated}</p></div><button className="btn" disabled={s.added} onClick={() => add(s, i)}>{s.added ? 'Added' : 'Add'}</button></li>)}</ul>
      </section>
    </div>
  );
}

function Links({ resources, set }) {
  const [kind, setKind] = useState('docs');
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const all = Object.fromEntries(KINDS.map(([k]) => [k, resources?.[k] || []]));
  const ok = /^https?:\/\/\S+$/i.test(url.trim());
  const add = (e) => { e.preventDefault(); set({ ...all, [kind]: [...all[kind], { url: url.trim(), label: label.trim() || url.trim() }] }); setUrl(''); setLabel(''); };
  return (
    <div className="space-y-6">
      {KINDS.map(([k, name]) => all[k].length > 0 && <section key={k}><h3 className="text-lg">{name}</h3><ul>{all[k].map((l, i) => <li key={i} className="flex items-center gap-2 border-b border-rule py-1.5"><a className="link min-w-0 flex-1 truncate" href={/^https?:/i.test(l.url) ? l.url : undefined} target="_blank" rel="noreferrer">{l.label || l.url}</a><button className="p-1.5 text-soft hover:text-red" aria-label={`Delete ${l.label || l.url}`} onClick={() => set({ ...all, [k]: all[k].filter((_, n) => n !== i) })}><Trash2 size={17} /></button></li>)}</ul></section>)}
      <form onSubmit={add} className="grid items-end gap-3 sm:grid-cols-2">
        <Field label="Link" type="url" value={url} onChange={setUrl} placeholder="https://" /><Field label="Name (optional)" value={label} onChange={setLabel} />
        <Select label="Kind" value={kind} onChange={setKind} options={KINDS} /><button className="btn" disabled={!ok}>Add link</button>
      </form>
    </div>
  );
}
