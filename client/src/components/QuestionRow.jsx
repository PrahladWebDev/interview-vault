import { Link } from 'react-router-dom';
import { Check, Star } from 'lucide-react';
import { Difficulty } from './ui.jsx';

export default function QuestionRow({ q, children, aside }) {
  return (
    <li className="flex items-center gap-3 border-b border-rule px-3 py-2.5 last:border-0 sm:px-4">
      {children}
      <Link to={`/questions/${q._id}`} className="group min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="font-semibold group-hover:text-pen group-hover:underline group-hover:underline-offset-4">{q.title}</span>
          {q.favorite && <Star size={15} className="shrink-0 fill-mark" aria-label="Starred" />}
        </span>
        {(q.topic || q.company) && <span className="block text-[15px] text-soft">{[q.topic, q.company && `asked at ${q.company}`].filter(Boolean).join(', ')}</span>}
      </Link>
      {q.solved && <span className="flex items-center gap-1 text-[15px] text-green"><Check size={17} strokeWidth={2.5} aria-hidden /><span className="sr-only sm:not-sr-only">Solved</span></span>}
      <span className="w-[62px] shrink-0 text-right"><Difficulty value={q.difficulty} /></span>
      {aside}
    </li>
  );
}
