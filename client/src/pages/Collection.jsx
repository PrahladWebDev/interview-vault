import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, X } from 'lucide-react';
import { collections, questions } from '../api/index.js';
import { exportCollection } from '../api/exportImport.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { errorText, toast } from '../lib/toast.js';
import { plural } from '../lib/words.js';
import QuestionRow from '../components/QuestionRow.jsx';
import { CollectionForm } from './Collections.jsx';
import { Dialog, Difficulty, Empty, LoadError, Loading, Menu, MenuItem, PageTitle } from '../components/ui.jsx';

function Row({ q, onRemove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: q._id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={isDragging ? 'relative z-10 bg-well shadow-lg' : ''}>
      <QuestionRow q={q} aside={<button className="p-1.5 text-soft hover:text-red" onClick={onRemove} aria-label={`Take ${q.title} out`}><X size={18} /></button>}>
        <button className="cursor-grab touch-none p-1 text-soft" aria-label={`Move ${q.title}`} {...attributes} {...listeners}><GripVertical size={18} /></button>
      </QuestionRow>
    </div>
  );
}

export default function Collection() {
  const { id } = useParams();
  const go = useNavigate();
  const qc = useQueryClient();
  const key = ['collection', id];
  const [open, setOpen] = useState('');
  const { data: c, error, refetch } = useQuery({ queryKey: key, queryFn: () => collections.one(id), refetchOnMount: 'always' });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(TouchSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  if (error && !c) return <LoadError error={error.response?.status === 404 ? 'This collection does not exist any more.' : errorText(error)} retry={refetch} />;
  if (!c) return <Loading />;

  const show = (list) => qc.setQueryData(key, { ...c, questions: list });
  // Shows the change at once and takes it back if it could not be saved
  const change = async (list, fn) => { show(list); try { await fn(); qc.invalidateQueries({ queryKey: ['collections'] }); } catch (e) { toast(errorText(e), 'error'); refetch(); } };
  const drop = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const at = (x) => c.questions.findIndex((q) => q._id === x);
    const list = arrayMove(c.questions, at(active.id), at(over.id));
    change(list, () => collections.order(id, list.map((q) => q._id)));
  };
  const remove = async () => { if (!window.confirm(`Delete the collection “${c.name}”? The questions stay in your vault.`)) return; try { await collections.remove(id); qc.invalidateQueries({ queryKey: ['collections'] }); toast('Collection deleted'); go('/collections', { replace: true }); } catch (e) { toast(errorText(e), 'error'); } };
  const solved = c.questions.filter((q) => q.solved).length;
  return (
    <>
      <PageTitle title={c.name} text={c.description} back={['/collections', 'collections']}>
        {c.questions.length > 0 && <Link className="btn btn-pen" to={`/collections/${id}/read`}>Read all</Link>}
        <button className="btn" onClick={() => setOpen('add')}>Add questions</button>
        <button className="btn" onClick={() => setOpen('share')}>{c.shareId ? 'Shared' : 'Share'}</button>
        <Menu label="More">{(close) => <><MenuItem onClick={() => { close(); setOpen('edit'); }}>Edit name</MenuItem>{[['pdf', 'PDF'], ['markdown', 'Markdown'], ['json', 'JSON']].map(([f, l]) => <MenuItem key={f} onClick={() => { close(); exportCollection(id, c.name, { format: f }).catch(() => toast('The file could not be made. Try again.', 'error')); }}>Download as {l}</MenuItem>)}<MenuItem className="text-red" onClick={() => { close(); remove(); }}>Delete collection</MenuItem></>}</Menu>
      </PageTitle>
      {c.questions.length ? <>
        <p className="mb-2 text-soft">{solved} of {c.questions.length} solved. Drag the dots to change the order.</p>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={drop}><SortableContext items={c.questions.map((q) => q._id)} strategy={verticalListSortingStrategy}>
          <ul className="sheet [&>div:last-child>li]:border-0 [&>div>li]:border-b">{c.questions.map((q) => <Row key={q._id} q={q} onRemove={() => change(c.questions.filter((x) => x._id !== q._id), () => collections.take(id, q._id))} />)}</ul>
        </SortableContext></DndContext>
      </> : <Empty title="Nothing in here yet" text="Pick questions from your vault. A question can be in more than one collection."><button className="btn btn-pen" onClick={() => setOpen('add')}>Add questions</button></Empty>}
      {open === 'add' && <AddTo c={c} onClose={() => setOpen('')} onAdd={async (q) => { const n = await collections.put(id, [q]); qc.invalidateQueries({ queryKey: key }); qc.invalidateQueries({ queryKey: ['collections'] }); return n; }} />}
      {open === 'edit' && <CollectionForm start={c} onClose={() => setOpen('')} onSave={async (b) => { await collections.save(id, b); await refetch(); qc.invalidateQueries({ queryKey: ['collections'] }); setOpen(''); }} />}
      {open === 'share' && <Share c={c} onClose={() => setOpen('')} onChange={() => { refetch(); qc.invalidateQueries({ queryKey: ['collections'] }); }} />}
    </>
  );
}

