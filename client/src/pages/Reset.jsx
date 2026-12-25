import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { auth } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSubmit } from '../hooks/useSubmit.js';
import { toast } from '../lib/toast.js';
import AuthPage from '../components/AuthPage.jsx';
import { Field } from '../components/ui.jsx';

export default function Reset() {
  const { token } = useParams();
  const go = useNavigate();
  const { leave } = useAuth();
  const [password, setPassword] = useState('');
  const { submit, busy, error } = useSubmit(async () => { const r = await auth.reset(token, password); leave(); toast(r.message); go('/login', { replace: true }); });
  return (
    <AuthPage title="Choose a new password" text="All devices will be logged out.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="New password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={setPassword} hint="At least 8 characters, with a number." />
        {error && <p role="alert" className="text-red">{error} <Link className="link" to="/forgot-password">Get a new link</Link></p>}
        <button className="btn btn-pen w-full" disabled={busy}>{busy ? 'Saving' : 'Save password'}</button>
      </form>
    </AuthPage>
  );
}
