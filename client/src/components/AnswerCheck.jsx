import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ai } from '../api/index.js';
import { useSubmit } from '../hooks/useSubmit.js';
import { when } from '../lib/words.js';
import Markdown from './Markdown.jsx';
import { Field, Score } from './ui.jsx';
import MicButton from './MicButton.jsx';

const Points = ({ title, items, tone }) => items?.length > 0 && <div><h4 className={`font-display font-semibold ${tone}`}>{title}</h4><ul className="list-disc pl-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul></div>;

export function CheckResult({ check }) {
  const f = check.feedback;
  return (
    <div className="space-y-3 border-l-4 border-mark pl-4">
      <p className="flex flex-wrap items-baseline gap-x-4"><Score value={check.score} /><span className="font-semibold">{f.verdict}</span></p>
      <Points title="Good" items={f.good} tone="text-green" /><Points title="Missing" items={f.missing} tone="text-amber" /><Points title="Not right" items={f.wrong} tone="text-red" />
      {f.betterAnswer && <details><summary className="cursor-pointer font-semibold text-pen">A stronger answer</summary><div className="mt-2"><Markdown>{f.betterAnswer}</Markdown></div></details>}
      {f.followUp && <p><span className="font-semibold">They may ask next: </span>{f.followUp}</p>}
    </div>
  );
}

// before: lets the page save its changes first, so the AI marks against the newest text
export default function AnswerCheck({ id, before, history }) {
  const qc = useQueryClient();
  const [answer, setAnswer] = useState('');
  const [check, setCheck] = useState(null);
  const { data: old } = useQuery({ queryKey: ['checks', id], queryFn: () => ai.checks(id), enabled: !!history });
  const { data: usage } = useQuery({ queryKey: ['ai-usage'], queryFn: ai.usage });
  const { submit, busy, error } = useSubmit(async () => {
    await before?.();
    setCheck(await ai.check(id, answer));
    qc.invalidateQueries({ queryKey: ['checks', id] }); qc.invalidateQueries({ queryKey: ['ai-usage'] }); qc.invalidateQueries({ queryKey: ['weak'] });
  });
  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-3">
        <Field area label="Your answer" value={answer} onChange={setAnswer} maxLength={8000} placeholder="Say it the way you would in the interview" />
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn btn-pen" disabled={busy || answer.trim().length < 10}>{busy ? 'Marking' : 'Check my answer'}</button>
          <MicButton onText={(t) => setAnswer((a) => (a ? `${a} ${t}` : t))} />
          {usage && <span className="text-[15px] text-soft">{Math.max(0, usage.limit - usage.used)} AI requests left today</span>}
        </div>
        {error && <p role="alert" className="text-red">{error}</p>}
      </form>
      {check && <CheckResult check={check} />}
      {history && old?.filter((c) => c._id !== check?._id).length > 0 && <div><h3 className="mb-2 text-lg">Earlier tries</h3>
        <ul className="divide-y divide-rule border-y border-rule">{old.filter((c) => c._id !== check?._id).map((c) => <li key={c._id}><details className="py-2"><summary className="flex cursor-pointer items-baseline gap-4"><Score value={c.score} size="text-xl" /><span className="min-w-0 flex-1 truncate">{c.answer}</span><span className="text-[15px] text-soft">{when(c.createdAt)}</span></summary><p className="my-3 whitespace-pre-wrap">{c.answer}</p><CheckResult check={c} /></details></li>)}</ul></div>}
    </div>
  );
}
