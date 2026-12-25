import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ai, auth } from '../api/index.js';
import { exportQuestions } from '../api/exportImport.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSubmit } from '../hooks/useSubmit.js';
import { setTheme, useTheme } from '../lib/theme.js';
import { errorText, toast } from '../lib/toast.js';
import { when } from '../lib/words.js';
import { Field, PageTitle, Select } from '../components/ui.jsx';

const Block = ({ title, text, children }) => <section className="grid gap-x-10 gap-y-3 border-t border-rule py-7 md:grid-cols-[230px_1fr]"><div><h2 className="text-xl">{title}</h2>{text && <p className="text-[15px] text-soft">{text}</p>}</div><div className="max-w-xl space-y-4">{children}</div></section>;
const Problem = ({ text }) => text && <p role="alert" className="text-red">{text}</p>;
const hourName = (h) => new Date(2026, 0, 1, h).toLocaleTimeString(undefined, { hour: 'numeric' });
const device = (ua = '') => { const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'A browser'; const o = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone or iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : ''; return o ? `${b} on ${o}` : b; };

export default function Settings() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user.name);
  const theme = useTheme();
  const { data: usage } = useQuery({ queryKey: ['ai-usage'], queryFn: ai.usage });
  const profile = useSubmit(async () => { setUser(await auth.save({ name: name.trim() })); toast('Name saved'); });
  return (
    <>
      <PageTitle title="Settings" />
      <Block title="Profile"><form onSubmit={profile.submit} className="space-y-3"><Field label="Name" maxLength={80} required value={name} onChange={setName} /><p className="text-soft">You log in with {user.email}</p><Problem text={profile.error} /><button className="btn" disabled={profile.busy || !name.trim() || name === user.name}>Save name</button></form></Block>
      <Block title="Colours"><div className="flex flex-wrap gap-2" role="group" aria-label="Colours">{[['light', 'Light'], ['dark', 'Dark'], ['system', 'Same as the device']].map(([v, l]) => <button key={v} className={`btn ${theme === v ? 'border-ink bg-mark text-[#14223d]' : ''}`} aria-pressed={theme === v} onClick={() => setTheme(v)}>{l}</button>)}</div></Block>
      <Block title="Daily reminder" text="Only on days when cards are due or an interview is near."><Reminder /></Block>
      <Block title="AI" text="Answer checks, mock interviews, quizzes and summaries."><p>{usage ? `${usage.used} of ${usage.limit} requests used today. It starts again at midnight.` : 'Loading'}</p></Block>
      <Block title="Your data"><p>Download everything as a JSON file. You can bring it back with Add a question, Upload a file.</p><button className="btn" onClick={() => exportQuestions({ format: 'json' }).catch(() => toast('The file could not be made. Try again.', 'error'))}>Download my questions</button></Block>
      <Block title="Password"><Password /></Block>
      <Block title="Devices" text="Where you are logged in."><Sessions /></Block>
      <Block title="Delete account"><Delete /></Block>
    </>
  );
}

