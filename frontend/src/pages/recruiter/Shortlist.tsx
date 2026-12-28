import { motion } from 'framer-motion';
import { ArrowRight, EyeOff, ListChecks, ShieldCheck, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, CardSkeleton, ConfirmDialog, EmptyState, ErrorBanner, PageHeader, Select } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import type { Job, ShortlistEntry } from '../../types';
import { formatDate } from '../../utils/format';

const STATUS_OPTIONS: Array<{ value: ShortlistEntry['status']; label: string }> = [
  { value: 'SHORTLISTED', label: 'Shortlisted' },
  { value: 'REVIEWING', label: 'Reviewing' },
  { value: 'INTERVIEW', label: 'Interview' },
  { value: 'OFFER', label: 'Offer' },
  { value: 'REJECTED', label: 'Not progressing' },
];

const STATUS_TONE: Record<string, 'violet' | 'sky' | 'emerald' | 'amber' | 'rose'> = {
  SHORTLISTED: 'violet',
  REVIEWING: 'sky',
  INTERVIEW: 'amber',
  OFFER: 'emerald',
  REJECTED: 'rose',
};

export default function RecruiterShortlistPage() {
  const { toast } = useToast();
  const [entries, setEntries] = useState<ShortlistEntry[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ShortlistEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [shortlistData, jobData] = await Promise.all([
        api.get<ShortlistEntry[]>('/api/recruiter/shortlist'),
        api.get<Job[]>('/api/jobs'),
      ]);
      setEntries(shortlistData);
      setJobs(jobData);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (entry: ShortlistEntry, status: ShortlistEntry['status']) => {
    setBusyId(entry.id);
    try {
      const updated = await api.patch<ShortlistEntry>(`/api/recruiter/shortlist/${entry.id}`, { status, job_id: entry.job_id });
      setEntries((current) => current.map((row) => (row.id === entry.id ? updated : row)));
      toast(`Stage changed to '${updated.status_label}'. The candidate was notified.`, 'success', 'Shortlist updated');
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not update shortlist');
    } finally {
      setBusyId(null);
    }
  };

  const confirmRemove = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/api/recruiter/shortlist/${pendingDelete.id}`);
      toast('Candidate removed from your shortlist.', 'info', 'Shortlist updated');
      setPendingDelete(null);
      await load();
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not remove entry');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader
        eyebrow="Recruiter workspace"
        title="Shortlist"
        description="Track the candidates you want to progress. Entries stay blind: you see an anonymous ID and evidence, and the candidate sees stage updates without your identity."
        actions={<Link to="/recruiter/candidates" className="btn-primary">Find candidates <ArrowRight size={15} /></Link>}
      />

      {loading ? (
        <div className="space-y-4">{Array.from({ length: 3 }).map((_, index) => <CardSkeleton key={index} lines={4} />)}</div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : entries.length === 0 ? (
        <EmptyState icon={ListChecks} title="Your shortlist is empty" description="Open the blind candidate pool, review evidence and add promising graduates to track them through your pipeline." action={<Link to="/recruiter/candidates" className="btn-primary">Browse candidate pool</Link>} />
      ) : (
        <div className="space-y-4">
          {entries.map((entry) => (
            <Card key={entry.id} className="p-5 sm:p-6" hover>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-brand-200">{entry.anonymous_id}</span>
                    {entry.identity_revealed ? <Badge tone="emerald"><ShieldCheck size={11} /> Identity approved</Badge> : <Badge tone="amber"><EyeOff size={11} /> Blind</Badge>}
                    <Badge tone={STATUS_TONE[entry.status] || 'violet'}>{entry.status_label}</Badge>
                  </div>
                  <h2 className="mt-2 text-lg font-extrabold tracking-tight text-white">{entry.display_name}</h2>
                  <p className="mt-0.5 text-xs text-slate-400">{entry.job_title ? `Role: ${entry.job_title}` : 'No specific role linked'} · Added {formatDate(entry.created_at)}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {entry.candidate.skills.slice(0, 8).map((skill) => <span key={skill.name} className="chip !text-[10px]">{skill.name}</span>)}
                    {entry.candidate.skills.length === 0 && <span className="text-xs text-slate-500">No extracted skills yet.</span>}
                  </div>
                  <p className="mt-3 text-xs text-slate-500">{entry.candidate.evidence_count} evidence record(s) · {entry.candidate.verified_evidence_count} admin-verified · Proof score <span className="font-bold text-slate-200">{entry.candidate.score.overall.toFixed(1)}</span></p>
                </div>
                <div className="w-full shrink-0 space-y-2 sm:w-52">
                  <label className="label" htmlFor={`status-${entry.id}`}>Hiring stage</label>
                  <Select id={`status-${entry.id}`} value={entry.status} disabled={busyId === entry.id} onChange={(event) => updateStatus(entry, event.target.value as ShortlistEntry['status'])}>
                    {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </Select>
                  <div className="flex gap-2">
                    <Link to={`/recruiter/candidates/${entry.candidate_id}`} className="btn-secondary flex-1 !px-3 !py-2 text-xs">View profile</Link>
                    <Button variant="danger" size="sm" icon={<Trash2 size={14} />} onClick={() => setPendingDelete(entry)} aria-label="Remove from shortlist" />
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => !deleting && setPendingDelete(null)}
        onConfirm={confirmRemove}
        loading={deleting}
        title="Remove from shortlist?"
        message={pendingDelete ? `${pendingDelete.display_name} (${pendingDelete.anonymous_id}) will be removed from your shortlist. Their profile and evidence stay unchanged.` : ''}
        confirmLabel="Remove candidate"
      />
    </motion.div>
  );
}
