import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collections } from '../api/index.js';
import { useSubmit } from '../hooks/useSubmit.js';
import { errorText } from '../lib/toast.js';
import { plural } from '../lib/words.js';
import { Dialog, Empty, Field, LoadError, Loading, PageTitle } from '../components/ui.jsx';

export function CollectionForm({ start, onSave, onClose }) {
  const [name, setName] = useState(start?.name || '');
  const [description, setDescription] = useState(start?.description || '');
  const { submit, busy, error } = useSubmit(() => onSave({ name: name.trim(), description }));
  return (
    <Dialog title={start ? 'Edit collection' : 'New collection'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name" autoFocus required maxLength={100} value={name} onChange={setName} placeholder="Frontend round" /><Field area label="What is it for? (optional)" maxLength={500} value={description} onChange={setDescription} />
        {error && <p role="alert" className="text-red">{error}</p>}<button className="btn btn-pen" disabled={busy || !name.trim()}>{start ? 'Save' : 'Create collection'}</button>
      </form>
    </Dialog>
  );
}

export default function Collections() {
  const [form, setForm] = useState(false);
  const go = useNavigate();
  const qc = useQueryClient();
  const { data, error, refetch } = useQuery({ queryKey: ['collections'], queryFn: collections.list, refetchOnMount: 'always' });
  return (
    <>
      <PageTitle title="Collections" text="Questions kept together, in your own order. You can share one with a link."><Link className="btn" to="/add?from=file">Upload a file</Link><button className="btn btn-pen" onClick={() => setForm(true)}>New collection</button></PageTitle>
      {error && !data ? <LoadError error={errorText(error)} retry={refetch} /> : !data ? <Loading /> : data.length ? (
        <ul className="grid gap-x-5 gap-y-8 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((c) => (
            // Each one is a divider with its tab
            <li key={c._id} className="relative">
              <span className="absolute -top-[26px] left-4 max-w-[75%] truncate rounded-t-card border border-b-0 border-rule bg-mark px-3 font-display text-[15px] font-semibold leading-[26px] text-[#14223d]" aria-hidden>{plural(c.questionCount, 'question')}</span>
              <Link to={`/collections/${c._id}`} className="sheet flex h-full min-h-[130px] flex-col p-4 hover:border-pen">
                <h2 className="text-xl">{c.name}</h2><p className="mb-3 mt-1 line-clamp-2 text-[15px] text-soft">{c.description}</p>
                <p className="mt-auto flex justify-between text-[15px]"><span>{c.solvedCount} of {c.questionCount} solved</span>{c.shareId && <span className="text-green">Shared</span>}</p>
              </Link>
            </li>
          ))}
        </ul>
      ) : <Empty title="No collections yet" text="Put questions together for one company, one round or one weak topic. You can then revise them in order, or send the whole set to a friend."><button className="btn btn-pen" onClick={() => setForm(true)}>New collection</button></Empty>}
      {form && <CollectionForm onClose={() => setForm(false)} onSave={async (b) => { const c = await collections.add(b); qc.invalidateQueries({ queryKey: ['collections'] }); go(`/collections/${c._id}`); }} />}
    </>
  );
}
