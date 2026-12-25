import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collections, questions } from '../api/index.js';
import { errorText, toast } from '../lib/toast.js';
import { plural } from '../lib/words.js';
import Markdown from '../components/Markdown.jsx';
import { Answer } from './Revise.jsx';
import { Empty, LoadError, Loading, PageTitle } from '../components/ui.jsx';

// The whole collection on one page, by topic, with every answer
export default function Read() {
  const { id } = useParams();
  const qc = useQueryClient();
  const key = ['collection', id, 'read'];
  const [find, setFind] = useState('');
  const [open, setOpen] = useState(() => new Set());
  const { data: c, error, refetch } = useQuery({ queryKey: key, queryFn: () => collections.read(id), refetchOnMount: 'always' });
  if (error && !c) return <LoadError error={error.response?.status === 404 ? 'This collection does not exist any more.' : errorText(error)} retry={refetch} />;
  if (!c) return <Loading rows={8} />;

  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = c.questions.filter((q) => { const t = `${q.title} ${q.topic} ${q.theoryAnswer}`.toLowerCase(); return words.every((w) => t.includes(w)); });
  const groups = [];
  shown.forEach((q) => { const topic = q.topic || 'No topic'; const g = groups.find((x) => x.topic === topic); if (g) g.items.push(q); else groups.push({ topic, items: [q] }); });
  const allOpen = shown.length > 0 && shown.every((q) => open.has(q._id));
  const toggle = (qid, yes) => setOpen((s) => { if (s.has(qid) === yes) return s; const n = new Set(s); if (yes) n.add(qid); else n.delete(qid); return n; });
  const solve = async (q) => {
    try {
      await questions.solve(q._id, !q.solved);
      qc.setQueryData(key, (o) => ({ ...o, questions: o.questions.map((x) => (x._id === q._id ? { ...x, solved: !q.solved } : x)) }));
      ['summary', 'questions', 'collections', 'topics'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      if (!q.solved) toast('In your revision box');
    } catch (e) { toast(errorText(e), 'error'); }
  };
  const known = c.questions.filter((q) => q.solved).length;

  return (
    <>
      <PageTitle title={c.name} back={[`/collections/${id}`, 'the collection']} text={`${plural(c.questions.length, 'question')}, ${known} known. A card you know goes into your revision box.`}>
        <button className="btn" onClick={() => setOpen(allOpen ? new Set() : new Set(shown.map((q) => q._id)))}>{allOpen ? 'Close all answers' : 'Open all answers'}</button>
      </PageTitle>
      <div className="grid items-start gap-6 lg:grid-cols-[230px_1fr]">
        <div className="space-y-3 lg:sticky lg:top-6">
          <input type="search" className="input" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find in these" aria-label="Find in these questions" />
          {groups.length > 1 && <nav aria-label="Topics" className="hidden max-h-[calc(100vh-130px)] overflow-auto lg:block">{groups.map((g, i) => <a key={g.topic} href={`#t${i}`} className="flex justify-between gap-3 rounded-sm px-2 py-1.5 hover:bg-card hover:text-pen"><span>{g.topic}</span><span className="text-soft">{g.items.length}</span></a>)}</nav>}
          {groups.length > 1 && <select className="input lg:hidden" aria-label="Go to a topic" value="" onChange={(e) => document.getElementById(e.target.value)?.scrollIntoView()}><option value="">Go to a topic</option>{groups.map((g, i) => <option key={g.topic} value={`t${i}`}>{g.topic}</option>)}</select>}
        </div>
        <div className="min-w-0 space-y-9">
          {groups.map((g, i) => (
            <section key={g.topic} id={`t${i}`} className="scroll-mt-20 lg:scroll-mt-6">
              <h2 className="mb-2 text-xl">{g.topic}</h2>
              <ul className="space-y-2">{g.items.map((q) => (
                <li key={q._id}><details className="index-card" open={open.has(q._id)} onToggle={(e) => toggle(q._id, e.currentTarget.open)}>
                  <summary className={`flex cursor-pointer items-baseline gap-4 px-4 py-3 sm:px-5 ${open.has(q._id) ? 'border-b-2 border-red/75' : ''}`}><span className="flex-1 font-semibold">{q.title}</span>{q.solved && <span className="text-[15px] text-green">Known</span>}</summary>
                  {open.has(q._id) && <div className="space-y-4 px-4 py-4 sm:px-5">{q.description?.trim() && <Markdown>{q.description}</Markdown>}<Answer q={q} />
                    <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => solve(q)}>{q.solved ? 'Not known yet' : 'I know this'}</button><Link className="btn btn-plain" to={`/questions/${q._id}`}>Open the card</Link></div></div>}
                </details></li>))}</ul>
            </section>
          ))}
          {!shown.length && (find ? <p className="sheet p-5 text-soft">Nothing here has “{find}” in it.</p> : <Empty title="Nothing in here yet" text="Add questions to this collection first." />)}
        </div>
      </div>
    </>
  );
}
