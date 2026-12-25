import { useState } from 'react';
import { Link } from 'react-router-dom';
import { auth } from '../api/index.js';
import { useSubmit } from '../hooks/useSubmit.js';
import AuthPage from '../components/AuthPage.jsx';
import { Field } from '../components/ui.jsx';

export default function Forgot() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState('');
  const { submit, busy, error } = useSubmit(async () => setSent((await auth.forgot(email)).message));
  return (
    <AuthPage title="Forgot password" text={sent ? '' : 'We send you a link to choose a new one.'}>
      {sent ? <p role="status">{sent} It works for 30 minutes. Check the spam folder too.</p> : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email" type="email" autoComplete="email" required value={email} onChange={setEmail} />
          {error && <p role="alert" className="text-red">{error}</p>}
          <button className="btn btn-pen w-full" disabled={busy}>{busy ? 'Sending' : 'Send the link'}</button>
        </form>
      )}
      <Link className="link inline-block" to="/login">Back to log in</Link>
    </AuthPage>
  );
}
