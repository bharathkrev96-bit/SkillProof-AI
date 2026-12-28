import { motion } from 'framer-motion';
import { BriefcaseBusiness, CheckCircle2, Clock, Eye, EyeOff, ShieldAlert, UserRound, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card, CardSkeleton, EmptyState, ErrorBanner, Field, PageHeader, Select, Textarea } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import { formatDate } from '../../utils/format';

interface AdminReveal {
  id: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reason: string;
  admin_note: string;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by_name: string | null;
  recruiter: { id: number | null; full_name: string; company: string; email: string };
  candidate: { id: number; public_id: string; anonymous_id: string; full_name: string; email: string } | null;
  job: { id: number; title: string } | null;
}

export default function AdminRevealRequestsPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<AdminReveal[]>([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await api.get<AdminReveal[]>(`/api/admin/reveal-requests${api.query({ status })}`));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const review = async (row: AdminReveal, decision: 'APPROVED' | 'REJECTED') => {
    setBusyId(row.id);
    try {
      const updated = await api.post<AdminReveal>(`/api/admin/reveal-requests/${row.id}/review`, { decision, admin_note: (notes[row.id] || '').trim() });
      setRows((current) => current.map((item) => (item.id === row.id ? updated : item)));
      toast(
        decision === 'APPROVED'
          ? `Identity revealed to ${row.recruiter.full_name || row.recruiter.email} for this candidate only. Both parties were notified.`
          : 'Reveal request rejected. The candidate stays hidden and both parties were notified.',
        decision === 'APPROVED' ? 'success' : 'warning',
        'Reveal decision recorded',
      );
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not review request');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader
        eyebrow="Administration"
        title="Reveal Requests"
        description="Recruiters must give a reason to request a candidate's identity. Approve only when the reason is justified. Approval reveals identity to that recruiter for that candidate only and is logged."
        actions={
          <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-auto min-w-[165px] !py-2 text-xs" aria-label="Filter reveal requests by status">
            <option value="">All statuses</option><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option>
          </Select>
        }
      />

      {loading ? (
        <div className="space-y-4">{Array.from({ length: 3 }).map((_, index) => <CardSkeleton key={index} lines={5} />)}</div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : rows.length === 0 ? (
        <EmptyState icon={Eye} title={status ? 'No reveal requests with this status' : 'No reveal requests yet'} description="When a recruiter asks to see a candidate's identity, the request appears here for review. No identity is disclosed without your approval." />
      ) : (
        <div className="space-y-4">
          {rows.map((row) => (
            <Card key={row.id} className={`p-5 sm:p-6 ${row.status === 'PENDING' ? '!border-amber-500/25' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={row.status === 'PENDING' ? 'amber' : row.status === 'APPROVED' ? 'emerald' : 'rose'}>
                    {row.status === 'PENDING' ? <Clock size={11} /> : row.status === 'APPROVED' ? <CheckCircle2 size={11} /> : <XCircle size={11} />} {row.status}
                  </Badge>
                  <span className="text-xs text-slate-500">Requested {formatDate(row.created_at, true)}</span>
                </div>
                <span className="text-xs text-slate-500">Request #{row.id}</span>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500"><UserRound size={13} /> Recruiter requesting access</p>
                  <p className="mt-2 text-sm font-bold text-white">{row.recruiter.full_name || 'Unnamed recruiter'}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{row.recruiter.company || 'No company set'} · {row.recruiter.email}</p>
                  <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-slate-300"><BriefcaseBusiness size={13} className="mt-0.5 shrink-0 text-slate-500" /> {row.job ? `Related job: ${row.job.title}` : 'No specific job linked'}</p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500"><ShieldAlert size={13} /> Candidate whose identity would be shared</p>
                  <p className="mt-2 text-sm font-bold text-white">{row.candidate?.full_name || 'Candidate profile missing'}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{row.candidate?.email} · <span className="font-mono text-brand-200">{row.candidate?.public_id}</span> · <span className="font-mono">{row.candidate?.anonymous_id}</span></p>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-500">Approval gives this recruiter access to name, email, phone, education, portfolio links, evidence links and uploaded document names. Their other recruiter views stay blind.</p>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-brand-500/20 bg-brand-500/[0.05] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-300">Recruiter's stated reason</p>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-200">{row.reason}</p>
              </div>

              {row.status === 'PENDING' ? (
                <div className="mt-4 space-y-3">
                  <Field label="Administrator note" hint="Optional. Shared with the recruiter and candidate in their notifications and stored in the audit log.">
                    <Textarea value={notes[row.id] || ''} onChange={(event) => setNotes({ ...notes, [row.id]: event.target.value })} placeholder="e.g. Reason verified with the hiring manager. Approved for the final interview stage." rows={3} maxLength={1000} />
                  </Field>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button variant="danger" loading={busyId === row.id} icon={<XCircle size={15} />} onClick={() => review(row, 'REJECTED')}>Reject request</Button>
                    <Button loading={busyId === row.id} icon={<Eye size={15} />} onClick={() => review(row, 'APPROVED')}>Approve reveal</Button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-2">{row.status === 'APPROVED' ? <Eye size={14} className="text-emerald-300" /> : <EyeOff size={14} className="text-rose-300" />} {row.status === 'APPROVED' ? 'Identity visible to the requesting recruiter' : 'Identity remains hidden from the requesting recruiter'}{row.reviewed_by_name ? ` · decided by ${row.reviewed_by_name}` : ''}</span>
                  <span>{formatDate(row.reviewed_at, true)}</span>
                  {row.admin_note && <p className="w-full text-slate-300"><strong className="text-slate-500">Admin note:</strong> {row.admin_note}</p>}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </motion.div>
  );
}
