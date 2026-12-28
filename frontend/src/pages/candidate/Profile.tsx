import { AnimatePresence, motion } from 'framer-motion';
import { Download, FileText, Save, Trash2, Upload, UserRound } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Button, Card, CardSkeleton, ConfirmDialog, ErrorBanner, Field, Input, PageHeader, ProgressBar, Select, Textarea } from '../../components/ui';
import { SkillInput } from '../../components/SkillInput';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import type { CandidateProfile } from '../../types';
import { SUGGESTED_SKILLS, formatBytes, formatDate } from '../../utils/format';

interface ProfileForm {
  full_name: string;
  headline: string;
  phone: string;
  location: string;
  career_objective: string;
  education: string;
  degree: string;
  department: string;
  graduation_year: string;
  technical_skills: string[];
  soft_skills: string[];
  github_url: string;
  linkedin_url: string;
  portfolio_url: string;
}

const EMPTY_FORM: ProfileForm = {
  full_name: '',
  headline: '',
  phone: '',
  location: '',
  career_objective: '',
  education: '',
  degree: '',
  department: '',
  graduation_year: '',
  technical_skills: [],
  soft_skills: [],
  github_url: '',
  linkedin_url: '',
  portfolio_url: '',
};

const SOFT_SUGGESTIONS = ['Communication', 'Teamwork', 'Problem Solving', 'Leadership', 'Time Management', 'Adaptability', 'Creativity', 'Research', 'Agile', 'Project Management'];

function toForm(profile: CandidateProfile): ProfileForm {
  return {
    full_name: profile.full_name || '',
    headline: profile.headline || '',
    phone: profile.phone || '',
    location: profile.location || '',
    career_objective: profile.career_objective || '',
    education: profile.education || '',
    degree: profile.degree || '',
    department: profile.department || '',
    graduation_year: profile.graduation_year ? String(profile.graduation_year) : '',
    technical_skills: profile.technical_skills || [],
    soft_skills: profile.soft_skills || [],
    github_url: profile.github_url || '',
    linkedin_url: profile.linkedin_url || '',
    portfolio_url: profile.portfolio_url || '',
  };
}

