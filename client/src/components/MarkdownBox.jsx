import { useState } from 'react';
import Markdown from './Markdown.jsx';

// Shows the text; "Edit" turns it into a field. An empty one is a field at once.
export default function MarkdownBox({ label, hideLabel, value, onChange, placeholder, rows = 8, heading: H = 'h3' }) {
  const [edit, setEdit] = useState(!value?.trim());
  return (
    <section>
      <div className={hideLabel ? 'relative z-[1] float-right ml-4' : 'mb-2 flex items-center justify-between gap-3'}>
        <H className={hideLabel ? 'sr-only' : 'text-lg'}>{label}</H>
        {(value?.trim() || !edit) && <button type="button" className="link ml-auto text-[15px]" onClick={() => setEdit((e) => !e)}>{edit ? 'Preview' : 'Edit'}<span className="sr-only"> {label}</span></button>}
      </div>
      {edit ? <textarea className={`input resize-y ${hideLabel ? 'clear-both' : ''}`} rows={Math.min(24, Math.max(rows, (value || '').split('\n').length + 1))} value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} /> : <Markdown>{value}</Markdown>}
    </section>
  );
}
