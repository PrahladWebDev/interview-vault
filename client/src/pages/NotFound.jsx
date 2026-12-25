import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-6 py-24">
      <div className="index-card"><div className="head px-6 py-4"><h1 className="text-2xl">There is no page here</h1></div>
        <div className="ruled px-6 pb-8"><p>The link may be old, or the question was deleted.</p><Link className="btn btn-pen mt-[15px] leading-normal" to="/">Go to Today</Link></div></div>
    </main>
  );
}