export default function CandidateProfilePage() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [form, setForm] = useState<ProfileForm>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [confirmDeleteResume, setConfirmDeleteResume] = useState(false);
  const [removingResume, setRemovingResume] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get<CandidateProfile>('/api/candidates/me/profile');
      setProfile(data);
      setForm(toForm(data));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    if (form.full_name.trim().length < 2) {
      setFormError('Full name must contain at least 2 characters.');
      return;
    }
    if (form.graduation_year && !/^\d{4}$/.test(form.graduation_year.trim())) {
      setFormError('Graduation year must be a four-digit year.');
      return;
    }
    setSaving(true);
    try {
      const updated = await api.put<CandidateProfile>('/api/candidates/me/profile', {
        ...form,
        graduation_year: form.graduation_year ? Number(form.graduation_year) : null,
      });
      setProfile(updated);
      setForm(toForm(updated));
      toast('Profile saved. Skills, score and recommendations were refreshed.', 'success', 'Profile updated');
    } catch (err) {
      const message = formatApiError(err);
      setFormError(message);
      toast(message, 'error', 'Could not save profile');
    } finally {
      setSaving(false);
    }
  };

  const uploadResume = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const updated = await api.upload<CandidateProfile>('/api/candidates/me/resume', file);
      setProfile(updated);
      setForm(toForm(updated));
      toast('Resume uploaded. Available resume text is now part of skill analysis.', 'success', 'Resume saved');
    } catch (err) {
      toast(formatApiError(err), 'error', 'Resume upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const downloadResume = async () => {
    if (!profile) return;
    try {
      await api.download('/api/candidates/me/resume', profile.resume_filename || 'resume');
    } catch (err) {
      toast(formatApiError(err), 'error', 'Download failed');
    }
  };

  const removeResume = async () => {
    setRemovingResume(true);
    try {
      const updated = await api.delete<CandidateProfile>('/api/candidates/me/resume');
      setProfile(updated);
      toast('Resume and extracted resume text were removed.', 'info', 'Resume removed');
      setConfirmDeleteResume(false);
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not remove resume');
    } finally {
      setRemovingResume(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Candidate workspace" title="My Profile" description="Loading your profile..." />
        <CardSkeleton lines={5} />
        <CardSkeleton lines={5} />
        <CardSkeleton lines={4} />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div>
        <PageHeader eyebrow="Candidate workspace" title="My Profile" />
        <ErrorBanner message={error || 'Profile could not be loaded.'} onRetry={load} />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader
        eyebrow="Candidate workspace"
        title="My Profile"
        description="This is your private source of truth. Recruiters never see these fields until an administrator approves an identity reveal."
        actions={
          <span className="chip font-mono !text-brand-200">{profile.public_id}</span>
        }
      />

      <div className="mb-5 grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-white">Profile completion</p>
              <p className="mt-0.5 text-xs text-slate-500">Complete every section to reach 100%.</p>
            </div>
            <span className="text-2xl font-extrabold text-white">{profile.completion}%</span>
          </div>
          <ProgressBar value={profile.completion} tone={profile.completion >= 80 ? 'emerald' : 'violet'} className="mt-3" />
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/10 text-sky-300">
            <UserRound size={18} />
          </span>
          <p className="text-xs leading-relaxed text-slate-400">
            Email <span className="font-medium text-slate-200">{profile.email}</span> is your login and cannot be changed here.
          </p>
        </Card>
      </div>

      <form onSubmit={submit} className="space-y-5" noValidate>
        {formError && <ErrorBanner message={formError} />}

        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-bold text-white">Basic information</h2>
          <p className="mt-1 text-sm text-slate-400">A clear headline helps you present your direction. It stays hidden in blind review.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required>
              <Input value={form.full_name} onChange={(event) => set('full_name', event.target.value)} placeholder="Your full name" />
            </Field>
            <Field label="Professional headline" hint="For example: Final-year CS student building backend APIs.">
              <Input value={form.headline} onChange={(event) => set('headline', event.target.value)} placeholder="Short professional headline" maxLength={200} />
            </Field>
            <Field label="Phone" hint="Hidden from recruiters until a reveal request is approved.">
              <Input value={form.phone} onChange={(event) => set('phone', event.target.value)} placeholder="+91 90000 00000" />
            </Field>
            <Field label="Location">
              <Input value={form.location} onChange={(event) => set('location', event.target.value)} placeholder="City, State" />
            </Field>
            <Field label="Career objective" className="sm:col-span-2" hint="What kind of role are you seeking, and what do you want to build?">
              <Textarea value={form.career_objective} onChange={(event) => set('career_objective', event.target.value)} placeholder="Describe your goal in 2–4 sentences." rows={4} />
            </Field>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-bold text-white">Education</h2>
          <p className="mt-1 text-sm text-slate-400">Education is shown on your passport but hidden from recruiters in the blind pool.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="College or university">
              <Input value={form.education} onChange={(event) => set('education', event.target.value)} placeholder="Institution name" />
            </Field>
            <Field label="Degree">
              <Input value={form.degree} onChange={(event) => set('degree', event.target.value)} placeholder="e.g. B.Tech, B.Sc., BCA" />
            </Field>
            <Field label="Department or specialisation">
              <Input value={form.department} onChange={(event) => set('department', event.target.value)} placeholder="e.g. Computer Science" />
            </Field>
            <Field label="Graduation year">
              <Select value={form.graduation_year} onChange={(event) => set('graduation_year', event.target.value)}>
                <option value="">Not specified</option>
                {Array.from({ length: 14 }, (_, index) => new Date().getFullYear() - 6 + index).map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-bold text-white">Skills</h2>
          <p className="mt-1 text-sm text-slate-400">Profile skills are labelled Self-Reported until evidence or repository analysis supports them.</p>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <Field label="Technical skills" hint="Type a skill, press Enter or comma. Pick suggestions or add your own.">
              <SkillInput id="technical-skills" value={form.technical_skills} onChange={(next) => set('technical_skills', next)} suggestions={SUGGESTED_SKILLS} placeholder="e.g. Python, React, SQL..." />
            </Field>
            <Field label="Soft skills">
              <SkillInput id="soft-skills" value={form.soft_skills} onChange={(next) => set('soft_skills', next)} suggestions={SOFT_SUGGESTIONS} placeholder="e.g. Communication, Teamwork..." accent="sky" />
            </Field>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-bold text-white">Portfolio links</h2>
          <p className="mt-1 text-sm text-slate-400">Use full URLs that start with http:// or https://.</p>
          <div className="mt-5 grid gap-4 lg:grid-cols-3">
            <Field label="GitHub profile">
              <Input type="url" value={form.github_url} onChange={(event) => set('github_url', event.target.value)} placeholder="https://github.com/username" />
            </Field>
            <Field label="LinkedIn profile">
              <Input type="url" value={form.linkedin_url} onChange={(event) => set('linkedin_url', event.target.value)} placeholder="https://linkedin.com/in/username" />
            </Field>
            <Field label="Portfolio URL">
              <Input type="url" value={form.portfolio_url} onChange={(event) => set('portfolio_url', event.target.value)} placeholder="https://your-portfolio.com" />
            </Field>
          </div>
        </Card>

        <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-ink-850/95 px-4 py-3 shadow-card backdrop-blur-xl">
          <p className="text-xs text-slate-400">Changes are saved to the local database. Your score and AI analysis refresh after each save.</p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setForm(toForm(profile))} disabled={saving}>
              Reset changes
            </Button>
            <Button type="submit" loading={saving} icon={<Save size={16} />}>
              Save profile
            </Button>
          </div>
        </div>
      </form>

      <Card className="mt-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <FileText size={17} className="text-brand-300" /> Resume
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-400">
              Upload a PDF, DOCX, TXT or MD file (max 5 MB). Text from PDF, DOCX, TXT and MD files is extracted for skill analysis. Resume files are never exposed to blind recruiters.
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md"
            className="hidden"
            onChange={(event) => uploadResume(event.target.files?.[0])}
          />
          <Button variant="secondary" loading={uploading} icon={<Upload size={16} />} onClick={() => fileInputRef.current?.click()}>
            {profile.has_resume ? 'Replace resume' : 'Upload resume'}
          </Button>
        </div>

        <AnimatePresence mode="wait">
          {profile.has_resume ? (
            <motion.div
              key="resume"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-300">
                  <FileText size={18} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{profile.resume_filename}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {profile.resume_text_available ? 'Text extracted for skill analysis' : 'File stored. No readable text could be extracted.'}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" icon={<Download size={14} />} onClick={downloadResume}>
                  Download
                </Button>
                <Button variant="danger" size="sm" icon={<Trash2 size={14} />} onClick={() => setConfirmDeleteResume(true)}>
                  Remove
                </Button>
              </div>
            </motion.div>
          ) : (
            <motion.p key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-slate-500">
              No resume uploaded yet. Resume text is optional; your evidence is the main input for skill analysis.
            </motion.p>
          )}
        </AnimatePresence>
      </Card>

      <p className="mt-4 text-center text-[11px] text-slate-500">
        Profile last updated {formatDate(profile.updated_at, true)} · Resume upload limit {formatBytes(5 * 1024 * 1024)}
      </p>

      <ConfirmDialog
        open={confirmDeleteResume}
        onClose={() => setConfirmDeleteResume(false)}
        onConfirm={removeResume}
        title="Remove your resume?"
        message="The uploaded file and any resume text used by skill analysis will be deleted. Your profile and evidence stay intact."
        confirmLabel="Remove resume"
        loading={removingResume}
      />
    </motion.div>
  );
}
