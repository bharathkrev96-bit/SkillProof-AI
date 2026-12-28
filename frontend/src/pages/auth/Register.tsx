import { BriefcaseBusiness, Eye, EyeOff, GraduationCap, UserPlus } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, ErrorBanner, Field, Input, cn } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import AuthLayout from '../../layouts/AuthLayout';
import { formatApiError } from '../../services/api';
import { roleHome } from '../../utils/format';

type RegisterRole = 'candidate' | 'recruiter';

export default function RegisterPage() {
  const { user, register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole: RegisterRole = searchParams.get('role') === 'recruiter' ? 'recruiter' : 'candidate';
  const [role, setRole] = useState<RegisterRole>(initialRole);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [company, setCompany] = useState('');
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to={roleHome(user.role)} replace />;

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (fullName.trim().length < 2) next.fullName = 'Enter your full name (at least 2 characters).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (password.length < 6) next.password = 'Use at least 6 characters for your password.';
    if (confirmPassword !== password) next.confirmPassword = 'Passwords do not match.';
    if (role === 'recruiter' && company.trim().length < 2) next.company = 'Enter your company or organisation name.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setServerError('');
    if (!validate()) return;
    setLoading(true);
    try {
      const created = await register({
        role,
        email: email.trim(),
        password,
        full_name: fullName.trim(),
        company: role === 'recruiter' ? company.trim() : '',
        designation: role === 'recruiter' ? designation.trim() : '',
        phone: phone.trim(),
      });
      toast(
        role === 'candidate'
          ? 'Account created. Start with your profile and first piece of evidence.'
          : 'Recruiter account created. Create a job and explore the blind candidate pool.',
        'success',
        'Welcome to SkillProof AI',
      );
      navigate(roleHome(created.role), { replace: true });
    } catch (err) {
      setServerError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Choose your role and start building a fairer hiring workflow. Administrators are created by the local seed script for security."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="link">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {serverError && <ErrorBanner message={serverError} />}

        <div>
          <p className="label">I am joining as</p>
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/[0.07] bg-ink-900/60 p-1.5">
            {(
              [
                { value: 'candidate', label: 'Candidate', icon: GraduationCap, hint: 'Prove your skills' },
                { value: 'recruiter', label: 'Recruiter', icon: BriefcaseBusiness, hint: 'Hire on evidence' },
              ] as const
            ).map((option) => {
              const Icon = option.icon;
              const active = role === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    setRole(option.value);
                    setErrors({});
                  }}
                  className={cn(
                    'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition',
                    active ? 'bg-gradient-to-r from-brand-600/40 to-brand-500/15 text-white ring-1 ring-brand-500/40' : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200',
                  )}
                >
                  <Icon size={18} className={active ? 'text-brand-300' : 'text-slate-500'} />
                  <span>
                    <span className="block text-sm font-semibold">{option.label}</span>
                    <span className="block text-[11px] opacity-70">{option.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <Field label="Full name" required error={errors.fullName}>
          <Input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="e.g. Ananya Singh" autoComplete="name" />
        </Field>
        <Field label="Email address" required error={errors.email}>
          <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" />
        </Field>

        {role === 'recruiter' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Company or organisation" required error={errors.company}>
              <Input value={company} onChange={(event) => setCompany(event.target.value)} placeholder="e.g. Northstar Labs" autoComplete="organization" />
            </Field>
            <Field label="Designation">
              <Input value={designation} onChange={(event) => setDesignation(event.target.value)} placeholder="e.g. Talent Partner" />
            </Field>
          </div>
        )}

        <Field label="Phone" hint="Optional. Used only for your own profile and never shown to recruiters before an approved reveal.">
          <Input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91 90000 00000" autoComplete="tel" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" required error={errors.password} hint="At least 6 characters.">
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Create a password"
                autoComplete="new-password"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </Field>
          <Field label="Confirm password" required error={errors.confirmPassword}>
            <Input
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Repeat password"
              autoComplete="new-password"
            />
          </Field>
        </div>

        <Button type="submit" loading={loading} icon={<UserPlus size={16} />} className="w-full py-3">
          Create my {role} account
        </Button>
        <p className="text-center text-[11px] leading-relaxed text-slate-500">
          By creating an account you agree to use evidence honestly. SkillProof AI is a local demo and does not make automated hiring decisions.
        </p>
      </form>
    </AuthLayout>
  );
}
