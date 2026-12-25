import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useSubmit } from '../hooks/useSubmit.js';
import AuthPage from '../components/AuthPage.jsx';
import { Field } from '../components/ui.jsx';

export default function Register() {
  const { register } = useAuth();
  const { state } = useLocation();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const { submit, busy, error } = useSubmit(() => register(f));
  return (
    <AuthPage title="Create your vault" text="Free. Your questions stay private unless you share a collection.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name" autoComplete="name" required maxLength={80} value={f.name} onChange={set('name')} />
        <Field label="Email" type="email" autoComplete="email" required value={f.email} onChange={set('email')} />
        <Field label="Password" type="password" autoComplete="new-password" required minLength={8} value={f.password} onChange={set('password')} hint="At least 8 characters, with a number." />
        {error && <p role="alert" className="text-red">{error}</p>}
        <button className="btn btn-pen w-full" disabled={busy}>{busy ? 'Creating' : 'Create account'}</button>
      </form>
      <p>Already have one? <Link className="link" to="/login" state={state}>Log in</Link></p>
    </AuthPage>
  );
}
