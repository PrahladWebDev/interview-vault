import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Building2, CalendarDays, FolderOpen, Home, Layers, LogOut, Menu as MenuIcon, MessagesSquare, Network, Plus, Repeat, Search, Settings, SquareStack, ListChecks, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { stats } from '../api/index.js';
import SearchBox from './SearchBox.jsx';

const GROUPS = [
  ['Practice', [['/', 'Today', Home], ['/revise', 'Revise', Repeat], ['/mocks', 'Mock interviews', MessagesSquare], ['/quiz', 'Quiz', ListChecks]]],
  ['Vault', [['/library', 'Questions', SquareStack], ['/collections', 'Collections', FolderOpen], ['/topics', 'Topics', Layers], ['/companies', 'Companies', Building2], ['/graph', 'Map', Network]]],
  ['Track', [['/interviews', 'Interviews', CalendarDays], ['/analytics', 'Progress', BarChart3]]],
];
const BOTTOM = [['/', 'Today', Home], ['/revise', 'Revise', Repeat], ['/library', 'Questions', SquareStack], ['/interviews', 'Interviews', CalendarDays]];

export const Logo = () => <span className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight"><img src="/icon.svg" alt="" className="h-8 w-8" />InterviewVault</span>;

const Item = ({ to, label, Icon, due }) => (
  <NavLink to={to} end={to === '/'} className={({ isActive }) => `flex items-center gap-3 rounded-sm px-3 py-[7px] font-semibold ${isActive ? 'bg-mark text-[#14223d]' : 'text-ink hover:bg-well'}`}>
    <Icon size={19} strokeWidth={1.9} aria-hidden />{label}
    {to === '/revise' && due > 0 && <span className="ml-auto rounded-sm bg-red px-1.5 text-[15px] leading-6 text-card" aria-label={`${due} due`}>{due}</span>}
  </NavLink>
);

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const { data } = useQuery({ queryKey: ['summary'], queryFn: stats.summary });

  useEffect(() => { setMenu(false); setSearch(false); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    const key = (e) => {
      const typing = /^(input|textarea|select)$/i.test(e.target.tagName) || e.target.isContentEditable;
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) { e.preventDefault(); setSearch(true); }
      if (e.key === 'Escape') setMenu(false);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);

  return (
    <div className="min-h-full lg:pl-[248px]">
      <a href="#main" className="btn btn-pen fixed left-2 top-2 z-50 -translate-y-20 focus:translate-y-0">Skip to the page</a>
      <header className="sticky top-0 z-20 flex items-center gap-1 border-b border-rule bg-card px-4 py-2 lg:hidden">
        <Link to="/" className="mr-auto"><Logo /></Link>
        <button className="btn btn-plain btn-icon text-ink" onClick={() => setSearch(true)} aria-label="Search"><Search size={21} /></button>
        <Link to="/add" className="btn btn-plain btn-icon text-ink" aria-label="Add a question"><Plus size={22} /></Link>
      </header>

      {menu && <button className="fixed inset-0 z-30 bg-black/50 lg:hidden" aria-label="Close menu" onClick={() => setMenu(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 w-[280px] flex-col overflow-y-auto border-r border-rule bg-card px-3 pb-4 pt-4 lg:flex lg:w-[248px] ${menu ? 'flex' : 'hidden'}`}>
        <div className="flex items-center justify-between px-2"><Link to="/"><Logo /></Link><button className="btn-icon lg:hidden" onClick={() => setMenu(false)} aria-label="Close menu"><X size={20} /></button></div>
        <div className="mb-3 mt-4 grid gap-2">
          <Link to="/add" className="btn btn-pen"><Plus size={19} />Add a question</Link>
          <button className="btn justify-start font-normal text-soft" onClick={() => setSearch(true)}><Search size={18} />Search<kbd className="ml-auto font-sans text-[15px]">Ctrl K</kbd></button>
        </div>
        <nav aria-label="Main" className="flex-1">
          {GROUPS.map(([name, items]) => (
            <section key={name} aria-label={name} className="border-t border-rule py-2">
              {items.map(([to, label, Icon]) => <Item key={to} {...{ to, label, Icon }} due={data?.due} />)}
            </section>
          ))}
        </nav>
        <div className="border-t border-rule pt-2">
          <Item to="/settings" label="Settings" Icon={Settings} />
          <button className="flex w-full items-center gap-3 rounded-sm px-3 py-[7px] text-left font-semibold hover:bg-well" onClick={logout}><LogOut size={19} strokeWidth={1.9} /><span className="min-w-0 truncate">Log out {user?.name?.split(' ')[0]}</span></button>
        </div>
      </aside>

      <main id="main" className="mx-auto max-w-[1160px] px-4 pb-28 pt-6 sm:px-8 lg:pb-16 lg:pt-9">{children}</main>

      <nav aria-label="Shortcuts" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-rule bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        {BOTTOM.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end={to === '/'} className="flex flex-col items-center gap-0.5 py-1.5 text-[13px] font-semibold">
            {({ isActive }) => <><span className={`relative rounded-sm px-3 py-1 ${isActive ? 'bg-mark text-[#14223d]' : ''}`}><Icon size={21} strokeWidth={1.9} />{to === '/revise' && data?.due > 0 && <span className="absolute -right-1 -top-1 min-w-[18px] rounded-sm bg-red px-1 text-center text-[12px] leading-[18px] text-card">{data.due}</span>}</span>{label}</>}
          </NavLink>
        ))}
        <button className="flex flex-col items-center gap-0.5 py-1.5 text-[13px] font-semibold" onClick={() => setMenu(true)}><span className="px-3 py-1"><MenuIcon size={21} strokeWidth={1.9} /></span>More</button>
      </nav>
      {search && <SearchBox onClose={() => setSearch(false)} />}
    </div>
  );
}
