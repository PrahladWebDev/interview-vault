import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { stats } from '../api/index.js';
import { errorText } from '../lib/toast.js';
import { plural } from '../lib/words.js';
import { Empty, LoadError, Loading, PageTitle } from '../components/ui.jsx';

export default function Groups({ kind }) {
  const topic = kind === 'topic';
  const path = topic ? 'topics' : 'companies';
  const [text, setText] = useState('');
  const { data, error, refetch } = useQuery({ queryKey: [path], queryFn: stats[path], refetchOnMount: 'always' });
  const shown = data?.filter((g) => g.name.toLowerCase().includes(text.trim().toLowerCase()));
  return (
    <>
      <PageTitle title={topic ? 'Topics' : 'Companies'} text={data?.length ? `${plural(data.length, topic ? 'topic' : 'company', topic ? 'topics' : 'companies')} in your vault.` : ''}>{data?.length > 8 && <input type="search" className="input w-60" value={text} onChange={(e) => setText(e.target.value)} placeholder="Find" aria-label={`Find a ${kind}`} />}</PageTitle>
      {error && !data ? <LoadError error={errorText(error)} retry={refetch} /> : !data ? <Loading /> : data.length ? (
        <ul className="sheet">{shown.map((g) => (
          <li key={g.name} className="border-b border-rule last:border-0"><Link to={`/${path}/${encodeURIComponent(g.name)}`} className="group grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1 px-4 py-3 hover:bg-well sm:grid-cols-[minmax(140px,1fr)_2fr_120px]">
            <span className="font-display text-lg font-semibold group-hover:text-pen">{g.name}</span>
            <span className="order-last col-span-2 h-2 rounded-sm bg-rule sm:order-none sm:col-span-1" aria-hidden><span className="block h-full rounded-sm bg-green" style={{ width: `${(g.solved / g.total) * 100}%` }} /></span>
            <span className="text-right text-[15px] text-soft">{g.solved} of {g.total} solved</span>
          </Link></li>))}
          {!shown.length && <li className="p-4 text-soft">Nothing is called “{text}”.</li>}
        </ul>
      ) : <Empty title={topic ? 'No topics yet' : 'No companies yet'} text={topic ? 'Write a topic on a question, such as React or Docker, and it shows up here.' : 'When a company asks you something, write its name on the question. You then see everything it asked in one place.'}><Link className="btn btn-pen" to="/library">Go to questions</Link></Empty>}
    </>
  );
}
