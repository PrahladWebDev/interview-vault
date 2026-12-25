import { useState } from 'react';
import { errorText } from '../lib/toast.js';

// For forms: runs once at a time and keeps the error text
export function useSubmit(fn) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e?.preventDefault?.();
    if (busy) return;
    setBusy(true); setError('');
    try { await fn(); } catch (err) { setError(errorText(err)); }
    setBusy(false);
  };
  return { submit, busy, error };
}
