import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="card max-w-md p-8 text-center">
        <span className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-brand-500/25 bg-brand-500/10 text-brand-300">
          <Compass size={26} />
        </span>
        <p className="text-5xl font-black tracking-tight text-white">404</p>
        <h1 className="mt-3 text-xl font-bold text-white">This page does not exist</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">The link may be old, or the page may have moved. Return to the SkillProof AI home page.</p>
        <Link to="/" className="btn-primary mt-6">
          <ArrowLeft size={16} /> Go to home
        </Link>
      </div>
    </div>
  );
}
