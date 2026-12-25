import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { collections, questions } from '../api/index.js';
import { exportQuestions } from '../api/exportImport.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { errorText, toast } from '../lib/toast.js';
import { DIFFICULTIES, LANGUAGES, SORTS, plural } from '../lib/words.js';
import QuestionRow from '../components/QuestionRow.jsx';
import { Empty, LoadError, Loading, Menu, MenuItem, PageTitle, Select } from '../components/ui.jsx';

const STATUS = [['solved', 'Solved'], ['pending', 'Not solved'], ['due', 'Due today']];

// All questions. Also used for one topic and one company.
export default function Library({ kind }) {
  const { name } = useParams();
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('search') || '');
  const [picked, setPicked] = useState(() => new Set());
  const search = useDebouncedValue(text.trim(), 300);
  const qc = useQueryClient();
  const get = (k) => params.get(k) || '';
  const change = (k, v) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); if (k !== 'page') n.delete('page'); return n; }, { replace: k !== 'page' });
  useEffect(() => { if (search !== get('search')) change('search', search); }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const page = Number(get('page')) || 1;
  const filters = Object.fromEntries(['status', 'difficulty', 'topic', 'company', 'tags', 'language', 'favorite', 'search', 'sort'].map((k) => [k, get(k)]).filter(([, v]) => v));
  if (kind) filters[kind] = name;
  const query = { ...filters, page, limit: 30 };
  const { data, error, refetch, isPlaceholderData } = useQuery({ queryKey: ['questions', query], queryFn: () => questions.list(query), placeholderData: keepPreviousData, refetchOnMount: 'always' });
  const { data: facets } = useQuery({ queryKey: ['facets'], queryFn: questions.facets });
  const { data: cols } = useQuery({ queryKey: ['collections'], queryFn: collections.list, enabled: picked.size > 0 });
  const filtered = Object.keys(filters).some((k) => k !== 'sort' && k !== kind);
  const toggle = (id) => setPicked((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const clear = () => { setText(''); setParams({}, { replace: true }); };
  const save = async (format) => { try { await exportQuestions({ format, ids: picked.size ? [...picked] : undefined }); } catch { toast('The file could not be made. Try again.', 'error'); } };
  const put = async (c) => { try { await collections.put(c._id, [...picked]); toast(`${plural(picked.size, 'question')} added to ${c.name}`); setPicked(new Set()); qc.invalidateQueries({ queryKey: ['collections'] }); qc.invalidateQueries({ queryKey: ['collection'] }); } catch (e) { toast(errorText(e), 'error'); } };

  const more = ['difficulty', 'topic', 'company', 'tags', 'language', 'favorite'].filter((k) => k !== kind && get(k)).length;
  const items = data?.items;
  return (
    <>
      <PageTitle title={kind ? name : 'Questions'} back={kind && [kind === 'topic' ? '/topics' : '/companies', kind === 'topic' ? 'topics' : 'companies']} text={data && plural(data.pagination.total, 'question')}>
        <Menu label="Download" icon={<Download size={17} />}>{(close) => [['json', 'JSON', 'A backup you can import again'], ['markdown', 'Markdown', 'For Notion, Obsidian or GitHub'], ['pdf', 'PDF', 'To read or print']].map(([f, l, h]) => <MenuItem key={f} hint={h} onClick={() => { close(); save(f); }}>{picked.size ? `${picked.size} picked as ${l}` : `All as ${l}`}</MenuItem>)}</Menu>
      </PageTitle>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_170px_200px]">
        <input type="search" className="input col-span-2 sm:col-span-1" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search titles, answers, notes and tags" aria-label="Search questions" />
        <Select any="Any status" value={get('status')} onChange={(v) => change('status', v)} options={STATUS} />
        <select className="input" aria-label="Sort" value={get('sort') || 'newest'} onChange={(e) => change('sort', e.target.value === 'newest' ? '' : e.target.value)}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      <details className="mb-5" open={more > 0 || undefined}>
        <summary className="cursor-pointer font-semibold text-pen">More filters{more ? ` (${more} on)` : ''}</summary>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Select any="Any difficulty" value={get('difficulty')} onChange={(v) => change('difficulty', v)} options={DIFFICULTIES} />
          {kind !== 'topic' && <Select any="Any topic" value={get('topic')} onChange={(v) => change('topic', v)} options={facets?.topics || []} />}
          {kind !== 'company' && <Select any="Any company" value={get('company')} onChange={(v) => change('company', v)} options={facets?.companies || []} />}
          <Select any="Any tag" value={get('tags')} onChange={(v) => change('tags', v)} options={facets?.tags || []} />
          <Select any="Any language" value={get('language')} onChange={(v) => change('language', v)} options={LANGUAGES} />
          <Select any="Starred or not" value={get('favorite')} onChange={(v) => change('favorite', v)} options={[['true', 'Starred']]} />
        </div>
      </details>

      {picked.size > 0 && <div className="sheet sticky top-14 z-10 mb-3 flex flex-wrap items-center gap-3 border-pen px-4 py-2 lg:top-2"><span className="mr-auto font-semibold">{picked.size} picked</span>
        <Menu label="Add to a collection">{(close) => (cols?.length ? <div className="max-h-72 overflow-auto">{cols.map((c) => <MenuItem key={c._id} onClick={() => { close(); put(c); }}>{c.name}</MenuItem>)}</div> : <p className="p-3 text-soft">{cols ? 'You have no collections yet.' : 'Loading'} <Link className="link" to="/collections">Collections</Link></p>)}</Menu>
        <button className="btn btn-plain" onClick={() => setPicked(new Set())}>Clear</button></div>}

      {error && !items ? <LoadError error={errorText(error)} retry={refetch} /> : !items ? <Loading rows={6} /> : items.length ? (
        <ul className={`sheet ${isPlaceholderData ? 'opacity-60' : ''}`}>{items.map((q) => <QuestionRow key={q._id} q={q}><input type="checkbox" className="h-[18px] w-[18px] accent-[rgb(var(--pen))]" checked={picked.has(q._id)} onChange={() => toggle(q._id)} aria-label={`Pick ${q.title}`} /></QuestionRow>)}</ul>
      ) : filtered ? <Empty title="Nothing matches" text="No question fits all of these filters."><button className="btn btn-pen" onClick={clear}>Clear the filters</button></Empty>
        : <Empty title="No questions yet" text="Add your own, paste a list, or start from a ready pack."><Link className="btn btn-pen" to="/add">Add a question</Link><Link className="btn" to="/add?from=packs">See the packs</Link></Empty>}

      {data?.pagination.totalPages > 1 && <nav aria-label="Pages" className="mt-5 flex items-center justify-between"><button className="btn" disabled={page <= 1} onClick={() => change('page', page - 1)}>Earlier page</button><span className="text-soft">Page {page} of {data.pagination.totalPages}</span><button className="btn" disabled={!data.pagination.hasMore} onClick={() => { change('page', page + 1); window.scrollTo(0, 0); }}>Next page</button></nav>}
    </>
  );
}
