import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Volume2, VolumeX } from 'lucide-react';
import { mocks } from '../api/index.js';
import { useSubmit } from '../hooks/useSubmit.js';
import { errorText } from '../lib/toast.js';
import { dateOf } from '../lib/words.js';
import MicButton from '../components/MicButton.jsx';
import { LoadError, Loading, Score } from '../components/ui.jsx';

const synth = window.speechSynthesis;
const speak = (text) => { if (!synth) return; synth.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-IN'; synth.speak(u); };

function Clock({ from, minutes }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.round(minutes * 60 - (now - new Date(from)) / 1000);
  if (left <= 0) return <span className="font-semibold text-red">Time is up. Finish when you are ready.</span>;
  return <span role="timer" className={`font-display text-2xl font-semibold tabular-nums ${left < 120 ? 'text-red' : ''}`}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>;
}

const List = ({ title, items }) => items?.length > 0 && <div><h3 className="text-lg">{title}</h3><ul className="list-disc pl-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul></div>;

const Report = ({ m }) => (
  <article className="index-card mb-8">
    <div className="head flex flex-wrap items-end justify-between gap-4 px-5 py-4 sm:px-8"><div><p className="text-soft">Your result</p><Score value={m.report.overall} size="text-5xl" /></div>
      <dl className="flex flex-wrap gap-x-8">{[['Knowledge', 'knowledge'], ['Problem solving', 'problemSolving'], ['Communication', 'communication']].map(([l, k]) => <div key={k}><dt className="text-[15px] text-soft">{l}</dt><dd><Score value={m.report[k]} size="text-2xl" /></dd></div>)}</dl></div>
    <div className="space-y-5 px-5 py-5 sm:px-8"><p className="max-w-[66ch] text-lg">{m.report.summary}</p><div className="grid gap-5 md:grid-cols-3"><List title="What went well" items={m.report.strengths} /><List title="What to improve" items={m.report.improve} /><List title="Practise next" items={m.report.practiceNext} /></div>
      <div className="flex flex-wrap gap-2"><Link className="btn btn-pen" to={`/mocks?question=${m.question}`}>Try it again</Link><Link className="btn" to={`/questions/${m.question}`}>Open the question</Link></div></div>
  </article>
);

export default function Mock() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { data: m, error, refetch } = useQuery({ queryKey: ['mock', id], queryFn: () => mocks.one(id) });
  const [text, setText] = useState('');
  const [waiting, setWaiting] = useState('');
  const [voice, setVoice] = useState(false);
  const end = useRef(null);
  const put = (x) => { qc.setQueryData(['mock', id], x); qc.invalidateQueries({ queryKey: ['mocks'] }); qc.invalidateQueries({ queryKey: ['ai-usage'] }); };
  const reply = useSubmit(async () => {
    const said = text.trim(); if (!said) return;
    setWaiting(said); setText('');
    try { const x = await mocks.reply(id, said); put(x); if (voice) speak(x.messages.at(-1).text); } catch (e) { setText((t) => (t ? `${said} ${t}` : said)); throw e; } finally { setWaiting(''); }
  });
  const finish = useSubmit(async () => { synth?.cancel(); const x = await mocks.finish(id); put(x); ['heatmap', 'activity'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); window.scrollTo(0, 0); });
  useEffect(() => () => synth?.cancel(), []);
  const count = m?.messages.length;
  const live = m && !m.finishedAt;
  useEffect(() => { if (live) end.current?.scrollIntoView({ block: 'end' }); }, [count, waiting, live]);
  if (error && !m) return <LoadError error={error.response?.status === 404 ? 'This interview does not exist any more.' : errorText(error)} retry={refetch} />;
  if (!m) return <Loading />;
  const spoke = m.messages.some((x) => x.role === 'you');
  const Line = ({ role, children, dim }) => <li className={dim ? 'opacity-60' : ''}><span className={`mb-0.5 block font-display font-semibold ${role === 'you' ? 'text-pen' : ''}`}>{role === 'you' ? 'You' : 'Interviewer'}</span><p className={`max-w-[68ch] whitespace-pre-wrap border-l-4 pl-4 ${role === 'you' ? 'border-pen' : 'border-rule'}`}>{children}</p></li>;
  return (
    <div className="mx-auto max-w-[860px]">
      <Link to="/mocks" className="link text-[15px]">Back to mock interviews</Link>
      <header className={`z-10 mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 bg-desk py-3 ${live ? 'sticky top-[54px] lg:top-0' : ''}`}>
        <h1 className="mr-auto text-2xl">{m.title}</h1>
        {live ? <>
          <Clock from={m.createdAt} minutes={m.minutes} />
          {synth && <button className="btn btn-icon" aria-pressed={voice} aria-label="Read the interviewer aloud" title="Read the interviewer aloud" onClick={() => { if (voice) synth.cancel(); else speak(m.messages.at(-1).text); setVoice(!voice); }}>{voice ? <Volume2 size={19} /> : <VolumeX size={19} />}</button>}
          <button className="btn" disabled={!spoke || finish.busy || reply.busy} onClick={() => window.confirm('Finish the interview and get your score?') && finish.submit()}>{finish.busy ? 'Marking' : 'Finish'}</button>
        </> : <span className="text-soft">{dateOf(m.createdAt)}</span>}
      </header>
      {finish.error && <p role="alert" className="mb-4 text-red">{finish.error}</p>}
      {m.report && <Report m={m} />}
      {m.report && <h2 className="mb-4 text-xl">What was said</h2>}
      <ol className="space-y-6" aria-live={live ? 'polite' : undefined}>{m.messages.map((x, i) => <Line key={i} role={x.role}>{x.text}</Line>)}{waiting && <><Line role="you" dim>{waiting}</Line><Line role="interviewer" dim>Thinking</Line></>}</ol>
      {live && <form onSubmit={reply.submit} className="sheet sticky bottom-[70px] mt-8 p-3 lg:bottom-4">
        <label className="sr-only" htmlFor="say">Your answer</label>
        <textarea id="say" className="input min-h-[76px] resize-y" maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) reply.submit(e); }} placeholder="Think out loud, like in a real interview" />
        <div className="mt-2 flex items-center gap-2"><button className="btn btn-pen" disabled={reply.busy || finish.busy || !text.trim()}>{reply.busy ? 'Sending' : 'Answer'}</button><MicButton onText={(t) => setText((x) => (x ? `${x} ${t}` : t))} /><span className="ml-auto hidden text-[15px] text-soft sm:block">Ctrl Enter sends it</span></div>
        {reply.error && <p role="alert" className="mt-2 text-red">{reply.error}</p>}
      </form>}
      <div ref={end} className={live ? 'h-52 lg:h-6' : ''} />
    </div>
  );
}
