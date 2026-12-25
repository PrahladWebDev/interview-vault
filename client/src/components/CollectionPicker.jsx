import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collections } from '../api/index.js';
import { errorText, toast } from '../lib/toast.js';
import { Dialog } from './ui.jsx';

export default function CollectionPicker({ questionId, onClose }) {
  const qc = useQueryClient();
  const key = ['collections-for', questionId];
  const { data, isLoading } = useQuery({ queryKey: key, queryFn: () => collections.forQuestion(questionId), staleTime: 0 });
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const act = (fn) => async (e) => {
    e?.preventDefault?.(); setBusy(true);
    try { await fn(); await qc.invalidateQueries({ queryKey: key }); qc.invalidateQueries({ queryKey: ['collections'] }); qc.invalidateQueries({ queryKey: ['collection'] }); } catch (err) { toast(errorText(err), 'error'); }
    setBusy(false);
  };
  return (
    <Dialog title="Collections with this question" onClose={onClose}>
      {isLoading ? <p className="text-soft">Loading</p> : <ul className="mb-5 max-h-[45vh] divide-y divide-rule overflow-auto">
        {data?.map((c) => <li key={c._id}><label className="flex cursor-pointer items-center gap-3 py-2.5"><input type="checkbox" className="h-5 w-5 accent-[rgb(var(--pen))]" checked={c.included} disabled={busy} onChange={act(() => (c.included ? collections.take(c._id, questionId) : collections.put(c._id, [questionId])))} />{c.name}</label></li>)}
        {!data?.length && <li className="text-soft">You have no collections yet. Name the first one below.</li>}
      </ul>}
      <form className="flex gap-2" onSubmit={act(async () => { const c = await collections.add({ name: name.trim() }); await collections.put(c._id, [questionId]); setName(''); })}>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="New collection" aria-label="New collection" /><button className="btn" disabled={busy || !name.trim()}>Create</button>
      </form>
    </Dialog>
  );
}
