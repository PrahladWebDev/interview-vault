import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { questions, stats } from '../api/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { errorText } from '../lib/toast.js';
import { daysFrom, inDays, longDay, plural } from '../lib/words.js';
import CardBox from '../components/CardBox.jsx';
import QuestionRow from '../components/QuestionRow.jsx';
import { Empty, LoadError, Loading } from '../components/ui.jsx';

export default function Today() {
  const { user } = useAuth();
  const { data: s, error, refetch } = useQuery({ queryKey: ['summary'], queryFn: stats.summary, refetchOnMount: 'always' });
  const { data: next } = useQuery({ queryKey: ['questions', 'next'], queryFn: () => questions.list({ status: 'pending', sort: 'easiest', limit: 5 }), refetchOnMount: 'always' });
  const { data: weak } = useQuery({ queryKey: ['weak'], queryFn: stats.weak });
  if (error && !s) return <LoadError error={errorText(error)} retry={refetch} />;
  if (!s) return <Loading />;

  if (!s.total) {
    return (
      <>
        <h1 className="mb-6 text-[2.2rem]">Welcome, {user.name.split(' ')[0]}</h1>
        <Empty title="Your card box is empty" text="Start with a ready pack of questions, paste a list you already have, or write your first card. When you mark a question as solved, it goes into the box and comes back on the right day.">
          <Link className="btn btn-pen" to="/add?from=packs">Choose a question pack</Link><Link className="btn" to="/add?from=file">Upload my notes</Link><Link className="btn" to="/add">Write a question</Link>
        </Empty>
      </>
    );
  }
  const left = s.nextInterview && daysFrom(s.today, s.nextInterview.date);
  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-soft">{longDay(s.today)}</p>
          <h1 className="text-[2.2rem] sm:text-[2.6rem]">{s.due ? `${plural(s.due, 'card')} to revise` : 'Nothing to revise today'}</h1>
          <p className="mt-1 text-soft">{s.currentStreak > 1 ? `You have practised ${s.currentStreak} days in a row. ` : ''}{s.tomorrow ? `${plural(s.tomorrow, 'card')} will be due tomorrow.` : 'No cards are due tomorrow.'}</p>
        </div>
        {s.due ? <Link to="/revise" className="btn btn-pen px-6 py-3 text-lg">Start revising</Link> : <Link to="/library?status=pending" className="btn btn-pen">Learn a new one</Link>}
      </header>

      <CardBox box={s.box} mastered={s.mastered} />

      <div className="grid items-start gap-8 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <div className="mb-2 flex items-baseline justify-between"><h2 className="text-xl">Not solved yet</h2><Link className="link text-[15px]" to="/library?status=pending">{plural(s.pending, 'question')}</Link></div>
          {next?.items.length ? <ul className="sheet">{next.items.map((q) => <QuestionRow key={q._id} q={q} />)}</ul> : <p className="sheet p-4 text-soft">{next ? 'Everything is solved. ' : 'Loading '}{next && <Link className="link" to="/add">Add more questions</Link>}</p>}
        </section>
        <div className="space-y-8">
          <section>
            <h2 className="mb-2 text-xl">Next interview</h2>
            {s.nextInterview ? (
              <Link to={`/interviews?open=${s.nextInterview._id}`} className="sheet block p-4 hover:border-pen">
                <span className="block font-display text-2xl font-semibold">{s.nextInterview.company}</span>
                <span className="block text-soft">{[s.nextInterview.role, s.nextInterview.round].filter(Boolean).join(', ')}</span>
                <span className={`mt-1 block font-semibold ${left <= 2 ? 'text-red' : ''}`}>{inDays(left)[0].toUpperCase() + inDays(left).slice(1)}{s.nextInterview.time && ` at ${s.nextInterview.time}`}</span>
              </Link>
            ) : <p className="sheet p-4 text-soft">None planned. <Link className="link" to="/interviews">Add one</Link> and get a plan for each day before it.</p>}
          </section>
          {weak?.length > 0 && <section>
            <h2 className="mb-2 text-xl">Work on these</h2>
            <ul className="sheet divide-y divide-rule">{weak.slice(0, 3).map((t) => <li key={t.topic}><Link className="block px-4 py-2.5 hover:text-pen" to={`/topics/${encodeURIComponent(t.topic)}`}><span className="font-semibold">{t.topic}</span><span className="block text-[15px] text-soft">{t.reasons[0]}</span></Link></li>)}</ul>
          </section>}
        </div>
      </div>
    </div>
  );
}
