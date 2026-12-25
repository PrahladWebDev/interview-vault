import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { collections } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSubmit } from '../hooks/useSubmit.js';
import { errorText, toast } from '../lib/toast.js';
import { plural } from '../lib/words.js';
import { Logo } from '../components/Layout.jsx';
import { Answer } from './Revise.jsx';
import Markdown from '../components/Markdown.jsx';
import { Difficulty, Loading } from '../components/ui.jsx';

// Open to everybody who has the link
export default function Shared() {
  const { shareId } = useParams();
  const { status } = useAuth();
  const go = useNavigate();
  const { data: c, error } = useQuery({ queryKey: ['shared', shareId], queryFn: () => collections.shared(shareId), retry: 0 });
  const copy = useSubmit(async () => { const r = await collections.copyShared(shareId); toast(r.added ? `${plural(r.added, 'question')} copied to your vault` : 'You already have these questions'); go(`/collections/${r.collectionId}`); });
  return (
    <div className="mx-auto max-w-[860px] px-4 py-6 sm:px-8">
      <header className="mb-10 flex items-center justify-between"><Link to="/"><Logo /></Link>{status === 'out' && <Link className="link" to="/login" state={{ from: `/shared/${shareId}` }}>Log in</Link>}</header>
      {error ? <div className="sheet p-6"><h1 className="mb-1 text-2xl">This link does not open</h1><p className="text-soft">{error.response?.status === 404 ? 'The owner stopped sharing it, or the link is not complete.' : errorText(error)}</p></div> : !c ? <Loading /> : <>
        <h1 className="text-[2.4rem]">{c.name}</h1>
        <p className="text-soft">{plural(c.questions.length, 'question')}{c.by && ` from ${c.by}`}</p>
        {c.description && <p className="mt-3 max-w-[62ch]">{c.description}</p>}
        <div className="my-6">{status === 'in' ? <button className="btn btn-pen" onClick={copy.submit} disabled={copy.busy}>{copy.busy ? 'Copying' : 'Copy to my vault'}</button> : <Link className="btn btn-pen" to="/register" state={{ from: `/shared/${shareId}` }}>Make a free account to save and revise these</Link>}{copy.error && <p role="alert" className="mt-2 text-red">{copy.error}</p>}</div>
        <ul className="space-y-3">{c.questions.map((q) => <li key={q._id}><details className="index-card group"><summary className="flex cursor-pointer items-baseline gap-4 px-5 py-3.5 group-open:border-b-2 group-open:border-red/75"><span className="flex-1 font-display text-lg font-semibold">{q.title}</span><Difficulty value={q.difficulty} /></summary>
          <div className="space-y-4 px-5 py-4">{q.description && <Markdown>{q.description}</Markdown>}{q.theoryAnswer || q.codeExamples?.length || Object.values(q.explanation || {}).some(Boolean) ? <Answer q={q} /> : <p className="text-soft">No answer was written for this one.</p>}</div></details></li>)}</ul>
      </>}
    </div>
  );
}
