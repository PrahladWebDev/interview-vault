import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { questions } from '../api/index.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { Dialog, Difficulty } from './ui.jsx';

export default function SearchBox({ onClose }) {
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const q = useDebouncedValue(text.trim(), 200);
  const go = useNavigate();
  const { data = [], isFetching, isError } = useQuery({ queryKey: ['search', q], queryFn: () => questions.search(q), enabled: q.length > 1, placeholderData: keepPreviousData });
  const found = q.length > 1 ? data : [];
  const open = (r) => { onClose(); go(`/questions/${r._id}`); };
  const key = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt((a) => Math.min(a + 1, found.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => Math.max(a - 1, 0)); }
    if (e.key === 'Enter' && found[at]) open(found[at]);
  };
  return (
    <Dialog title="Search your questions" onClose={onClose} wide>
      <input autoFocus className="input text-lg" value={text} onChange={(e) => { setText(e.target.value); setAt(0); }} onKeyDown={key} placeholder="A title, a tag, a word from your notes or code" aria-label="Search" />
      <ul className="mt-3 min-h-[180px]">
        {found.map((r, i) => (
          <li key={r._id}><button className={`block w-full rounded-sm px-3 py-2 text-left ${i === at ? 'bg-well' : ''}`} onMouseEnter={() => setAt(i)} onClick={() => open(r)}>
            <span className="flex items-baseline justify-between gap-3"><span className="font-semibold">{r.title}</span><Difficulty value={r.difficulty} /></span>
            <span className="block truncate text-[15px] text-soft">{r.snippet || [r.topic, r.company].filter(Boolean).join(', ')}</span>
          </button></li>
        ))}
        {q.length > 1 && !found.length && <li className="px-3 py-4 text-soft">{isError ? 'Search did not answer. Try again.' : isFetching ? 'Searching' : `Nothing has “${q}” in it.`}</li>}
      </ul>
    </Dialog>
  );
}