function Reminder() {
  const qc = useQueryClient();
  const { data: r, error } = useQuery({ queryKey: ['reminder'], queryFn: auth.reminder });
  const [link, setLink] = useState('');
  const put = (x) => qc.setQueryData(['reminder'], x);
  const act = (fn) => async () => { try { await fn(); } catch (e) { toast(errorText(e), 'error'); } };
  if (error) return <p className="text-red">{errorText(error)}</p>;
  if (!r) return <p className="text-soft">Loading</p>;
  if (!r.canEmail && !r.canTelegram) return <p className="text-soft">Reminders are not set up on this server yet.</p>;
  const Check = ({ k, children }) => <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-[rgb(var(--pen))]" checked={r[k]} onChange={(e) => act(async () => put(await auth.saveReminder({ [k]: e.target.checked })))()} />{children}</label>;
  return <>
    {r.canEmail && <Check k="email">By email</Check>}
    {r.canTelegram && (r.telegramLinked ? <Check k="telegram">On Telegram</Check> : <div className="space-y-2">{link ? <><p>1. Open Telegram and press Start. 2. Come back and press Connected.</p><div className="flex gap-2"><a className="btn btn-pen" href={link} target="_blank" rel="noreferrer">Open Telegram</a><button className="btn" onClick={act(async () => { put(await auth.confirmTelegram()); setLink(''); toast('Telegram is connected'); })}>Connected</button></div></> : <button className="btn" onClick={act(async () => setLink(await auth.linkTelegram()))}>Connect Telegram</button>}</div>)}
    <div className="flex flex-wrap items-end gap-3"><Select label="Time" value={String(r.hour)} onChange={(v) => act(async () => put(await auth.saveReminder({ hour: Number(v) })))()} options={Array.from({ length: 24 }, (_, h) => [String(h), hourName(h)])} />{(r.email || r.telegram) && <button className="btn" onClick={act(async () => toast((await auth.testReminder()).message))}>Send a test</button>}</div>
    {r.timezone && <p className="text-[15px] text-soft">In your time zone, {r.timezone}.</p>}
  </>;
}

function Password() {
  const [f, setF] = useState({ password: '', newPassword: '' });
  const qc = useQueryClient();
  const { submit, busy, error } = useSubmit(async () => { const r = await auth.changePassword(f); toast(r.message); setF({ password: '', newPassword: '' }); qc.invalidateQueries({ queryKey: ['sessions'] }); });
  return <form onSubmit={submit} className="space-y-3"><Field label="Current password" type="password" autoComplete="current-password" required value={f.password} onChange={(v) => setF((x) => ({ ...x, password: v }))} /><Field label="New password" type="password" autoComplete="new-password" required minLength={8} value={f.newPassword} onChange={(v) => setF((x) => ({ ...x, newPassword: v }))} hint="At least 8 characters, with a number. Other devices are logged out." /><Problem text={error} /><button className="btn" disabled={busy}>{busy ? 'Saving' : 'Change password'}</button></form>;
}

function Sessions() {
  const { leave } = useAuth();
  const { data, error, refetch } = useQuery({ queryKey: ['sessions'], queryFn: auth.sessions });
  const end = async (s) => { try { await auth.endSession(s.id); if (s.current) leave(); else refetch(); } catch (e) { toast(errorText(e), 'error'); } };
  const others = async () => { try { await auth.endOthers(); refetch(); toast('Other devices are logged out'); } catch (e) { toast(errorText(e), 'error'); } };
  if (error) return <Problem text={errorText(error)} />;
  return <><ul className="divide-y divide-rule border-y border-rule">{data?.map((s) => <li key={s.id} className="flex items-center justify-between gap-3 py-2.5"><span><span className="font-semibold">{device(s.userAgent)}</span>{s.current && <span className="text-green"> This one</span>}<span className="block text-[15px] text-soft">Last used {when(s.lastUsedAt)}</span></span><button className="link" onClick={() => end(s)}>Log out</button></li>)}</ul>{data?.length > 1 && <button className="btn" onClick={others}>Log out all others</button>}</>;
}

function Delete() {
  const { leave } = useAuth();
  const go = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const { submit, busy, error } = useSubmit(async () => { const r = await auth.deleteAccount(password); leave(); toast(r.message); go('/login', { replace: true }); });
  if (!open) return <button className="btn btn-red" onClick={() => setOpen(true)}>Delete my account</button>;
  return <form onSubmit={submit} className="space-y-3"><p>All your questions, answers, collections and interviews will be deleted. Nobody can bring them back.</p><Field label="Your password" type="password" autoComplete="current-password" autoFocus required value={password} onChange={setPassword} /><Problem text={error} /><div className="flex gap-2"><button className="btn btn-red" disabled={busy || !password}>{busy ? 'Deleting' : 'Delete everything'}</button><button type="button" className="btn" onClick={() => setOpen(false)}>Keep my account</button></div></form>;
}
