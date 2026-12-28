import { motion } from 'framer-motion';
import { Pencil, Plus, StickyNote, Trash2 } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card, CardSkeleton, ConfirmDialog, EmptyState, ErrorBanner, Field, Modal, PageHeader, Select, Textarea } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import type { BlindCandidate, Job, Note } from '../../types';
import { formatDate } from '../../utils/format';

export default function RecruiterNotesPage() {
  const { toast } = useToast();
  const [notes, setNotes] = useState<Note[]>([]);
  const [candidates, setCandidates] = useState<BlindCandidate[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [candidateId, setCandidateId] = useState('');
  const [jobId, setJobId] = useState('');
  const [content, setContent] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [filterCandidate, setFilterCandidate] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [noteData, poolData, jobData] = await Promise.all([
        api.get<Note[]>('/api/recruiter/notes'),
        api.get<{ total: number; candidates: BlindCandidate[] }>('/api/recruiter/candidates?sort=score'),
        api.get<Job[]>('/api/jobs'),
      ]);
      setNotes(noteData);
      setCandidates(poolData.candidates);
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

  const openNew = () => {
    setEditing(null);
    setCandidateId(candidates[0] ? String(candidates[0].id) : '');
    setJobId('');
    setContent('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (note: Note) => {
    setEditing(note);
    setCandidateId(String(note.candidate_id));
    setJobId(note.job_id ? String(note.job_id) : '');
    setContent(note.content);
    setFormError('');
    setModalOpen(true);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    if (content.trim().length < 1) return setFormError('Write a note before saving.');
    if (!editing && !candidateId) return setFormError('Select a candidate for this note.');
    setSaving(true);
    try {
      if (editing) {
        await api.put<Note>(`/api/recruiter/notes/${editing.id}`, { content: content.trim() });
        toast('Note updated.', 'success', 'Note saved');
      } else {
        await api.post<Note>('/api/recruiter/notes', {
          candidate_id: Number(candidateId),
          job_id: jobId ? Number(jobId) : null,
          content: content.trim(),
        });
        toast('Private note added. Only your recruiter account can see it.', 'success', 'Note saved');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      const message = formatApiError(err);
      setFormError(message);
      toast(message, 'error', 'Could not save note');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/api/recruiter/notes/${pendingDelete.id}`);
      toast('Note deleted.', 'info');
      setPendingDelete(null);
      await load();
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not delete note');
    } finally {
      setDeleting(false);
    }
  };

  const visibleNotes = filterCandidate ? notes.filter((note) => note.anonymous_id === filterCandidate) : notes;
  const candidateOptions = Array.from(new Map(notes.map((note) => [note.anonymous_id, note.anonymous_id])).entries()).map(([id]) => id);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader
        eyebrow="Recruiter workspace"
        title="Notes"
        description="Private recruiter notes about candidates. Notes use anonymous IDs and are never shown to candidates or other recruiters."
        actions={<Button icon={<Plus size={16} />} onClick={openNew} disabled={candidates.length === 0}>Add note</Button>}
      />

      {candidateOptions.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Filter by candidate</span>
          <Select value={filterCandidate} onChange={(event) => setFilterCandidate(event.target.value)} className="w-auto min-w-[190px] !py-2 text-xs">
            <option value="">All candidates</option>
            {candidateOptions.map((anonymousId) => <option key={anonymousId} value={anonymousId}>{anonymousId}</option>)}
          </Select>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 4 }).map((_, index) => <CardSkeleton key={index} lines={3} />)}</div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : notes.length === 0 ? (
        <EmptyState
          icon={StickyNote}
          title="No notes yet"
          description={candidates.length === 0 ? 'Notes can be added once candidates are in the pool.' : 'Write private observations about evidence, interviews and follow-ups. Only you can see them.'}
          action={candidates.length > 0 ? <Button icon={<Plus size={16} />} onClick={openNew}>Write your first note</Button> : undefined}
        />
      ) : visibleNotes.length === 0 ? (
        <EmptyState icon={StickyNote} title="No notes for this candidate" description="Choose All candidates or add a new note." compact />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {visibleNotes.map((note) => (
            <Card key={note.id} className="flex h-full flex-col p-5" hover>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="violet"><span className="font-mono">{note.anonymous_id}</span></Badge>
                  {note.job_title && <Badge tone="slate">{note.job_title}</Badge>}
                </div>
                <span className="text-[11px] text-slate-500">Updated {formatDate(note.updated_at, true)}</span>
              </div>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-300">{note.content}</p>
              <div className="mt-auto flex justify-end gap-1.5 border-t border-white/[0.06] pt-4">
                <Button variant="secondary" size="sm" icon={<Pencil size={13} />} onClick={() => openEdit(note)}>Edit</Button>
                <Button variant="ghost" size="sm" icon={<Trash2 size={13} />} className="!text-rose-300 hover:!bg-rose-500/10" onClick={() => setPendingDelete(note)}>Delete</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? 'Edit note' : 'Add a private note'}
        description={editing ? `Note for ${editing.anonymous_id}. Candidate and job links cannot be changed after creation.` : 'Notes are tied to the anonymous candidate ID. Keep them factual and job-related.'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" form="note-form" loading={saving}>{editing ? 'Save note' : 'Add note'}</Button>
          </>
        }
      >
        <form id="note-form" onSubmit={submit} className="space-y-4" noValidate>
          {formError && <ErrorBanner message={formError} />}
          {!editing && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Candidate" required>
                <Select value={candidateId} onChange={(event) => setCandidateId(event.target.value)}>
                  <option value="">Select candidate</option>
                  {candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.anonymous_id} · {candidate.display_name}</option>)}
                </Select>
              </Field>
              <Field label="Related job" hint="Optional.">
                <Select value={jobId} onChange={(event) => setJobId(event.target.value)}>
                  <option value="">No specific job</option>
                  {jobs.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}
                </Select>
              </Field>
            </div>
          )}
          <Field label="Note" required>
            <Textarea value={content} onChange={(event) => setContent(event.target.value)} placeholder="e.g. Strong evidence on FastAPI and Docker. Ask about database scaling in the interview." rows={6} maxLength={3000} />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => !deleting && setPendingDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete this note?"
        message={pendingDelete ? `This private note about ${pendingDelete.anonymous_id} will be permanently deleted.` : ''}
        confirmLabel="Delete note"
      />
    </motion.div>
  );
}
