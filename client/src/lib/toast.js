import { useSyncExternalStore } from 'react';

let items = [];
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
let id = 0;

export function toast(text, kind = 'ok') {
  if (items.some((t) => t.text === text)) return;
  const t = { id: ++id, text, kind };
  items = [...items.slice(-2), t];
  emit();
  setTimeout(() => dismiss(t.id), kind === 'error' ? 7000 : 3500);
}
export const dismiss = (tid) => { items = items.filter((t) => t.id !== tid); emit(); };
export const useToasts = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => items);

// The first useful sentence from any error
export function errorText(err, fallback = 'Something went wrong. Try again.') {
  const d = err?.response?.data;
  if (d?.details?.length) { const x = d.details[0]; return typeof x === 'string' ? x : x.message; }
  if (d?.message) return d.message;
  if (err?.request && !err.response) return 'No connection to the server. Check your internet and try again.';
  return err?.response ? fallback : err?.message || fallback;
}
