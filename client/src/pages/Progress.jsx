import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { stats } from '../api/index.js';
import { errorText } from '../lib/toast.js';
import { longDay, plural, when } from '../lib/words.js';
import { LoadError, Loading, PageTitle } from '../components/ui.jsx';

const DID = { solved: 'Solved', reviewed: 'Revised', added: 'Added', updated: 'Changed', imported: 'Imported', practiced: 'Practised' };
const iso = (d) => d.toISOString().slice(0, 10);

function Year({ days, today }) {
  const box = useRef(null);
  useEffect(() => { if (box.current) box.current.scrollLeft = box.current.scrollWidth; }, []);
  const weeks = useMemo(() => {
    const count = new Map(days.map((d) => [d.date, d.count]));
    const end = new Date(`${today}T00:00:00Z`);
    const first = new Date(end); first.setUTCDate(first.getUTCDate() - 364);
    first.setUTCDate(first.getUTCDate() - ((first.getUTCDay() + 6) % 7)); // from a Monday
    const out = [];
    for (const d = first; d <= end; d.setUTCDate(d.getUTCDate() + 1)) { if ((d.getUTCDay() + 6) % 7 === 0) out.push([]); const k = iso(d); out.at(-1).push([k, count.get(k) || 0]); }
    return out;
  }, [days, today]);
  const shade = (n) => (n === 0 ? 'bg-well border border-rule' : n < 3 ? 'bg-pen/35' : n < 6 ? 'bg-pen/65' : 'bg-pen');
  const month = (w, i) => { const m = w[0][0].slice(5, 7); return i > 0 && weeks[i - 1][0][0].slice(5, 7) !== m ? new Date(`${w[0][0]}T12:00:00`).toLocaleDateString(undefined, { month: 'short' }) : ''; };
  return (
    <div ref={box} className="overflow-x-auto pb-2" tabIndex={0} role="img" aria-label={`Practice on ${plural(days.length, 'day')} in the last year`}>
      <div className="flex w-max gap-[3px]">{weeks.map((w, i) => <div key={w[0][0]} className="w-[14px]"><span className="block h-6 w-0 whitespace-nowrap text-[14px] text-soft">{month(w, i)}</span>{w.map(([k, n]) => <span key={k} title={`${longDay(k)}: ${n || 'nothing'}`} className={`mb-[3px] block h-[14px] w-[14px] rounded-[2px] ${shade(n)}`} />)}</div>)}</div>
    </div>
  );
}

const weekName = (p) => { const [y, w] = p.split('-W').map(Number); if (!w) return new Date(`${p}-15T12:00:00`).toLocaleDateString(undefined, { month: 'short' }); const d = new Date(Date.UTC(y, 0, 4)); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + (w - 1) * 7); return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' }); };

function Bars({ rows }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.added, r.solved]));
  return (
    <div className="overflow-x-auto"><div className="flex h-56 min-w-full items-end gap-3 border-b-2 border-ink/80" style={{ width: `max(100%, ${rows.length * 56}px)` }}>
      {rows.map((r) => <div key={r.period} className="flex h-full flex-1 items-end justify-center gap-1" role="img" aria-label={`${weekName(r.period)}: ${r.added} added, ${r.solved} solved`}>{[['added', 'bg-rule'], ['solved', 'bg-pen']].map(([k, c]) => <div key={k} className="flex w-full max-w-[26px] flex-col justify-end" style={{ height: '100%' }}><span className="text-center text-[14px] leading-5">{r[k] || ''}</span><span className={`rounded-t-[2px] ${c}`} style={{ height: `${(r[k] / max) * 84}%` }} /></div>)}</div>)}
    </div><div className="flex gap-3" style={{ width: `max(100%, ${rows.length * 56}px)` }}>{rows.map((r) => <span key={r.period} className="flex-1 pt-1 text-center text-[14px] text-soft">{weekName(r.period)}</span>)}</div></div>
  );
}