function AddTo({ c, onAdd, onClose }) {
  const [text, setText] = useState('');
  const search = useDebouncedValue(text.trim(), 250);
  const { data } = useQuery({ queryKey: ['questions', { search, limit: 50 }], queryFn: () => questions.list({ search: search || undefined, limit: 50 }) });
  const have = new Set(c.questions.map((q) => q._id));
  const [busy, setBusy] = useState('');
  const add = async (q) => { setBusy(q._id); try { await onAdd(q._id); } catch (e) { toast(errorText(e), 'error'); } setBusy(''); };
  return (
    <Dialog title={`Add to ${c.name}`} onClose={onClose} wide>
      <input autoFocus type="search" className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search your questions" aria-label="Search your questions" />
      <ul className="mt-3 max-h-[55vh] min-h-[180px] divide-y divide-rule overflow-auto">
        {data?.items.map((q) => <li key={q._id} className="flex items-center gap-3 py-2"><span className="min-w-0 flex-1"><span className="font-semibold">{q.title}</span> <span className="text-[15px] text-soft">{q.topic}</span></span><Difficulty value={q.difficulty} />{have.has(q._id) ? <span className="w-[72px] text-center text-green">Added</span> : <button className="btn w-[72px]" disabled={busy === q._id} onClick={() => add(q)}>Add</button>}</li>)}
        {data && !data.items.length && <li className="py-4 text-soft">{search ? 'Nothing matches.' : <>Your vault is empty. <Link className="link" to="/add">Add a question</Link></>}</li>}
      </ul>
    </Dialog>
  );
}

function Share({ c, onChange, onClose }) {
  const [busy, setBusy] = useState(false);
  const link = c.shareId && `${window.location.origin}/shared/${c.shareId}`;
  const act = (fn) => async () => { setBusy(true); try { await fn(); onChange(); } catch (e) { toast(errorText(e), 'error'); } setBusy(false); };
  const copy = async () => { try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch { document.getElementById('share-link').select(); toast('Press Ctrl C to copy the link'); } };
  return (
    <Dialog title="Share this collection" onClose={onClose}>
      <div className="space-y-4">
        <p>Anyone with the link can read the {plural(c.questions.length, 'question')} with answers and code, without an account.</p>
        <p className="text-soft">Your notes, companies, ratings and progress are never shown. Only your first name is.</p>
        {link ? <><div className="flex gap-2"><input id="share-link" readOnly className="input" value={link} aria-label="Link" onFocus={(e) => e.target.select()} /><button className="btn btn-pen" onClick={copy}>Copy link</button></div><button className="btn btn-red" disabled={busy} onClick={act(() => collections.unshare(c._id))}>Stop sharing</button></>
          : <button className="btn btn-pen" disabled={busy} onClick={act(() => collections.share(c._id))}>Make a link</button>}
      </div>
    </Dialog>
  );
}
