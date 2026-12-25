import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { questions } from '../api/index.js';
import { errorText, toast } from '../lib/toast.js';
import { BOX_DAYS, inDays, plural } from '../lib/words.js';
import AnswerCheck from '../components/AnswerCheck.jsx';
import Markdown from '../components/Markdown.jsx';
import { Difficulty, Empty, LoadError, Loading } from '../components/ui.jsx';

const EXPLAIN = [['detailed', 'How it works'], ['timeComplexity', 'Time'], ['spaceComplexity', 'Space'], ['edgeCases', 'Edge cases'], ['commonMistakes', 'Common mistakes'], ['interviewTips', 'Tips'], ['alternativeSolutions', 'Other solutions']];

export function Answer({ q }) {
  const parts = EXPLAIN.filter(([k]) => q.explanation?.[k]?.trim());
  const code = (q.codeExamples || []).filter((c) => c.code?.trim());
  if (!q.theoryAnswer?.trim() && !parts.length && !code.length) return <p className="text-soft">No answer is saved on this card yet. <Link className="link" to={`/questions/${q._id}`}>Write one</Link></p>;
  return (
    <div className="space-y-5">
      {q.theoryAnswer?.trim() && <Markdown>{q.theoryAnswer}</Markdown>}
      {code.map((c) => <pre key={c.language} className="overflow-x-auto rounded-card border border-rule bg-well p-3 font-mono text-[15px] leading-normal"><code>{c.code}</code></pre>)}
      {parts.map(([k, label]) => <div key={k}><h3 className="text-lg">{label}</h3><Markdown>{q.explanation[k]}</Markdown></div>)}
    </div>
  );
}

export default function Revise() {
  const qc = useQueryClient();
  const [cards, setCards] = useState(null);
  const [more, setMore] = useState(0);
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const [trying, setTrying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tally, setTally] = useState({ forgot: 0, hard: 0, easy: 0 });
  const [error, setError] = useState('');
  const top = useRef(null);

  const load = useCallback(async () => {
    setError(''); setCards(null);
    try { const d = await questions.due(); setCards(d.cards); setMore(d.total - d.cards.length); setAt(0); setOpen(false); } catch (e) { setError(errorText(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const q = cards?.[at];
  const rate = useCallback(async (rating) => {
    if (!q || busy) return;
    setBusy(true);
    try {
      await questions.review(q._id, rating);
      setTally((t) => ({ ...t, [rating]: t[rating] + 1 }));
      setAt((a) => a + 1); setOpen(false); setTrying(false);
      top.current?.focus();
      ['summary', 'questions', 'weak', 'heatmap'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    } catch (e) { toast(errorText(e), 'error'); }
    setBusy(false);
  }, [q, busy, qc]);

  useEffect(() => {
    const key = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /^(input|textarea|select|button|a|summary)$/i.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
      if (e.key === ' ' && !open) { e.preventDefault(); setOpen(true); }
      const r = open && { 1: 'forgot', 2: 'hard', 3: 'easy' }[e.key];
      if (r) rate(r);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [open, rate]);

  if (error) return <LoadError error={error} retry={load} />;
  if (!cards) return <Loading rows={2} />;
  const done = tally.forgot + tally.hard + tally.easy;
  if (!q) {
    if (more > 0) return <Empty title={`${done} done, ${more} left`} text="Take a breath, then go on with the rest."><button className="btn btn-pen" onClick={load}>Load the rest</button></Empty>;
    return done ? (
      <Empty title="Done for today" text={`You went over ${plural(done, 'card')}: ${tally.easy} easy, ${tally.hard} hard, ${tally.forgot} forgotten.${tally.forgot ? ' The forgotten ones come back tomorrow.' : ''}`}><Link className="btn btn-pen" to="/">Back to Today</Link><Link className="btn" to="/mocks">Try a mock interview</Link></Empty>
    ) : (
      <Empty title="No cards are due" text="A question enters the box when you mark it as solved. It comes back after 1 day, then 3, 7, 15, 30, 60 and 90."><Link className="btn btn-pen" to="/library?status=pending">Solve a question</Link></Empty>
    );
  }
  const slot = q.revision.stage;
  const RATE = [['forgot', 'Forgot', inDays(1), 'text-red'], ['hard', 'Hard', inDays(BOX_DAYS[slot]), 'text-amber'], ['easy', 'Easy', slot >= 6 ? 'remembered for good' : inDays(BOX_DAYS[slot + 1]), 'text-green']];
  return (
    <div className="mx-auto max-w-[760px]">
      <div className="mb-4 flex items-baseline justify-between"><h1 className="text-2xl">Revise</h1><p className="text-soft" aria-live="polite">Card {at + 1} of {cards.length}</p></div>
      <div className="mb-5 h-1.5 rounded-sm bg-rule" aria-hidden><div className="h-full rounded-sm bg-pen transition-[width]" style={{ width: `${(at / cards.length) * 100}%` }} /></div>
      {/* The cards behind show how many are left */}
      <div className="relative">
        {[2, 1].map((n) => cards.length - at > n && <div key={n} aria-hidden className="absolute inset-x-0 h-20 rounded-card border border-rule bg-card" style={{ top: -n * 7, left: n * 9, right: n * 9 }} />)}
        <article key={q._id} ref={top} tabIndex={-1} className="index-card relative outline-none">
          <div className="head px-5 py-5 sm:px-8">
            <p className="mb-1 flex gap-4 text-[15px] text-soft"><span>{q.topic}</span><Difficulty value={q.difficulty} /></p>
            <h2 className="text-[1.6rem]">{q.title}</h2>
          </div>
          <div className="min-h-[180px] px-5 py-5 sm:px-8">
            {q.description?.trim() && <div className="mb-5"><Markdown>{q.description}</Markdown></div>}
            {open ? <div className={`turn ${q.description?.trim() ? 'border-t border-rule pt-5' : ''}`}><Answer q={q} /></div> : trying ? <AnswerCheck id={q._id} /> : <p className="text-soft">Say your answer out loud, then turn the card.</p>}
          </div>
          <div className="sticky bottom-[64px] rounded-b-card border-t border-rule bg-card p-3 sm:px-8 lg:bottom-0">
            {open ? (
              <div className="grid grid-cols-3 gap-2">{RATE.map(([v, label, next, tone]) => <button key={v} className="btn flex-col gap-0 !whitespace-normal px-1 leading-tight" disabled={busy} onClick={() => rate(v)}><span className={`text-lg ${tone}`}>{label}</span><span className="text-[14px] font-normal text-soft">{next}</span></button>)}</div>
            ) : (
              <div className="flex gap-2"><button className="btn btn-pen flex-1" onClick={() => setOpen(true)}>Show the answer</button><button className="btn" onClick={() => setTrying((t) => !t)}>{trying ? 'Close the check' : 'Check me first'}</button></div>
            )}
          </div>
        </article>
      </div>
      <p className="mt-4 hidden text-center text-[15px] text-soft lg:block">Space turns the card. 1, 2 and 3 rate it. <Link className="link" to={`/questions/${q._id}`}>Open the question</Link></p>
    </div>
  );
}
