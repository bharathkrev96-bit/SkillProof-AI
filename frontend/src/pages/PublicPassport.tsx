import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PassportView from '../components/PassportView';
import { Logo, PageLoader } from '../components/ui';
import { api, formatApiError } from '../services/api';
import type { Passport } from '../types';

export default function PublicPassportPage() {
  const { shareToken } = useParams();
  const [passport, setPassport] = useState<Passport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!shareToken) {
      setError('No passport link was provided.');
      setLoading(false);
      return;
    }
    api
      .get<Passport>(`/api/passport/public/${encodeURIComponent(shareToken)}`)
      .then((data) => {
        if (active) setPassport(data);
      })
      .catch((err) => {
        if (active) setError(formatApiError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [shareToken]);

  return (
    <div className="min-h-screen">
      <header className="border-b border-white/[0.06] bg-ink-950/75 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/">
            <Logo size={38} />
          </Link>
          <Link to="/login" className="btn-secondary px-3.5 py-2 text-xs">
            Sign in to SkillProof AI
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        {loading ? (
          <PageLoader label="Opening shared Skill Passport..." />
        ) : error || !passport ? (
          <div className="card mx-auto max-w-lg p-8 text-center">
            <span className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/25 bg-amber-500/10 text-amber-300">
              <ShieldAlert size={26} />
            </span>
            <h1 className="text-xl font-extrabold text-white">This Skill Passport is not available</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              {error || 'The link may be incorrect, or the candidate may have turned off public sharing.'}
            </p>
            <Link to="/" className="btn-secondary mt-6">
              <ArrowLeft size={16} /> Back to SkillProof AI
            </Link>
          </div>
        ) : (
          <>
            <div className="mb-6 text-center">
              <p className="section-eyebrow">Shared with the candidate's consent</p>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">Verified Skill Passport</h1>
              <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
                Public sharing is enabled for this passport. The candidate can disable it at any time, which makes this link unavailable.
              </p>
            </div>
            <PassportView snapshot={passport.snapshot} passportNumber={passport.passport_number} issuedAt={passport.issued_at} />
            <p className="mt-6 text-center text-xs text-slate-500">
              Are you the candidate? <Link to="/login" className="link">Sign in</Link> to update sharing or regenerate your passport.
            </p>
          </>
        )}
      </main>
    </div>
  );
}
