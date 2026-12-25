import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useSubmit } from '../hooks/useSubmit.js';
import AuthPage from '../components/AuthPage.jsx';
import { Field } from '../components/ui.jsx';

export default function Login() {
  const { login } = useAuth();
  const { state } = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { submit, busy, error } = useSubmit(() => login({ email, password }));
  return (
    <AuthPage title="Log in" text="Your cards are waiting.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" type="email" autoComplete="email" required value={email} onChange={setEmail} />
        <Field label="Password" type="password" autoComplete="current-password" required value={password} onChange={setPassword} />
        {error && <p role="alert" className="text-red">{error}</p>}
        <button className="btn btn-pen w-full" disabled={busy}>{busy ? 'Logging in' : 'Log in'}</button>
      </form>
      <p className="flex flex-wrap justify-between gap-2"><Link className="link" to="/forgot-password">Forgot password?</Link><Link className="link" to="/register" state={state}>Create an account</Link></p>
    </AuthPage>
  );
}
