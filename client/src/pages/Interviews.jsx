import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { interviews, questions } from '../api/index.js';
import { useSubmit } from '../hooks/useSubmit.js';
import { errorText, toast } from '../lib/toast.js';
import { ROUNDS, daysFrom, inDays, plural, shortDay } from '../lib/words.js';
import { Dialog, Difficulty, Empty, Field, LoadError, Loading, PageTitle, Select } from '../components/ui.jsx';

const STATUS = [['upcoming', 'Upcoming'], ['waiting', 'Waiting for the result'], ['passed', 'Passed'], ['rejected', 'Rejected'], ['offer', 'Offer']];
const TONE = { passed: 'text-green', offer: 'text-green', rejected: 'text-red', waiting: 'text-amber' };

export default function Interviews() {
  const [params, setParams] = useSearchParams();
  const [form, setForm] = useState(null);
  const qc = useQueryClient();
  const { data, error, refetch } = useQuery({ queryKey: ['interviews'], queryFn: interviews.list, refetchOnMount: 'always' });
  if (error && !data) return <LoadError error={errorText(error)} retry={refetch} />;
  if (!data) return <Loading />;
  const { today } = data;
  const next = data.interviews.filter((i) => i.status === 'upcoming' && i.date >= today).reverse();
  const past = data.interviews.filter((i) => !next.includes(i));
  const refresh = () => { refetch(); qc.invalidateQueries({ queryKey: ['summary'] }); qc.invalidateQueries({ queryKey: ['plan'] }); };
  const save = async (b) => { if (form._id) await interviews.save(form._id, b); else { const r = await interviews.add(b); setParams({ open: r.interview._id }, { replace: true }); } refresh(); setForm(null); };
  const status = async (i, v) => { try { await interviews.save(i._id, { status: v }); refresh(); } catch (e) { toast(errorText(e), 'error'); } };
  const remove = async (i) => { if (!window.confirm(`Delete the ${i.company} interview?`)) return; try { await interviews.remove(i._id); refresh(); setForm(null); } catch (e) { toast(errorText(e), 'error'); } };
  const blank = { company: '', role: '', round: 'Technical', date: '', time: '', topics: [], notes: '', status: 'upcoming' };
  const open = params.get('open') || (next.length === 1 ? next[0]._id : '');
  return (
    <>
      <PageTitle title="Interviews" text="Add a date, and get a plan for the days before it."><button className="btn btn-pen" onClick={() => setForm(blank)}>Add an interview</button></PageTitle>
      {!data.interviews.length && <Empty title="No interviews yet" text="Add the company, the date and the topics they will ask about. Your questions are then shared out over the days you have left."><button className="btn btn-pen" onClick={() => setForm(blank)}>Add an interview</button></Empty>}
      <ul className="space-y-5">{next.map((i) => {
        const left = daysFrom(today, i.date);
        return (
          <li key={i._id} className="index-card">
            <div className="head flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 sm:px-7">
              <div className="mr-auto"><h2 className="text-2xl">{i.company}</h2><p className="text-soft">{[i.role, i.round].filter(Boolean).join(', ')}</p></div>
              <div className="sm:text-right"><p className={`font-display text-xl font-semibold ${left <= 2 ? 'text-red' : ''}`}>{inDays(left)[0].toUpperCase() + inDays(left).slice(1)}</p><p className="text-[15px] text-soft">{shortDay(i.date)}{i.time && ` at ${i.time}`}</p></div>
            </div>
            <div className="space-y-4 px-5 py-4 sm:px-7">
              {i.notes && <p className="max-w-[66ch] whitespace-pre-wrap">{i.notes}</p>}
              <div className="flex flex-wrap items-center gap-2"><button className="btn" aria-expanded={open === i._id} onClick={() => setParams(open === i._id ? { open: 'none' } : { open: i._id }, { replace: true })}>{open === i._id ? 'Hide the plan' : 'Show the plan'}</button><button className="btn" onClick={() => setForm(i)}>Edit</button><button className="btn" onClick={() => status(i, 'waiting')}>It is done</button></div>
              {open === i._id && <Plan i={i} today={today} onEdit={() => setForm(i)} />}
            </div>
          </li>
        );
      })}</ul>
      {past.length > 0 && <section className="mt-10"><h2 className="mb-2 text-xl">Earlier</h2><ul className="sheet">{past.map((i) => <li key={i._id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-rule px-4 py-3 last:border-0"><button className="group mr-auto min-w-0 text-left" onClick={() => setForm(i)}><span className="font-semibold group-hover:text-pen group-hover:underline">{i.company}</span><span className="block text-[15px] text-soft">{[i.role, i.round, shortDay(i.date)].filter(Boolean).join(', ')}</span></button><select aria-label={`Result at ${i.company}`} className={`input w-auto font-semibold ${TONE[i.status] || ''}`} value={i.status} onChange={(e) => status(i, e.target.value)}>{STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></li>)}</ul></section>}
      {form && <Form i={form} onSave={save} onDelete={() => remove(form)} onClose={() => setForm(null)} />}
    </>
  );
}

function Plan({ i, today, onEdit }) {
  const { data, error } = useQuery({ queryKey: ['plan', i._id], queryFn: () => interviews.plan(i._id), staleTime: 0 });
  if (error) return <p className="text-red">{errorText(error)}</p>;
  if (!data) return <p className="text-soft">Making the plan</p>;
  if (!data.days.length) return <p className="max-w-[62ch]">No question in your vault has the company {i.company}{i.topics.length ? ` or the topics ${i.topics.join(', ')}` : ''}. <button className="link" onClick={onEdit}>Change the topics</button> or <Link className="link" to="/add?from=packs">add a pack</Link>.</p>;
  return (
    <div>
      <p className="mb-3 text-soft">{plural(data.planned, 'question')} over {plural(data.days.length, 'day')}, unsolved ones first.{data.total > data.planned ? ` ${data.total - data.planned} more did not fit.` : ''} The plan changes as you solve them.</p>
      <ol className="space-y-4">{data.days.map((d) => <li key={d.date} className="grid gap-x-5 sm:grid-cols-[120px_1fr]"><h3 className={`pt-1.5 font-display font-semibold ${d.date === today ? 'text-pen' : ''}`}>{d.date === today ? 'Today' : shortDay(d.date)}</h3><ul className="border-l-2 border-rule pl-4">{d.questions.map((q) => <li key={q._id} className="flex items-baseline justify-between gap-3 py-1.5"><Link className="hover:text-pen hover:underline" to={`/questions/${q._id}`}>{q.title}</Link><span className="flex shrink-0 gap-3">{q.solved && <span className="text-[15px] text-green">Solved</span>}<Difficulty value={q.difficulty} /></span></li>)}</ul></li>)}</ol>
    </div>
  );
}

function Form({ i, onSave, onDelete, onClose }) {
  const [f, setF] = useState({ ...i, topics: i.topics.join(', ') });
  const { data } = useQuery({ queryKey: ['facets'], queryFn: questions.facets });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const { submit, busy, error } = useSubmit(() => onSave({ company: f.company.trim(), role: f.role, round: f.round, date: f.date, time: f.time, notes: f.notes, status: f.status, topics: [...new Set(f.topics.split(',').map((t) => t.trim()).filter(Boolean))] }));
  const typed = f.topics.split(',').map((t) => t.trim().toLowerCase());
  return (
    <Dialog title={i._id ? 'Edit interview' : 'Add an interview'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Company" autoFocus required maxLength={100} value={f.company} onChange={set('company')} list={data?.companies} />
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Role" maxLength={100} value={f.role} onChange={set('role')} placeholder="MERN developer" /><Select label="Round" any="Not known" value={f.round} onChange={set('round')} options={ROUNDS} /><Field label="Date" type="date" required value={f.date} onChange={set('date')} /><Field label="Time" type="time" value={f.time} onChange={set('time')} /></div>
        <div><Field label="Topics they may ask" value={f.topics} onChange={set('topics')} placeholder="React, Node.js, MongoDB" hint="Put commas between them. The plan uses your questions on these." />
          {data?.topics.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{data.topics.filter((t) => !typed.includes(t.toLowerCase())).slice(0, 12).map((t) => <button key={t} type="button" className="tag border border-rule hover:border-pen hover:text-pen" onClick={() => set('topics')(f.topics.trim() ? `${f.topics.replace(/[,\s]+$/, '')}, ${t}` : t)}>{t}</button>)}</div>}</div>
        {i._id && <Select label="Status" value={f.status} onChange={set('status')} options={STATUS} />}
        <Field area label="Notes" maxLength={10000} value={f.notes} onChange={set('notes')} placeholder="The job link, who you will meet, what they asked" />
        {error && <p role="alert" className="text-red">{error}</p>}
        <div className="flex justify-between"><button className="btn btn-pen" disabled={busy || !f.company.trim() || !f.date}>{busy ? 'Saving' : 'Save interview'}</button>{i._id && <button type="button" className="btn btn-plain btn-red" onClick={onDelete}>Delete</button>}</div>
      </form>
    </Dialog>
  );
}