export default function Progress() {
  const [period, setPeriod] = useState('week');
  const fresh = { refetchOnMount: 'always' };
  const { data: s, error, refetch } = useQuery({ queryKey: ['summary'], queryFn: stats.summary });
  const { data: a } = useQuery({ queryKey: ['analytics', period], queryFn: () => stats.analytics(period), ...fresh });
  const { data: heat } = useQuery({ queryKey: ['heatmap'], queryFn: () => stats.heatmap(365), ...fresh });
  const { data: weak } = useQuery({ queryKey: ['weak'], queryFn: stats.weak, ...fresh });
  const { data: log } = useQuery({ queryKey: ['activity'], queryFn: stats.activity, ...fresh });
  if (error && !s) return <LoadError error={errorText(error)} retry={refetch} />;
  if (!s) return <Loading />;
  const acc = a?.revisionAccuracy;
  return (
    <div className="space-y-10">
      <PageTitle title="Progress" text={`${s.solved} of ${plural(s.total, 'question')} solved. ${s.currentStreak ? `You are on day ${s.currentStreak} in a row; your best is ${s.longestStreak}.` : `Your best run is ${plural(s.longestStreak, 'day')}.`}`} />
      <section><h2 className="mb-2 text-xl">What to work on</h2>
        {!weak ? <Loading rows={2} /> : weak.length ? <ol className="sheet">{weak.map((t) => <li key={t.topic} className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-rule px-4 py-3 last:border-0"><div className="mr-auto"><Link to={`/topics/${encodeURIComponent(t.topic)}`} className="font-display text-lg font-semibold hover:text-pen hover:underline">{t.topic}</Link><p className="text-soft">{t.reasons.join('. ')}.</p></div><Link className="btn" to={`/topics/${encodeURIComponent(t.topic)}?status=pending&sort=easiest`}>Practise</Link></li>)}</ol> : <p className="sheet p-4 text-soft">No weak topic stands out. This list uses your forgotten revisions, answer scores and unsolved questions.</p>}
      </section>
      <section><h2 className="mb-2 text-xl">The last year</h2><div className="sheet p-4">{heat && <Year days={heat} today={s.today} />}<p className="mt-1 text-[15px] text-soft">Darker means more questions that day.</p></div></section>
      <section><div className="mb-2 flex flex-wrap items-center gap-3"><h2 className="mr-auto text-xl">Added and solved</h2>{[['week', 'By week'], ['month', 'By month']].map(([v, l]) => <button key={v} className={`btn ${period === v ? 'border-ink bg-mark text-[#14223d]' : ''}`} aria-pressed={period === v} onClick={() => setPeriod(v)}>{l}</button>)}</div>
        <div className="sheet p-4 sm:p-6">{a?.solveRateTimeline.length ? <><p className="mb-4 flex gap-5 text-[15px]"><span><span className="mr-2 inline-block h-3 w-3 rounded-[2px] bg-rule" />Added</span><span><span className="mr-2 inline-block h-3 w-3 rounded-[2px] bg-pen" />Solved</span></p><Bars rows={a.solveRateTimeline} /></> : <p className="text-soft">{a ? 'Nothing in this time yet.' : 'Loading'}</p>}</div></section>
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <section><h2 className="mb-2 text-xl">By difficulty</h2><ul className="sheet space-y-4 p-5">{['Easy', 'Medium', 'Hard'].map((d) => { const x = a?.difficultyBreakdown.find((y) => y.difficulty === d) || { total: 0, solved: 0 }; return <li key={d}><p className="mb-1 flex justify-between"><span className="font-semibold">{d}</span><span className="text-[15px] text-soft">{x.solved} of {x.total} solved</span></p><span className="block h-2.5 rounded-sm bg-rule"><span className={`block h-full rounded-sm ${{ Easy: 'bg-green', Medium: 'bg-amber', Hard: 'bg-red' }[d]}`} style={{ width: `${x.total ? (x.solved / x.total) * 100 : 0}%` }} /></span></li>; })}</ul>
          <h2 className="mb-2 mt-8 text-xl">Memory</h2><p className="sheet p-5">{acc?.totalReviews ? <>You remembered <span className="font-display text-xl font-semibold">{acc.overall}%</span> of {plural(acc.totalReviews, 'revision')}.</> : 'Revise a few cards to see how much you remember.'}</p></section>
        <section><h2 className="mb-2 text-xl">Lately</h2><ul className="sheet divide-y divide-rule">{log?.map((e, i) => <li key={i} className="flex justify-between gap-4 px-4 py-2.5"><span className="min-w-0"><span className="text-soft">{DID[e.type]}{e.type === 'reviewed' && e.remembered === false ? ' and forgot' : ''}</span> {e.question ? <Link className="hover:text-pen hover:underline" to={`/questions/${e.question}`}>{e.title}</Link> : e.title}</span><span className="shrink-0 text-[15px] text-soft">{when(e.at)}</span></li>)}{log && !log.length && <li className="p-4 text-soft">Nothing yet.</li>}</ul></section>
      </div>
    </div>
  );
}
