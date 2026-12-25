import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { mocks, questions } from '../api/index.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { useSubmit } from '../hooks/useSubmit.js';
import { errorText, toast } from '../lib/toast.js';
import { when } from '../lib/words.js';
import { Difficulty, LoadError, Loading, PageTitle, Score, Select } from '../components/ui.jsx';

export default function Mocks() {
  const [params] = useSearchParams();
  const go = useNavigate();
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [pick, setPick] = useState(null);
  const [minutes, setMinutes] = useState('20');
  const search = useDebouncedValue(text.trim(), 250);
  const asked = params.get('question');
  const { data: first } = useQuery({ queryKey: ['mock-question', asked], queryFn: () => questions.one(asked), enabled: !!asked });
  useEffect(() => { if (first) setPick(first); }, [first]);
  const { data: found } = useQuery({ queryKey: ['questions', { search, limit: 6 }], queryFn: () => questions.list({ search: search || undefined, limit: 6 }) });
  const { data, error, refetch } = useQuery({ queryKey: ['mocks'], queryFn: mocks.list, refetchOnMount: 'always' });
  const start = useSubmit(async () => { const m = await mocks.start(pick._id, Number(minutes)); qc.setQueryData(['mock', m._id], m); go(`/mocks/${m._id}`); });
  const remove = async (m) => { if (!window.confirm(`Delete the interview about “${m.title}”?`)) return; try { await mocks.remove(m._id); refetch(); } catch (e) { toast(errorText(e), 'error'); } };
  return (
    <>
      <PageTitle title="Mock interviews" text="The AI plays the interviewer. Talk or type, and get a score at the end." />
      <form onSubmit={start.submit} className="index-card mb-10">
        <div className="head px-5 py-3.5 sm:px-7"><h2 className="text-xl">New interview</h2></div>
        <div className="space-y-4 px-5 py-5 sm:px-7">
          {pick ? <p className="flex flex-wrap items-center gap-3"><span className="font-display text-xl font-semibold">{pick.title}</span><Difficulty value={pick.difficulty} /><button type="button" className="link" onClick={() => setPick(null)}>Change</button></p> : <>
            <div><label className="label" htmlFor="mq">What should it be about?</label><input id="mq" type="search" className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search your questions" /></div>
            <ul className="divide-y divide-rule border-y border-rule">{found?.items.map((q) => <li key={q._id}><button type="button" className="flex w-full items-center justify-between gap-3 px-2 py-2 text-left font-semibold hover:bg-well" onClick={() => setPick(q)}>{q.title}<Difficulty value={q.difficulty} /></button></li>)}{found && !found.items.length && <li className="py-3 text-soft">{search ? 'Nothing matches.' : <>Your vault is empty. <Link className="link" to="/add">Add a question first</Link></>}</li>}</ul>
          </>}
          <div className="flex flex-wrap items-end gap-3"><Select label="Time" value={minutes} onChange={setMinutes} options={[['10', '10 minutes'], ['20', '20 minutes'], ['30', '30 minutes'], ['45', '45 minutes']]} /><button className="btn btn-pen" disabled={!pick || start.busy}>{start.busy ? 'The interviewer is joining' : 'Start the interview'}</button></div>
          {start.error && <p role="alert" className="text-red">{start.error}</p>}
        </div>
      </form>
      <h2 className="mb-2 text-xl">Earlier interviews</h2>
      {error && !data ? <LoadError error={errorText(error)} retry={refetch} /> : !data ? <Loading rows={2} /> : data.length ? <ul className="sheet">{data.map((m) => <li key={m._id} className="flex items-center gap-4 border-b border-rule px-4 py-3 last:border-0"><Link to={`/mocks/${m._id}`} className="group min-w-0 flex-1"><span className="font-semibold group-hover:text-pen group-hover:underline">{m.title}</span><span className="block text-[15px] text-soft">{when(m.createdAt)}, {m.minutes} minutes</span></Link>{m.report ? <Score value={m.report.overall} size="text-2xl" /> : <Link className="link" to={`/mocks/${m._id}`}>Go on</Link>}<button className="p-1.5 text-soft hover:text-red" onClick={() => remove(m)} aria-label={`Delete the interview about ${m.title}`}><Trash2 size={18} /></button></li>)}</ul> : <p className="sheet p-4 text-soft">Your scores will be listed here, so you can see them go up.</p>}
    </>
  );
}
