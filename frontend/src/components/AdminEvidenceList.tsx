import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Flag,
  FlagOff,
  FolderKanban,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../contexts/ToastContext';
import { api, formatApiError } from '../services/api';
import type { AdminEvidence, EvidenceDocument } from '../types';
import { EVIDENCE_CATEGORIES, formatBytes, formatDate, titleCase } from '../utils/format';
import { Badge, Button, Card, CardSkeleton, EmptyState, ErrorBanner, Field, Modal, PageHeader, Select, StatusBadge, Textarea } from './ui';

type Mode = 'queue' | 'certificates' | 'flagged';

const COPY: Record<Mode, { title: string; description: string; emptyTitle: string; emptyText: string }> = {
  queue: {
    title: 'Evidence Verification',
    description: 'Review candidate evidence, open the uploaded documents and approve or reject verification. Only administrators can mark evidence Admin-Verified. Every decision is logged.',
    emptyTitle: 'No evidence matches these filters',
    emptyText: 'Try a different status, category or pending filter. New submissions from candidates appear here automatically.',
  },
  certificates: {
    title: 'Certificate Verification',
    description: 'Evidence in the Certifications category, plus any record with "certif" in its title. Check the uploaded certificate before approving it as Admin-Verified.',
    emptyTitle: 'No certificates to review',
    emptyText: 'When candidates submit certifications, they appear here for document review.',
  },
  flagged: {
    title: 'Flagged Records',
    description: 'Evidence flagged by an administrator for a closer look. Review the documents, add notes, approve the record or remove the flag. Flagging verified evidence revokes its verified status until a new approval.',
    emptyTitle: 'No flagged records',
    emptyText: 'Flagged evidence appears here. You can flag records from Evidence Verification or Certificate Verification.',
  },
};

