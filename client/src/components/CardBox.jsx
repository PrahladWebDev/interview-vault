import { Link } from 'react-router-dom';
import { plural } from '../lib/words.js';

// The revision box: one divider per slot, and the cards standing behind it
export default function CardBox({ box, mastered }) {
  const max = Math.max(1, ...box.map((s) => s.count));
  return (
    <div className="sheet overflow-hidden">
      <div className="grid grid-cols-7 items-end gap-1.5 px-3 pt-5 sm:gap-3 sm:px-5" role="img" aria-label={`Your revision box: ${box.map((s) => `${plural(s.count, 'card')} at ${plural(s.days, 'day')}`).join(', ')}`}>
        {box.map((s) => {
          const cards = s.count ? Math.max(1, Math.round((s.count / max) * 9)) : 0;
          const red = s.due ? Math.max(1, Math.round((s.due / s.count) * cards)) : 0;
          return (
            <div key={s.days} className="flex flex-col">
              <span className="mb-1 text-center font-display text-lg font-semibold leading-none">{s.count || ''}</span>
              {Array.from({ length: cards }, (_, i) => <span key={i} className={`h-[9px] rounded-t-[3px] border border-b-0 ${i < red ? 'border-red bg-red' : 'border-rule bg-well'}`} />)}
              <span className="border-t-2 border-ink/80 bg-mark py-1 text-center text-[15px] font-semibold leading-tight text-[#14223d]">{s.days}<span className="hidden sm:inline"> {s.days === 1 ? 'day' : 'days'}</span></span>
            </div>
          );
        })}
      </div>
      <p className="flex flex-wrap justify-between gap-x-6 border-t border-rule bg-well px-3 py-2 text-[15px] text-soft sm:px-5">
        <span>Days until each card comes back. Red ones are due.</span><Link to="/library?status=solved&sort=due" className="link">{mastered ? `${plural(mastered, 'card')} remembered for good` : 'See all cards'}</Link>
      </p>
    </div>
  );
}
