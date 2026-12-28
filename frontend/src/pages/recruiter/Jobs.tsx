import { motion } from 'framer-motion';
import { BriefcaseBusiness, MapPin, Pencil, Plus, Trash2, UsersRound } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SkillInput } from '../../components/SkillInput';
import { Badge, Button, Card, CardSkeleton, ConfirmDialog, EmptyState, ErrorBanner, Field, Input, Modal, PageHeader, Select, Textarea } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import type { Job } from '../../types';
import { SUGGESTED_SKILLS, formatDate } from '../../utils/format';

interface JobForm {
  title: string;
  company: string;
  location: string;
  job_type: string;
  experience_min: string;
  experience_max: string;
  description: string;
  required_skills: string[];
}

const EMPTY_FORM: JobForm = {
  title: '',
  company: '',
  location: '',
  job_type: 'Full-time',
  experience_min: '0',
  experience_max: '2',
  description: '',
  required_skills: [],
};

export default function RecruiterJobsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Job | null>(null);
  const [form, setForm] = useState<JobForm>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Job | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setJobs(await api.get<Job[]>('/api/jobs'));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openNew = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, company: user?.company || '' });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (job: Job) => {
    setEditing(job);
    setForm({
      title: job.title,
      company: job.company,
      location: job.location,
      job_type: job.job_type,
      experience_min: String(job.experience_min),
      experience_max: String(job.experience_max),
      description: job.description,
      required_skills: job.required_skills || [],
    });
    setFormError('');
    setModalOpen(true);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    if (form.title.trim().length < 2) return setFormError('Job title must contain at least 2 characters.');
    if (!form.required_skills.length) return setFormError('Add at least one required skill.');
    const min = Number(form.experience_min);
    const max = Number(form.experience_max);
    if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < 0) return setFormError('Experience values must be zero or more.');
    if (max < min) return setFormError('Maximum experience cannot be less than minimum experience.');
    const payload = {
      title: form.title.trim(),
      company: form.company.trim(),
      location: form.location.trim(),
      job_type: form.job_type,
      experience_min: min,
      experience_max: max,
      description: form.description.trim(),
      required_skills: form.required_skills,
    };
    setSaving(true);
    try {
      if (editing) {
        await api.put<Job>(`/api/jobs/${editing.id}`, payload);
        toast('Job updated. Candidate gap analysis will use the new requirements.', 'success', 'Job saved');
      } else {
        await api.post<Job>('/api/jobs', payload);
        toast('Job created. Recruiters can now shortlist candidates for this role and candidates can compare their skills.', 'success', 'Job posted');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      const message = formatApiError(err);
      setFormError(message);
      toast(message, 'error', 'Could not save job');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/api/jobs/${pendingDelete.id}`);
      toast('Job deleted. Existing shortlist entries and notes were kept without a job link.', 'info', 'Job removed');
      setPendingDelete(null);
      await load();
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not delete job');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader
        eyebrow="Recruiter workspace"
        title="Job Management"
        description="Create roles with clear required skills and experience. Candidates use these requirements for Skill Gap Analysis, and you can attach shortlist entries to each job."
        actions={<Button icon={<Plus size={16} />} onClick={openNew}>Create job</Button>}
      />

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 4 }).map((_, index) => <CardSkeleton key={index} lines={5} />)}</div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={BriefcaseBusiness}
          title="No jobs yet"
          description="Create your first role with the skills you need. Keep requirements specific so evidence-backed candidates can see how they align."
          action={<Button icon={<Plus size={16} />} onClick={openNew}>Create your first job</Button>}
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {jobs.map((job) => (
            <Card key={job.id} className="flex h-full flex-col p-5 sm:p-6" hover>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="violet">{job.job_type}</Badge>
                    <Badge tone="slate">{job.experience_min}–{job.experience_max} yrs experience</Badge>
                  </div>
                  <h2 className="mt-2.5 text-lg font-extrabold tracking-tight text-white">{job.title}</h2>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                    <span>{job.company || 'Company not stated'}</span>
                    <span className="inline-flex items-center gap-1"><MapPin size={12} /> {job.location || 'Location flexible'}</span>
                    <span>Posted {formatDate(job.created_at)}</span>
                  </p>
                </div>
                <Badge tone="emerald"><UsersRound size={11} /> {job.applications_shortlisted} shortlisted</Badge>
              </div>

              <p className="mt-3 line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-slate-300">{job.description || 'No job description provided.'}</p>

              <div className="mt-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Required skills</p>
                <div className="mt-2 flex flex-wrap gap-1.5">{job.required_skills.map((skill) => <span key={skill} className="rounded-lg border border-brand-500/20 bg-brand-500/[0.07] px-2.5 py-1 text-xs font-medium text-brand-200">{skill}</span>)}</div>
              </div>

              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-4">
                <Link to={`/recruiter/candidates?job=${job.id}`} className="link text-xs">Find candidates for this role</Link>
                <div className="flex gap-1.5">
                  <Button variant="secondary" size="sm" icon={<Pencil size={13} />} onClick={() => openEdit(job)}>Edit</Button>
                  <Button variant="ghost" size="sm" icon={<Trash2 size={13} />} className="!text-rose-300 hover:!bg-rose-500/10" onClick={() => setPendingDelete(job)}>Delete</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? 'Edit job' : 'Create a job'}
        description="Required skills should be concrete and evidence-friendly. They drive candidate gap analysis and your own comparison work."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" form="job-form" loading={saving}>{editing ? 'Save job' : 'Post job'}</Button>
          </>
        }
      >
        <form id="job-form" onSubmit={submit} className="space-y-4" noValidate>
          {formError && <ErrorBanner message={formError} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Job title" required><Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Junior Backend Engineer" maxLength={180} /></Field>
            <Field label="Company or team"><Input value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} placeholder="e.g. TalentBridge Labs" maxLength={180} /></Field>
            <Field label="Location"><Input value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="e.g. Bengaluru (Hybrid) or Remote" maxLength={160} /></Field>
            <Field label="Job type">
              <Select value={form.job_type} onChange={(event) => setForm({ ...form, job_type: event.target.value })}>
                {['Full-time', 'Internship', 'Part-time', 'Contract', 'Graduate programme'].map((type) => <option key={type} value={type}>{type}</option>)}
              </Select>
            </Field>
            <Field label="Minimum experience (years)" required><Input type="number" min={0} max={50} value={form.experience_min} onChange={(event) => setForm({ ...form, experience_min: event.target.value })} /></Field>
            <Field label="Maximum experience (years)" required><Input type="number" min={0} max={50} value={form.experience_max} onChange={(event) => setForm({ ...form, experience_max: event.target.value })} /></Field>
          </div>
          <Field label="Job description" hint="Describe the work, the team and what the candidate will own.">
            <Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="What will this person build or do? What evidence would show they can succeed?" rows={5} maxLength={6000} />
          </Field>
          <Field label="Required skills" required hint="Type a skill and press Enter. Suggested skills come from the platform taxonomy; you can add custom ones.">
            <SkillInput value={form.required_skills} onChange={(next) => setForm({ ...form, required_skills: next })} suggestions={SUGGESTED_SKILLS} placeholder="e.g. Python, SQL, Communication..." />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => !deleting && setPendingDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete this job?"
        message={pendingDelete ? `'${pendingDelete.title}' will be removed. Shortlist entries and notes linked to it are kept but lose their job link. Candidate gap analysis will no longer list this role.` : ''}
        confirmLabel="Delete job"
      />
    </motion.div>
  );
}
