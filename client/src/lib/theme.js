import { useSyncExternalStore } from 'react';

const KEY = 'iv-theme';
const media = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set();
const read = () => { try { return localStorage.getItem(KEY) || 'system'; } catch { return 'system'; } };
let choice = read();
const isDark = () => (choice === 'system' ? media.matches : choice === 'dark');

function apply() {
  document.documentElement.classList.toggle('dark', isDark());
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', isDark() ? '#101a30' : '#e8eef6');
  listeners.forEach((l) => l());
}
media.addEventListener('change', apply);
export function setTheme(next) { choice = next; try { localStorage.setItem(KEY, next); } catch { /* storage blocked */ } apply(); }
export const startTheme = apply;
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
export const useTheme = () => useSyncExternalStore(subscribe, () => choice);
export const useDark = () => useSyncExternalStore(subscribe, isDark);
