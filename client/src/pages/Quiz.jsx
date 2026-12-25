import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ai, questions } from '../api/index.js';
import { useSubmit } from '../hooks/useSubmit.js';
import { DIFFICULTIES } from '../lib/words.js';
import { PageTitle, Select } from '../components/ui.jsx';

export default function Quiz() {
  const qc = useQueryClient();
  const { data: f } = useQuery({ queryKey: ['facets'], queryFn: questions.facets });
  const [want, setWant] = useState({ topic: '', company: '', difficulty: '', count: '5' });
  const [quiz, setQuiz] = useState(null);
  const [at, setAt] = useState(0);
  const [picks, setPicks] = useState([]);
  const set = (k) => (v) => setWant((w) => ({ ...w, [k]: v }));
  const { submit, busy, error } = useSubmit(async () => {
    const b = Object.fromEntries(Object.entries({ ...want, count: Number(want.count) }).filter(([, v]) => v));
    setQuiz(await ai.quiz(b)); setAt(0); setPicks([]); qc.invalidateQueries({ queryKey: ['ai-usage'] });
  });
  if (!quiz) {
    return <>
      <PageTitle title="Quiz" text="Quick multiple-choice questions, made from what is in your vault." />
      <form onSubmit={submit} className="sheet max-w-2xl space-y-4 p-5 sm:p-7">
        <div className="grid gap-4 sm:grid-cols-2"><Select label="Topic" any="All topics" value={want.topic} onChange={set('topic')} options={f?.topics || []} /><Select label="Company" any="All companies" value={want.company} onChange={set('company')} options={f?.companies || []} /><Select label="Difficulty" any="All" value={want.difficulty} onChange={set('difficulty')} options={DIFFICULTIES} /><Select label="How many" value={want.count} onChange={set('count')} options={['3', '5', '8', '10']} /></div>
        {error && <p role="alert" className="text-red">{error}</p>}
        <button className="btn btn-pen" disabled={busy}>{busy ? 'Writing your quiz' : 'Start the quiz'}</button>
      </form>
    </>;
  }
  const right = quiz.filter((q, i) => picks[i] === q.correctIndex).length;
  if (at >= quiz.length) {
    return <>
      <PageTitle title={`${right} of ${quiz.length} right`} text={right === quiz.length ? 'All of them. Try a harder set.' : 'Here are the ones to look at again.'}><button className="btn btn-pen" disabled={busy} onClick={submit}>{busy ? 'Writing your quiz' : 'Another quiz like this'}</button><button className="btn" onClick={() => setQuiz(null)}>Change it</button></PageTitle>
      {error && <p role="alert" className="mb-4 text-red">{error}</p>}
      <ul className="space-y-3">{quiz.map((q, i) => picks[i] !== q.correctIndex && <li key={i} className="sheet p-5"><p className="font-semibold">{q.question}</p><p className="text-red">You said: {q.options[picks[i]]}</p><p className="text-green">Right: {q.options[q.correctIndex]}</p><p className="mt-1 text-soft">{q.explanation}</p></li>)}</ul>
    </>;
  }
  const q = quiz[at];
  const done = picks[at] !== undefined;
  return (
    <div className="mx-auto max-w-[760px]">
      <p className="mb-3 text-soft">Question {at + 1} of {quiz.length}</p>
      <article className="index-card"><div className="head px-5 py-5 sm:px-8"><h1 className="text-[1.5rem]">{q.question}</h1></div>
        <div className="space-y-2 px-5 py-5 sm:px-8">
          {q.options.map((o, i) => { const good = done && i === q.correctIndex; const bad = done && i === picks[at] && !good; return <button key={i} disabled={done} onClick={() => setPicks((p) => { const n = [...p]; n[at] = i; return n; })} className={`flex w-full items-baseline justify-between gap-3 rounded-card border px-4 py-2.5 text-left ${good ? 'border-green font-semibold text-green' : bad ? 'border-red text-red' : 'border-rule hover:enabled:border-pen'}`}><span>{o}</span>{good && <span>Right</span>}{bad && <span>Your answer</span>}</button>; })}
          {done && <div className="turn pt-3" aria-live="polite"><p className="mb-4">{q.explanation}</p><button autoFocus className="btn btn-pen" onClick={() => setAt(at + 1)}>{at + 1 < quiz.length ? 'Next question' : 'See the result'}</button></div>}
        </div></article>
    </div>
  );
}
