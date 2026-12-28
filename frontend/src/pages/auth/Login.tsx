import { Eye, EyeOff, LogIn, ShieldCheck, Sparkles } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Button, ErrorBanner, Field, Input } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import AuthLayout from '../../layouts/AuthLayout';
import { formatApiError } from '../../services/api';
import { roleHome } from '../../utils/format';

const DEMO_ACCOUNTS = [
  { role: 'Candidate', email: 'candidate@skillproof.ai', password: 'Candidate@123', detail: 'Aarav Sharma · 3 evidence records' },
  { role: 'Recruiter', email: 'recruiter@skillproof.ai', password: 'Recruiter@123', detail: 'Meera Nair · 2 open jobs' },
  { role: 'Admin', email: 'admin@skillproof.ai', password: 'Admin@123', detail: 'Verification and governance' },
];

export default function LoginPage() {
  const { user, login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState('');

  if (user) return <Navigate to={roleHome(user.role)} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter both your email and password.');
      return;
    }
    setLoading(true);
    try {
      const loggedIn = await login(email.trim(), password);
      toast(`Welcome back, ${loggedIn.full_name || loggedIn.email}.`, 'success');
      navigate(roleHome(loggedIn.role), { replace: true });
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const demoLogin = async (account: (typeof DEMO_ACCOUNTS)[number]) => {
    setError('');
    setDemoLoading(account.role);
    setEmail(account.email);
    setPassword(account.password);
    try {
      const loggedIn = await login(account.email, account.password);
      toast(`Signed in with the ${account.role.toLowerCase()} demo account.`, 'success');
      navigate(roleHome(loggedIn.role), { replace: true });
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setDemoLoading('');
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your SkillProof AI workspace. Candidates, recruiters and administrators all use this secure entry point."
      footer={
        <>
          New to SkillProof AI?{' '}
          <Link to="/register" className="link">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <ErrorBanner message={error} />}
        <Field label="Email address" required>
          <Input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            autoFocus
          />
        </Field>
        <Field label="Password" required>
          <div className="relative">
            <Input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              className="pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-slate-200"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </Field>
        <Button type="submit" loading={loading} icon={<LogIn size={16} />} className="w-full py-3">
          Sign in to SkillProof AI
        </Button>
      </form>

      <div className="mt-7 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
          <Sparkles size={14} className="text-brand-300" /> Local demo accounts
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
          Run <code className="rounded bg-ink-900 px-1.5 py-0.5 text-brand-200">python -m app.seed</code> in the backend folder once, then use these accounts.
        </p>
        <div className="mt-3 space-y-2">
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.role}
              type="button"
              onClick={() => demoLogin(account)}
              disabled={Boolean(demoLoading)}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-ink-900/60 px-3.5 py-2.5 text-left transition hover:border-brand-500/35 hover:bg-brand-500/[0.07] disabled:opacity-60"
            >
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-white">
                  <ShieldCheck size={14} className="text-brand-300" /> {account.role}
                  {demoLoading === account.role && <span className="text-[11px] font-normal text-brand-300">signing in...</span>}
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-slate-500">{account.detail}</span>
              </span>
              <span className="shrink-0 text-right text-[11px] leading-relaxed text-slate-400">
                {account.email}
                <br />
                <span className="font-mono text-slate-500">{account.password}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </AuthLayout>
  );
}