export default function AdminEvidenceList({ mode }: { mode: Mode }) {
  const { toast } = useToast();
  const copy = COPY[mode];
  const [items, setItems] = useState<AdminEvidence[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [pendingOnly, setPendingOnly] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [reviewing, setReviewing] = useState<AdminEvidence | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewingBusy, setReviewingBusy] = useState(false);

  const [flagging, setFlagging] = useState<AdminEvidence | null>(null);
  const [flagReason, setFlagReason] = useState('');
  const [flagError, setFlagError] = useState('');
  const [flagBusy, setFlagBusy] = useState(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      let path = '/api/admin/evidence';
      if (mode === 'certificates') path = '/api/admin/certificates';
      else if (mode === 'flagged') path = '/api/admin/flagged';
      else {
        path = `/api/admin/evidence${api.query({ verification_status: statusFilter, category: categoryFilter, pending: pendingOnly ? 'true' : undefined })}`;
      }
      setItems(await api.get<AdminEvidence[]>(path));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [mode, statusFilter, categoryFilter, pendingOnly]);

  useEffect(() => {
    load();
  }, [load]);

  const openReview = (evidence: AdminEvidence) => {
    setReviewing(evidence);
    setReviewNotes('');
    setReviewError('');
  };

  const runReview = async (decision: 'APPROVED' | 'REJECTED') => {
    if (!reviewing) return;
    setReviewError('');
    setReviewingBusy(true);
    try {
      await api.post<AdminEvidence>(`/api/admin/evidence/${reviewing.id}/verify`, { decision, notes: reviewNotes.trim() });
      toast(
        decision === 'APPROVED'
          ? `'${reviewing.title}' is now Admin-Verified. The candidate was notified and the score was recalculated.`
          : `'${reviewing.title}' was rejected and returned to an unverified status. The candidate was notified.`,
        decision === 'APPROVED' ? 'success' : 'warning',
        'Review recorded',
      );
      setReviewing(null);
      await load();
    } catch (err) {
      const message = formatApiError(err);
      setReviewError(message);
      toast(message, 'error', 'Could not save review');
    } finally {
      setReviewingBusy(false);
    }
  };

  const submitFlag = async () => {
    if (!flagging) return;
    setFlagError('');
    if (!flagReason.trim()) {
      setFlagError('Give a short reason so the candidate understands what to fix.');
      return;
    }
    setFlagBusy(true);
    try {
      await api.post<AdminEvidence>(`/api/admin/evidence/${flagging.id}/flag`, { flagged: true, reason: flagReason.trim() });
      toast(`'${flagging.title}' was flagged. The candidate was notified and the action was logged.`, 'warning', 'Record flagged');
      setFlagging(null);
      await load();
    } catch (err) {
      const message = formatApiError(err);
      setFlagError(message);
      toast(message, 'error', 'Could not flag evidence');
    } finally {
      setFlagBusy(false);
    }
  };

  const removeFlag = async (evidence: AdminEvidence) => {
    setBusyId(evidence.id);
    try {
      await api.post<AdminEvidence>(`/api/admin/evidence/${evidence.id}/flag`, { flagged: false, reason: '' });
      toast(`Flag removed from '${evidence.title}'.`, 'success', 'Flag cleared');
      await load();
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not remove flag');
    } finally {
      setBusyId(null);
    }
  };

  const downloadDocument = async (document: EvidenceDocument) => {
    setDownloadingId(document.id);
    try {
      await api.download(`/api/admin/documents/${document.id}/download`, document.filename);
    } catch (err) {
      toast(formatApiError(err), 'error', 'Download failed');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader eyebrow="Administration" title={copy.title} description={copy.description} />

      {mode === 'queue' && (
        <Card className="mb-5 p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="w-auto min-w-[180px] !py-2 text-xs" aria-label="Filter by verification status">
              <option value="">All verification statuses</option>
              <option value="SELF_REPORTED">Self-Reported</option>
              <option value="AI_INFERRED">AI-Inferred</option>
              <option value="ADMIN_VERIFIED">Admin-Verified</option>
            </Select>
            <Select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="w-auto min-w-[190px] !py-2 text-xs" aria-label="Filter by category">
              <option value="">All categories</option>
              {EVIDENCE_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
            </Select>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-300">
              <input type="checkbox" checked={pendingOnly} onChange={(event) => setPendingOnly(event.target.checked)} className="h-4 w-4 accent-violet-500" />
              Never reviewed only
            </label>
            <span className="ml-auto text-xs text-slate-500">{loading ? 'Loading...' : `${items.length} record${items.length === 1 ? '' : 's'}`}</span>
          </div>
        </Card>
      )}

      {loading ? (
        <div className="space-y-4">{Array.from({ length: 3 }).map((_, index) => <CardSkeleton key={index} lines={6} />)}</div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState icon={mode === 'flagged' ? Flag : mode === 'certificates' ? ShieldCheck : FolderKanban} title={copy.emptyTitle} description={copy.emptyText} />
      ) : (
        <div className="space-y-4">
          <AnimatePresence initial={false}>
            {items.map((evidence) => (
              <motion.div key={evidence.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <Card className={`p-5 sm:p-6 ${evidence.flagged ? '!border-amber-500/30' : ''}`}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="violet">{evidence.category}</Badge>
                        <StatusBadge status={evidence.verification_status} />
                        {evidence.flagged && <Badge tone="amber"><AlertTriangle size={11} /> Flagged</Badge>}
                        {evidence.source === 'github' && <Badge tone="sky">From GitHub analysis</Badge>}
                      </div>
                      <h2 className="mt-2.5 text-lg font-extrabold tracking-tight text-white">{evidence.title}</h2>
                      <p className="mt-1 text-xs text-slate-400">
                        <span className="font-semibold text-slate-200">{evidence.candidate?.full_name || 'Unknown candidate'}</span> · {evidence.candidate?.public_id} · {evidence.candidate?.email}
                        {evidence.candidate?.education ? ` · ${evidence.candidate.education}` : ''}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">Submitted {formatDate(evidence.created_at, true)} · Evidence #{evidence.id}{evidence.date ? ` · Dated ${formatDate(evidence.date)}` : ''}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" icon={<ShieldCheck size={14} />} onClick={() => openReview(evidence)}>
                        {evidence.verification_status === 'ADMIN_VERIFIED' && !evidence.flagged ? 'Re-review' : 'Review'}
                      </Button>
                      {evidence.flagged ? (
                        <Button variant="secondary" size="sm" loading={busyId === evidence.id} icon={<FlagOff size={14} />} onClick={() => removeFlag(evidence)}>Remove flag</Button>
                      ) : (
                        <Button variant="secondary" size="sm" icon={<Flag size={14} />} onClick={() => { setFlagging(evidence); setFlagReason(''); setFlagError(''); }}>Flag</Button>
                      )}
                    </div>
                  </div>

                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-300">{evidence.description}</p>

                  {evidence.skills.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">{evidence.skills.map((skill) => <span key={skill} className="chip !text-[10px]">{skill}</span>)}</div>
                  )}

                  {evidence.flagged && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-3.5 py-3 text-xs leading-relaxed text-amber-100">
                      <AlertTriangle size={14} className="mt-0.5 shrink-0" /> <span><strong>Flag reason:</strong> {evidence.flag_reason || 'No reason recorded.'}</span>
                    </div>
                  )}

                  <div className="mt-4 grid gap-4 lg:grid-cols-2">
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500"><FileText size={13} /> Uploaded documents ({evidence.documents.length})</p>
                      {evidence.documents.length === 0 ? (
                        <p className="mt-2 text-xs text-slate-500">No documents were attached. Review the description, skills and external link only.</p>
                      ) : (
                        <div className="mt-2 space-y-1.5">
                          {evidence.documents.map((document) => (
                            <div key={document.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-2.5 py-2">
                              <div className="min-w-0"><p className="truncate text-xs font-medium text-slate-200">{document.filename}</p><p className="text-[10px] text-slate-500">{formatBytes(document.size)} · {formatDate(document.uploaded_at)}</p></div>
                              <Button variant="secondary" size="sm" loading={downloadingId === document.id} icon={<Download size={13} />} onClick={() => downloadDocument(document)}>Open</Button>
                            </div>
                          ))}
                        </div>
                      )}
                      {evidence.external_url && <a href={evidence.external_url} target="_blank" rel="noreferrer" className="link mt-2.5 inline-flex items-center gap-1.5 break-all text-xs"><ExternalLink size={12} className="shrink-0" /> {evidence.external_url}</a>}
                    </div>

                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Verification history ({evidence.reviews.length})</p>
                      {evidence.reviews.length === 0 ? (
                        <p className="mt-2 text-xs text-slate-500">No administrator has reviewed this record yet.</p>
                      ) : (
                        <div className="mt-2 space-y-2">
                          {evidence.reviews.slice(0, 4).map((review) => (
                            <div key={review.id} className="rounded-lg bg-white/[0.03] px-2.5 py-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <Badge tone={review.decision === 'APPROVED' ? 'emerald' : 'rose'}>{review.decision === 'APPROVED' ? 'Approved' : 'Rejected'}</Badge>
                                <span className="text-[10px] text-slate-500">{formatDate(review.created_at, true)}</span>
                              </div>
                              {review.notes && <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{review.notes}</p>}
                              <p className="mt-1 text-[10px] text-slate-500">By {review.admin_name}</p>
                            </div>
                          ))}
                        </div>
                      )}
                      <p className="mt-2 text-[10px] leading-relaxed text-slate-500">Approving sets status to Admin-Verified. Rejecting returns manual evidence to Self-Reported and GitHub evidence to AI-Inferred.</p>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      <Modal
        open={Boolean(reviewing)}
        onClose={() => !reviewingBusy && setReviewing(null)}
        title="Review evidence"
        description={reviewing ? `${reviewing.title} · ${reviewing.candidate?.full_name || 'Unknown candidate'}` : ''}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReviewing(null)} disabled={reviewingBusy}>Cancel</Button>
            <Button variant="danger" loading={reviewingBusy} icon={<XCircle size={15} />} onClick={() => runReview('REJECTED')}>Reject</Button>
            <Button loading={reviewingBusy} icon={<CheckCircle2 size={15} />} onClick={() => runReview('APPROVED')}>Approve as Admin-Verified</Button>
          </>
        }
      >
        {reviewing && (
          <div className="space-y-4">
            {reviewError && <ErrorBanner message={reviewError} />}
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-sm leading-relaxed text-slate-300">
              <div className="mb-2 flex flex-wrap items-center gap-2"><StatusBadge status={reviewing.verification_status} />{reviewing.flagged && <Badge tone="amber">Flagged: {reviewing.flag_reason}</Badge>}</div>
              <p className="whitespace-pre-line">{reviewing.description}</p>
              {reviewing.documents.length > 0 && (
                <div className="mt-3 border-t border-white/[0.06] pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Documents to open before deciding</p>
                  <div className="mt-2 flex flex-wrap gap-2">{reviewing.documents.map((document) => <Button key={document.id} variant="secondary" size="sm" loading={downloadingId === document.id} icon={<Download size={13} />} onClick={() => downloadDocument(document)}>{document.filename}</Button>)}</div>
                </div>
              )}
            </div>
            <Field label="Verification notes" hint="Explain what you checked. The candidate sees these notes in their notification. Notes are stored in the verification history and audit log.">
              <Textarea value={reviewNotes} onChange={(event) => setReviewNotes(event.target.value)} placeholder="e.g. Certificate matches the candidate name, issuer and date. Project description is specific and consistent." rows={4} maxLength={2000} />
            </Field>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 text-xs leading-relaxed text-slate-400">
              <strong className="text-slate-200">Effect of approval:</strong> status becomes Admin-Verified, any flag is cleared, the candidate is notified, their Proof-of-Work score is recalculated and the decision is written to the audit log. <strong className="text-slate-200">Effect of rejection:</strong> the record returns to {reviewing.source === 'github' ? 'AI-Inferred' : 'Self-Reported'}, the candidate is notified and the decision is logged.
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(flagging)}
        onClose={() => !flagBusy && setFlagging(null)}
        title="Flag this evidence"
        description={flagging ? `'${flagging.title}' · ${flagging.candidate?.full_name || 'Unknown candidate'}` : ''}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFlagging(null)} disabled={flagBusy}>Cancel</Button>
            <Button variant="danger" loading={flagBusy} icon={<Flag size={15} />} onClick={submitFlag}>Flag record</Button>
          </>
        }
      >
        <div className="space-y-3">
          {flagError && <ErrorBanner message={flagError} />}
          <Field label="Reason shown to the candidate" required>
            <Textarea value={flagReason} onChange={(event) => setFlagReason(event.target.value)} placeholder="e.g. Uploaded certificate is blurred. Please attach a clear copy." rows={4} maxLength={1000} />
          </Field>
          <p className="text-xs leading-relaxed text-slate-500">If this evidence is currently Admin-Verified, flagging revokes that status and returns it to Self-Reported for a new review. The candidate receives a warning notification and the action is logged.</p>
        </div>
      </Modal>
      <p className="mt-4 text-center text-[11px] text-slate-500">Review state labels: {Object.values({ SELF_REPORTED: 'Self-Reported', AI_INFERRED: 'AI-Inferred', ADMIN_VERIFIED: 'Admin-Verified' }).map(titleCase).join(' · ')}</p>
    </motion.div>
  );
}
