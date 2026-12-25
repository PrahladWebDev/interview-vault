import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, X } from 'lucide-react';
import { dismiss, useToasts } from '../lib/toast.js';

const LEVEL = { Easy: 'text-green', Medium: 'text-amber', Hard: 'text-red' };
export const Difficulty = ({ value }) => <span className={`text-[15px] font-semibold ${LEVEL[value] || 'text-soft'}`}>{value}</span>;

export function PageTitle({ title, text, back, children }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        {back && <Link to={back[0]} className="link mb-1 inline-block text-[15px]">Back to {back[1]}</Link>}
        <h1 className="text-[2rem]">{title}</h1>
        {text && <p className="mt-1 max-w-[62ch] text-soft">{text}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

// options: ['a'] or [['value', 'Label']]
export function Select({ label, value, onChange, options, any, className = '', ...rest }) {
  const id = useId();
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="label">{label}</label>}
      <select id={id} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} aria-label={label ? undefined : any} {...rest}>
        {any !== undefined && <option value="">{any}</option>}
        {options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{l}</option>; })}
      </select>
    </div>
  );
}

// Text input; `list` offers known values but takes new ones too
export function Field({ label, hint, value, onChange, list, area, className = '', ...rest }) {
  const id = useId();
  const Tag = area ? 'textarea' : 'input';
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      <Tag id={id} className={`input ${area ? 'min-h-[110px] resize-y' : ''}`} value={value} onChange={(e) => onChange(e.target.value)} list={list ? `${id}l` : undefined} aria-describedby={hint ? `${id}h` : undefined} {...rest} />
      {list && <datalist id={`${id}l`}>{list.map((x) => <option key={x} value={x} />)}</datalist>}
      {hint && <p id={`${id}h`} className="mt-1 text-[15px] text-soft">{hint}</p>}
    </div>
  );
}

export function Dialog({ title, onClose, children, wide }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (!d.open) { d.showModal(); d.querySelector('input:not([type=checkbox]), textarea')?.focus(); } return () => d.close(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => e.target === ref.current && onClose()}
      className={`max-h-[92vh] w-[calc(100vw-24px)] ${wide ? 'max-w-3xl' : 'max-w-lg'} rounded-card border border-rule bg-card p-0 text-ink`}>
      <div className="flex items-center justify-between gap-4 border-b-2 border-red/75 px-5 py-3">
        <h2 className="text-xl">{title}</h2>
        <button type="button" onClick={onClose} className="btn btn-plain btn-icon -mr-2 text-ink" aria-label="Close"><X size={20} /></button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}

export function Menu({ label, icon, children, align = 'right', className = 'btn', name }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const out = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', out); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button type="button" className={className} aria-expanded={open} aria-label={name} onClick={() => setOpen((o) => !o)}>{icon}{label}</button>
      {open && <div className={`absolute top-full z-30 mt-1 w-64 max-w-[calc(100vw-24px)] rounded-card border border-rule bg-card p-1 shadow-xl ${align === 'right' ? 'right-0' : 'left-0'}`}>{typeof children === 'function' ? children(() => setOpen(false)) : children}</div>}
    </div>
  );
}
export const MenuItem = ({ children, hint, className = '', ...rest }) => (
  <button type="button" className={`block w-full rounded-sm px-3 py-2 text-left font-semibold hover:bg-well ${className}`} {...rest}>{children}{hint && <span className="block text-[15px] font-normal text-soft">{hint}</span>}</button>
);

// An empty screen says what to do next
export const Empty = ({ title, text, children }) => (
  <div className="index-card">
    <div className="head px-6 py-4"><h2 className="text-xl">{title}</h2></div>
    <div className="ruled px-6 pb-8 pt-0"><p className="max-w-[60ch]">{text}</p>{children && <div className="mt-[15px] flex flex-wrap gap-2 leading-normal">{children}</div>}</div>
  </div>
);
export const Loading = ({ rows = 4 }) => <div className="space-y-2" role="status" aria-label="Loading">{Array.from({ length: rows }, (_, i) => <div key={i} className="sheet h-16 animate-pulse opacity-60" />)}</div>;
export const LoadError = ({ error, retry }) => <div className="sheet p-6"><p className="mb-3">{error}</p><button className="btn" onClick={() => retry()}>Try again</button></div>;

export function StarButton({ on, onClick }) {
  return <button type="button" onClick={onClick} aria-pressed={on} aria-label={on ? 'Remove star' : 'Add star'} className="rounded-sm p-1.5 text-soft hover:text-ink"><Star size={20} className={on ? 'fill-mark text-ink' : ''} strokeWidth={1.8} /></button>;
}

export function Rating({ value, onChange }) {
  return (
    <fieldset className="flex items-center"><legend className="label">How useful is it?</legend>
      {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" onClick={() => onChange(n === value ? 0 : n)} aria-label={`${n} of 5`} aria-pressed={n <= value} className="p-1"><Star size={22} strokeWidth={1.8} className={n <= value ? 'fill-mark text-ink' : 'text-soft'} /></button>)}
    </fieldset>
  );
}

export const Tabs = ({ tabs, value, onChange }) => (
  <div role="tablist" className="flex gap-1 overflow-x-auto">
    {tabs.map((t) => <button key={t} role="tab" type="button" aria-selected={t === value} onClick={() => onChange(t)}
      className={`whitespace-nowrap rounded-t-card border border-b-0 px-3 py-2 font-semibold sm:px-4 ${t === value ? 'border-rule bg-card text-ink' : 'border-transparent text-soft hover:text-ink'}`}>{t}</button>)}
  </div>
);

export const Score = ({ value, size = 'text-4xl' }) => <span className={`font-display font-bold ${size} ${value >= 8 ? 'text-green' : value >= 5 ? 'text-amber' : 'text-red'}`}>{value}<span className="text-[0.5em] font-semibold text-soft"> of 10</span></span>;

export function Toasts() {
  const items = useToasts();
  return (
    <div className="fixed inset-x-3 bottom-20 z-50 flex flex-col items-center gap-2 lg:bottom-6" aria-live="polite">
      {items.map((t) => <div key={t.id} className={`flex max-w-lg items-start gap-3 rounded-card border-l-4 bg-ink px-4 py-3 text-card shadow-xl ${t.kind === 'error' ? 'border-red' : 'border-mark'}`}>
        <span>{t.text}</span><button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="mt-1"><X size={16} /></button></div>)}
    </div>
  );
}
