import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CalendarDays,
  Download,
  ExternalLink,
  FileText,
  Filter,
  FolderKanban,
  Github,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { SkillInput } from '../../components/SkillInput';
import {
  Badge,
  Button,
  Card,
  CardSkeleton,
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import type { Evidence, EvidenceDocument } from '../../types';
import { EVIDENCE_CATEGORIES, SUGGESTED_SKILLS, formatBytes, formatDate } from '../../utils/format';

interface EvidenceForm {
  title: string;
  category: string;
  description: string;
  skills: string[];
  date: string;
  external_url: string;
}

const EMPTY_FORM: EvidenceForm = {
  title: '',
  category: 'Projects',
  description: '',
  skills: [],
  date: '',
  external_url: '',
};

type PendingAction =
  | { type: 'evidence'; evidence: Evidence }
  | { type: 'document'; evidence: Evidence; document: EvidenceDocument }
  | null;

export default function CandidateEvidencePage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Evidence[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Evidence | null>(null);
  const [form, setForm] = useState<EvidenceForm>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [pending, setPending] = useState<PendingAction>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [uploadingFor, setUploadingFor] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await api.get<Evidence[]>('/api/evidence'));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(
    () =>
      items.filter((item) => (!categoryFilter || item.category === categoryFilter) && (!statusFilter || item.verification_status === statusFilter)),
    [items, categoryFilter, statusFilter],
  );

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (evidence: Evidence) => {
    setEditing(evidence);
    setForm({
      title: evidence.title,
      category: evidence.category,
      description: evidence.description,
      skills: evidence.skills || [],
      date: evidence.date || '',
      external_url: evidence.external_url || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    if (form.title.trim().length < 2) return setFormError('Title must contain at least 2 characters.');
    if (form.description.trim().length < 5) return setFormError('Describe the work in at least 5 characters.');
    if (form.external_url && !/^https?:\/\//i.test(form.external_url.trim())) return setFormError('External URL must start with http:// or https://.');
    const payload = {
      title: form.title.trim(),
      category: form.category,
      description: form.description.trim(),
      skills: form.skills,
      date: form.date || null,
      external_url: form.external_url.trim(),
    };
    setSaving(true);
    try {
      if (editing) {
        const updated = await api.put<Evidence>(`/api/evidence/${editing.id}`, payload);
        toast(
          updated.verification_status === 'SELF_REPORTED' && editing.verification_status === 'ADMIN_VERIFIED'
            ? 'Evidence updated. Admin-Verified status was reset to Self-Reported for a new review.'
            : 'Evidence updated and your score was recalculated.',
          'success',
          'Evidence saved',
        );
      } else {
        await api.post<Evidence>('/api/evidence', payload);
        toast('Evidence added as Self-Reported. An administrator can review it for verification.', 'success', 'Evidence submitted');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      const message = formatApiError(err);
      setFormError(message);
      toast(message, 'error', 'Could not save evidence');
    } finally {
      setSaving(false);
    }
  };

  const confirmPending = async () => {
    if (!pending) return;
    setActionLoading(true);
    try {
      if (pending.type === 'evidence') {
        await api.delete(`/api/evidence/${pending.evidence.id}`);
        toast(`'${pending.evidence.title}' and its documents were deleted. Your score was recalculated.`, 'info', 'Evidence deleted');
      } else {
        await api.delete(`/api/evidence/documents/${pending.document.id}`);
        toast(`'${pending.document.filename}' was removed.`, 'info', 'Document deleted');
      }
      setPending(null);
      await load();
    } catch (err) {
      toast(formatApiError(err), 'error', 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  const uploadDocument = async (evidence: Evidence, file: File | undefined) => {
    if (!file) return;
    setUploadingFor(evidence.id);
    try {
      await api.upload<EvidenceDocument>(`/api/evidence/${evidence.id}/documents`, file);
      toast(`Document uploaded to '${evidence.title}'.`, 'success', 'Document added');
      await load();
    } catch (err) {
      toast(formatApiError(err), 'error', 'Document upload failed');
    } finally {
      setUploadingFor(null);
    }
  };

  const downloadDocument = async (document: EvidenceDocument) => {
    setDownloadingId(document.id);
    try {
      await api.download(`/api/evidence/documents/${document.id}/download`, document.filename);
    } catch (err) {
      toast(formatApiError(err), 'error', 'Download failed');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader
        eyebrow="Candidate workspace"
        title="My Evidence"
        description="Submit proof of your skills. Every item starts as Self-Reported. Only an administrator can mark it Admin-Verified."
        actions={
          <Button icon={<Plus size={16} />} onClick={openNew}>
            Add evidence
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-white/[0.07] bg-ink-850/60 p-3">
        <span className="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <Filter size={14} /> Filter
        </span>
        <Select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="w-auto min-w-[180px] !py-2 text-xs">
          <option value="">All categories</option>
          {EVIDENCE_CATEGORIES.map((category) => (
            <option key={category} value={category}>{category}</option>
          ))}
        </Select>
        <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="w-auto min-w-[180px] !py-2 text-xs">
          <option value="">All verification statuses</option>
          <option value="SELF_REPORTED">Self-Reported</option>
          <option value="AI_INFERRED">AI-Inferred</option>
          <option value="ADMIN_VERIFIED">Admin-Verified</option>
        </Select>
        <span className="ml-auto px-1 text-xs text-slate-500">
          Showing {filtered.length} of {items.length}
        </span>
      </div>

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <CardSkeleton key={index} lines={4} />
          ))}
        </div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No evidence yet"
          description="Your Proof-of-Work score starts at zero until you add evidence. Begin with a project, a hackathon, an internship or a certification."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button icon={<Plus size={16} />} onClick={openNew}>Add your first evidence</Button>
              <Link to="/candidate/github" className="btn-secondary">
                <Github size={16} /> Analyse a GitHub repo
              </Link>
            </div>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Filter}
          title="No evidence matches these filters"
          description="Try a different category or verification status."
          action={<Button variant="secondary" onClick={() => { setCategoryFilter(''); setStatusFilter(''); }}>Clear filters</Button>}
          compact
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <AnimatePresence initial={false}>
            {filtered.map((evidence) => (
              <motion.div key={evidence.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }}>
                <Card className="flex h-full flex-col p-5" hover>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="violet">{evidence.category}</Badge>
                        {evidence.source === 'github' && (
                          <Badge tone="sky">
                            <Github size={11} /> From GitHub analysis
                          </Badge>
                        )}
                      </div>
                      <h3 className="mt-2.5 text-base font-bold leading-snug text-white">{evidence.title}</h3>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        {evidence.date && (
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays size={12} /> {formatDate(evidence.date)}
                          </span>
                        )}
                        <span>Added {formatDate(evidence.created_at)}</span>
                      </p>
                    </div>
                    <StatusBadge status={evidence.verification_status} />
                  </div>

                  <p className="mt-3 line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-slate-300">{evidence.description}</p>

                  {evidence.skills.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {evidence.skills.map((skill) => (
                        <span key={skill} className="chip">{skill}</span>
                      ))}
                    </div>
                  )}

                  {evidence.flagged && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.08] px-3 py-2.5 text-xs leading-relaxed text-amber-200">
                      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                      <span>
                        <strong>Flagged by an administrator:</strong> {evidence.flag_reason || 'Please review this record.'}
                      </span>
                    </div>
                  )}

                  {evidence.external_url && (
                    <a href={evidence.external_url} target="_blank" rel="noreferrer" className="link mt-3 inline-flex w-fit items-center gap-1.5 break-all text-xs">
                      <ExternalLink size={13} className="shrink-0" /> {evidence.external_url}
                    </a>
                  )}

                  <div className="mt-4 rounded-xl border border-white/[0.06] bg-ink-900/50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <FileText size={13} /> Supporting documents ({evidence.documents.length})
                      </p>
                      <input
                        id={`doc-upload-${evidence.id}`}
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = '';
                          uploadDocument(evidence, file);
                        }}
                      />
                      <label htmlFor={`doc-upload-${evidence.id}`} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-brand-500/35 hover:text-white">
                        <Upload size={12} /> {uploadingFor === evidence.id ? 'Uploading...' : 'Upload'}
                      </label>
                    </div>
                    {evidence.documents.length === 0 ? (
                      <p className="mt-2 text-[11px] text-slate-500">No documents attached. PDF, PNG, JPG, WEBP, TXT or MD up to 5 MB.</p>
                    ) : (
                      <div className="mt-2 space-y-1.5">
                        {evidence.documents.map((document) => (
                          <div key={document.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-2.5 py-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-slate-200">{document.filename}</p>
                              <p className="text-[10px] text-slate-500">{formatBytes(document.size)} · {formatDate(document.uploaded_at)}</p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => downloadDocument(document)}
                                disabled={downloadingId === document.id}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-brand-300 disabled:opacity-50"
                                title="Download document"
                                aria-label={`Download ${document.filename}`}
                              >
                                <Download size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPending({ type: 'document', evidence, document })}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300"
                                title="Delete document"
                                aria-label={`Delete ${document.filename}`}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-4">
                    {evidence.source === 'github' ? (
                      <Link to="/candidate/github" className="text-[11px] text-slate-500 transition hover:text-brand-300">
                        Synced from GitHub analysis. Re-analyse or remove it there.
                      </Link>
                    ) : (
                      <span className="text-[11px] text-slate-500">Owned evidence · edit resets verified status</span>
                    )}
                    {evidence.source !== 'github' && (
                      <div className="flex gap-1.5">
                        <Button variant="secondary" size="sm" icon={<Pencil size={13} />} onClick={() => openEdit(evidence)}>
                          Edit
                        </Button>
                        <Button variant="ghost" size="sm" icon={<Trash2 size={13} />} className="!text-rose-300 hover:!bg-rose-500/10" onClick={() => setPending({ type: 'evidence', evidence })}>
                          Delete
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3.5 text-xs leading-relaxed text-slate-400">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-brand-300" />
        <p>
          Submitting evidence does not mark it verified. It starts as <strong className="text-slate-200">Self-Reported</strong>. GitHub analysis adds evidence as{' '}
          <strong className="text-slate-200">AI-Inferred</strong>. An administrator reviews your document and description before anything becomes{' '}
          <strong className="text-emerald-300">Admin-Verified</strong>.
        </p>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? 'Edit evidence' : 'Add evidence'}
        description={editing ? 'Saving changes to Admin-Verified evidence returns it to Self-Reported for a fresh review.' : 'Describe what you did, which skills it shows and attach supporting proof.'}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" form="evidence-form" loading={saving}>{editing ? 'Save changes' : 'Submit evidence'}</Button>
          </>
        }
      >
        <form id="evidence-form" onSubmit={submit} className="space-y-4" noValidate>
          {formError && <ErrorBanner message={formError} />}
          <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
            <Field label="Title" required>
              <Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Campus lost-and-found web app" maxLength={200} />
            </Field>
            <Field label="Category" required>
              <Select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                {EVIDENCE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Description" required hint="Explain the problem, your specific actions, tools used and the outcome. Specific details make AI extraction and admin review more reliable.">
            <Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="What did you build or do? What was your role? What was the result?" rows={6} maxLength={5000} />
          </Field>
          <Field label="Skills demonstrated" hint="Only add skills that this evidence genuinely demonstrates. The AI engine may also extract skills mentioned in your description.">
            <SkillInput value={form.skills} onChange={(next) => setForm({ ...form, skills: next })} suggestions={SUGGESTED_SKILLS} placeholder="Type a skill and press Enter..." />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date" hint="When did this work happen?">
              <Input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
            </Field>
            <Field label="External URL" hint="Optional link to a repository, demo, certificate or portfolio page.">
              <Input type="url" value={form.external_url} onChange={(event) => setForm({ ...form, external_url: event.target.value })} placeholder="https://..." />
            </Field>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500">Documents can be uploaded after saving the evidence record. Allowed: PDF, PNG, JPG, WEBP, TXT, MD up to 5 MB.</p>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pending)}
        onClose={() => !actionLoading && setPending(null)}
        onConfirm={confirmPending}
        loading={actionLoading}
        title={pending?.type === 'evidence' ? 'Delete this evidence?' : 'Delete this document?'}
        message={
          pending?.type === 'evidence'
            ? `'${pending.evidence.title}' and all attached documents will be permanently deleted. Your AI skills and Proof-of-Work score will be recalculated.`
            : `'${pending?.document.filename}' will be permanently deleted from '${pending?.evidence.title}'.`
        }
        confirmLabel={pending?.type === 'evidence' ? 'Delete evidence' : 'Delete document'}
      />
    </motion.div>
  );
}
