import { Logo } from './Layout.jsx';

const SLOTS = [['1 day', 5], ['3 days', 4], ['7 days', 3], ['15 days', 2], ['30 days', 1]];

// The left side shows the idea of the app: cards move to a later slot each time you remember them
export default function AuthPage({ title, text, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <main className="flex flex-col bg-card px-6 py-6 sm:px-12">
        <Logo />
        <div className="m-auto w-full max-w-[400px] py-10">
          <h1 className="text-[2rem]">{title}</h1>
          {text && <p className="mt-1 text-soft">{text}</p>}
          <div className="mt-6 space-y-4">{children}</div>
        </div>
      </main>
      <aside className="hidden flex-col justify-center border-l border-rule px-12 lg:flex xl:px-20">
        <div className="max-w-[460px]">
          <h2 className="text-[2.4rem] leading-[1.1]">Write the question once. Remember it on the day of the interview.</h2>
          <p className="mb-8 mt-3 text-soft">Each time you remember a card, it moves to a later slot. Forget it, and it comes back tomorrow.</p>
          <div aria-hidden>
            {SLOTS.map(([d, n]) => <div key={d} className="flex items-end gap-4 border-b-2 border-rule pt-3"><span className="w-20 pb-1 font-display font-semibold">{d}</span>
              {Array.from({ length: n }, (_, i) => <span key={i} className="h-9 w-12 rounded-t-sm border border-b-0 border-rule bg-card"><span className="mt-2.5 block border-t-2 border-red/70" /></span>)}</div>)}
          </div>
        </div>
      </aside>
    </div>
  );
}
