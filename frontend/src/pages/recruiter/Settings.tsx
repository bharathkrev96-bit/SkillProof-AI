import { motion } from 'framer-motion';
import { EyeOff, LogOut, Save, ShieldCheck, UserRound } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, CardSkeleton, ErrorBanner, Field, Input, PageHeader, SectionTitle } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import type { RecruiterProfile } from '../../types';

export default function RecruiterSettingsPage() {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<RecruiterProfile | null>(null);
  const [fullName, setFullName] = useState('');
  const [company, setCompany] = useState('');
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get<RecruiterProfile>('/api/recruiter/profile');
      setProfile(data);
      setFullName(data.full_name || '');
      setCompany(data.company || '');
      setDesignation(data.designation || '');
      setPhone(data.phone || '');
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    if (fullName.trim().length < 2) return setFormError('Full name must contain at least 2 characters.');
    setSaving(true);
    try {
      const updated = await api.put<RecruiterProfile>('/api/recruiter/profile', {
        full_name: fullName.trim(),
        company: company.trim(),
        designation: designation.trim(),
        phone: phone.trim(),
      });
      setProfile(updated);
      toast('Recruiter profile saved.', 'success', 'Profile updated');
    } catch (err) {
      const message = formatApiError(err);
      setFormError(message);
      toast(message, 'error', 'Could not save profile');
    } finally {
      setSaving(false);
    }
  };

  const signOut = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Recruiter workspace" title="Settings" description="Loading your recruiter profile..." />
        <CardSkeleton lines={5} />
      </div>
    );
  }
  if (error || !profile) {
    return (
      <div>
        <PageHeader eyebrow="Recruiter workspace" title="Settings" />
        <ErrorBanner message={error || 'Could not load profile.'} onRetry={load} />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader eyebrow="Recruiter workspace" title="Settings" description="Manage your recruiter details and review how candidate privacy works in your account." />

      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="p-5 sm:p-6">
          <SectionTitle title="Recruiter profile" description="Candidates never see these details in blind view. They are shown to administrators when you request an identity reveal." />
          <form onSubmit={submit} className="space-y-4" noValidate>
            {formError && <ErrorBanner message={formError} />}
            <Field label="Email address" hint="Your login email cannot be changed here.">
              <Input value={profile.email} disabled />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" required><Input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your full name" /></Field>
              <Field label="Designation"><Input value={designation} onChange={(event) => setDesignation(event.target.value)} placeholder="e.g. Early Talent Lead" /></Field>
              <Field label="Company or organisation"><Input value={company} onChange={(event) => setCompany(event.target.value)} placeholder="e.g. TalentBridge Labs" /></Field>
              <Field label="Phone"><Input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91 90000 00000" /></Field>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="submit" loading={saving} icon={<Save size={16} />}>Save recruiter profile</Button>
              <Button variant="secondary" icon={<LogOut size={15} />} onClick={signOut}>Sign out</Button>
            </div>
          </form>
        </Card>

        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <SectionTitle title="Account" />
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.05] pb-3"><span className="text-slate-400">Role</span><span className="font-medium text-white">Recruiter</span></div>
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.05] pb-3"><span className="text-slate-400">Account status</span><span className="font-medium text-emerald-300">Active</span></div>
              <div className="flex items-center justify-between gap-2"><span className="text-slate-400">Member since</span><span className="font-medium text-white">{user?.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}</span></div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionTitle title="How blind hiring protects candidates" />
            <div className="space-y-3.5 text-xs leading-relaxed text-slate-400">
              <div className="flex items-start gap-3"><span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-300"><EyeOff size={15} /></span><p><strong className="text-slate-200">Hidden by default:</strong> name, college, photo, email, phone, portfolio links, external evidence links, document files and repository owner are removed from recruiter API responses.</p></div>
              <div className="flex items-start gap-3"><span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-300"><ShieldCheck size={15} /></span><p><strong className="text-slate-200">Reveal with approval:</strong> each request needs a reason and applies only to your account and that candidate. An administrator approves or rejects it and logs the decision.</p></div>
              <div className="flex items-start gap-3"><span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-500/10 text-brand-300"><UserRound size={15} /></span><p><strong className="text-slate-200">Fair use:</strong> use scores and AI labels as conversation starters. Make hiring decisions with human review.</p></div>
            </div>
            <Link to="/recruiter/candidates" className="btn-secondary mt-4 w-full">Open blind candidate pool</Link>
          </Card>
        </div>
      </div>
    </motion.div>
  );
}
