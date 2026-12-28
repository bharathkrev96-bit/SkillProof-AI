import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Github,
  ListPlus,
  LockKeyhole,
  ShieldCheck,
  Star,
  XCircle,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge, Button, Card, CardSkeleton, ErrorBanner, Field, InfoNote, PageHeader, ProgressBar, ScoreRing, SectionTitle, Select, SourceBadge, StatusBadge, Textarea } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import type { BlindCandidate, Job } from '../../types';
import { formatDate } from '../../utils/format';

const COMPONENTS: Array<{ key: 'evidence_coverage' | 'skill_relevance' | 'verification_quality' | 'project_depth'; label: string }> = [
  { key: 'evidence_coverage', label: 'Evidence Coverage' },
  { key: 'skill_relevance', label: 'Skill Relevance' },
  { key: 'verification_quality', label: 'Verification Quality' },
  { key: 'project_depth', label: 'Project Depth' },
];

export default function RecruiterCandidateDetailPage() {
  const { candidateId } = useParams();
  const { toast } = useToast();
  const [candidate, setCandidate] = useState<BlindCandidate | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [shortlistJobId, setShortlistJobId] = useState('');
  const [shortlisting, setShortlisting] = useState(false);

  const [revealJobId, setRevealJobId] = useState('');
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [requesting, setRequesting] = useState(false);

  const load = useCallback(async () => {
    if (!candidateId) return;
    setLoading(true);
    setError('');
    try {
      const [candidateData, jobData] = await Promise.all([
        api.get<BlindCandidate>(`/api/recruiter/candidates/${candidateId}`),
        api.get<Job[]>('/api/jobs'),
      ]);
      setCandidate(candidateData);
      setJobs(jobData);
      setShortlistJobId((current) => current || (jobData[0] ? String(jobData[0].id) : ''));
      setRevealJobId((current) => current || (jobData[0] ? String(jobData[0].id) : ''));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [candidateId]);

  useEffect(() => {
    load();
  }, [load]);

  const addToShortlist = async () => {
    if (!candidate) return;
    setShortlisting(true);
    try {
      await api.post('/api/recruiter/shortlist', {
        candidate_id: candidate.id,
        job_id: shortlistJobId ? Number(shortlistJobId) : null,
        status: 'SHORTLISTED',
      });
      toast('Candidate added to your shortlist. You can update the stage on the Shortlist page.', 'success', 'Shortlisted');
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not shortlist candidate');
    } finally {
      setShortlisting(false);
    }
  };

  const requestReveal = async (event: FormEvent) => {
    event.preventDefault();
    if (!candidate) return;
    setReasonError('');
    if (reason.trim().length < 10) {
      setReasonError('Give a clear reason of at least 10 characters. Administrators review every request.');
      return;
    }
    setRequesting(true);
    try {
      await api.post('/api/recruiter/reveal-requests', {
        candidate_id: candidate.id,
        job_id: revealJobId ? Number(revealJobId) : null,
        reason: reason.trim(),
      });
      setCandidate({ ...candidate, reveal_status: 'PENDING' });
      setReason('');
      toast('Reveal request sent for administrator review. Identity stays hidden until it is approved.', 'success', 'Request submitted');
    } catch (err) {
      const message = formatApiError(err);
      setReasonError(message);
      toast(message, 'error', 'Could not send reveal request');
    } finally {
      setRequesting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Blind review" title="Candidate profile" description="Loading anonymised profile..." />
        <div className="grid gap-5 lg:grid-cols-[1.4fr_0.6fr]"><CardSkeleton lines={7} /><CardSkeleton lines={5} /></div>
      </div>
    );
  }
  if (error || !candidate) {
    return (
      <div>
        <PageHeader eyebrow="Blind review" title="Candidate profile" />
        <ErrorBanner message={error || 'Candidate not found.'} onRetry={load} />
        <Link to="/recruiter/candidates" className="btn-secondary mt-4"><ArrowLeft size={15} /> Back to candidate pool</Link>
      </div>
    );
  }

  const score = candidate.score;
  const identity = candidate.identity;

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      <PageHeader
        eyebrow="Blind review"
        title={candidate.identity_revealed ? candidate.display_name : candidate.anonymous_id}
        description={candidate.headline}
        actions={
          <>
            <Link to="/recruiter/candidates" className="btn-secondary"><ArrowLeft size={15} /> Candidate pool</Link>
            <Link to={`/recruiter/notes?candidate=${candidate.id}`} className="btn-secondary"><FileText size={15} /> Notes</Link>
          </>
        }
      />

      {candidate.identity_revealed ? (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] px-4 py-3.5 text-sm leading-relaxed text-emerald-100">
          <ShieldCheck size={18} className="mt-0.5 shrink-0 text-emerald-300" />
          <p><strong>Identity approved.</strong> An administrator approved your reveal request on {formatDate(candidate.reveal_approved_at, true)}. Your access is limited to this recruiter account and candidate pair.</p>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3.5 text-sm leading-relaxed text-amber-100">
          <EyeOff size={18} className="mt-0.5 shrink-0 text-amber-300" />
          <p>{candidate.blind_note}</p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.45fr_0.85fr]">
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="shrink-0 text-center">
                <ScoreRing score={score.overall} size={150} stroke={11} />
                <p className="mt-1 text-[10px] text-slate-500">Last calculated {formatDate(score.computed_at)}</p>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-brand-200">{candidate.anonymous_id}</span>
                  {candidate.identity_revealed ? <Badge tone="emerald"><CheckCircle2 size={11} /> Identity revealed</Badge> : <Badge tone="amber"><LockKeyhole size={11} /> Blind profile</Badge>}
                  <Badge tone="slate">{candidate.evidence_count} evidence records</Badge>
                </div>
                <h2 className="mt-2 text-xl font-extrabold tracking-tight text-white">{candidate.display_name}</h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-400">{candidate.headline}</p>
                {candidate.identity_revealed && identity && (
                  <div className="mt-3 grid gap-1.5 text-xs text-slate-300 sm:grid-cols-2">
                    <p><span className="text-slate-500">Email:</span> {identity.email}</p>
                    <p><span className="text-slate-500">Phone:</span> {identity.phone || 'Not provided'}</p>
                    <p><span className="text-slate-500">Location:</span> {identity.location || 'Not provided'}</p>
                    <p><span className="text-slate-500">Education:</span> {[identity.degree, identity.department, identity.education, identity.graduation_year].filter(Boolean).join(' · ') || 'Not provided'}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {COMPONENTS.map((item) => {
                const value = Number(score[item.key] ?? 0);
                const max = Number(score.weights[item.key] ?? 0);
                return (
                  <div key={item.key} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                    <div className="mb-1.5 flex justify-between text-xs"><span className="text-slate-300">{item.label}</span><span className="font-semibold text-white">{value.toFixed(1)} / {Number(max)}</span></div>
                    <ProgressBar value={value} max={Math.max(1, max)} tone={item.key === 'verification_quality' ? 'emerald' : item.key === 'project_depth' ? 'sky' : 'violet'} />
                  </div>
                );
              })}
            </div>
            <details className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
              <summary className="cursor-pointer text-xs font-semibold text-brand-300">View score explanation and reasons</summary>
              <ul className="mt-3 space-y-2">
                {score.reasons.map((reason, index) => <li key={index} className="flex items-start gap-2 text-xs leading-relaxed text-slate-400"><span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand-400" />{reason}</li>)}
              </ul>
            </details>
            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">{score.disclaimer}</p>
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionTitle title="Evidence-linked skills" description="Source labels show how each skill is supported. Profile-only claims are labelled Self-Reported." />
            {candidate.skills.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 p-5 text-sm text-slate-500">No skills have been extracted from this candidate yet.</p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {candidate.skills.map((skill) => (
                  <div key={skill.name} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{skill.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{skill.category} · strength {Math.round(skill.confidence)}%</p>
                    </div>
                    <SourceBadge source={skill.source} />
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionTitle title="Evidence portfolio" description="Blind review shows claims, skills and verification labels. External links and document files stay hidden until identity is approved." />
            {candidate.evidence.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 p-5 text-sm text-slate-500">No evidence records submitted.</p>
            ) : (
              <div className="space-y-3">
                {candidate.evidence.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-white">{item.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">{item.category}{item.date ? ` · ${formatDate(item.date)}` : ''} · {item.source === 'github' ? 'From GitHub analysis' : 'Candidate submission'}</p>
                      </div>
                      <StatusBadge status={item.verification_status} />
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{item.description}</p>
                    {item.skills.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{item.skills.map((skill) => <span key={skill} className="chip !text-[10px]">{skill}</span>)}</div>}
                    {item.flagged && <p className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/[0.06] px-3 py-2 text-xs text-amber-200"><AlertTriangle size={13} className="mt-0.5 shrink-0" /> Flagged by an administrator: {item.flagged === true ? 'under review' : ''} This evidence should be treated with caution.</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      {item.has_document && <span className="chip !text-[10px]"><FileText size={10} /> {item.document_count} document{item.document_count === 1 ? '' : 's'} {candidate.identity_revealed ? '' : '(hidden)'}</span>}
                      {item.has_external_link && !candidate.identity_revealed && <span className="chip !text-[10px]"><EyeOff size={10} /> External link hidden</span>}
                    </div>
                    {candidate.identity_revealed && item.external_url && <a href={item.external_url} target="_blank" rel="noreferrer" className="link mt-2 inline-flex items-center gap-1.5 break-all text-xs"><ExternalLink size={12} /> {item.external_url}</a>}
                    {candidate.identity_revealed && item.documents && item.documents.length > 0 && (
                      <div className="mt-2 space-y-1">{item.documents.map((doc) => <p key={doc.id} className="flex items-center gap-2 text-xs text-slate-400"><FileText size={12} /> {doc.filename}</p>)}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {candidate.repositories.length > 0 && (
            <Card className="p-5 sm:p-6">
              <SectionTitle title="GitHub repository analysis" description="AI-Inferred from public repository metadata, languages, README and structure. Never proof of authorship." />
              <div className="space-y-3">
                {candidate.repositories.map((repo) => (
                  <div key={repo.id} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-center gap-2"><Github size={16} className="text-slate-400" /><p className="text-sm font-bold text-white">{repo.repo_name}</p></div>
                      <div className="flex gap-2"><Badge tone="sky">AI-Inferred</Badge><span className="chip"><Star size={11} className="text-amber-300" /> {repo.stars}</span></div>
                    </div>
                    {repo.description && <p className="mt-2 text-sm text-slate-300">{repo.description}</p>}
                    <p className="mt-2 text-xs text-slate-500">Languages: {Object.keys(repo.languages || {}).join(', ') || 'none reported'} · Inferred skills: {repo.inferred_skills.join(', ') || 'none'}</p>
                    {candidate.identity_revealed && repo.html_url && <a href={repo.html_url} target="_blank" rel="noreferrer" className="link mt-2 inline-flex items-center gap-1.5 text-xs"><ExternalLink size={12} /> Open public repository</a>}
                    <p className="mt-2 text-[11px] leading-relaxed text-slate-500">{repo.analysis_note}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <SectionTitle title="Shortlist this candidate" description="Shortlists stay blind. The candidate sees the stage change, not your identity." />
            <Field label="Role" hint={jobs.length === 0 ? 'Create a job first if you want to link the shortlist entry to a role.' : undefined}>
              <Select value={shortlistJobId} onChange={(event) => setShortlistJobId(event.target.value)}>
                <option value="">No specific job</option>
                {jobs.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}
              </Select>
            </Field>
            <Button className="mt-3 w-full" icon={<ListPlus size={16} />} loading={shortlisting} onClick={addToShortlist}>Add to shortlist</Button>
            <Link to="/recruiter/shortlist" className="btn-secondary mt-2 w-full">Open shortlist</Link>
          </Card>

          <Card className="p-5">
            <SectionTitle title="Identity reveal" description="Only an administrator can approve identity disclosure." />
            {candidate.identity_revealed && identity ? (
              <div className="space-y-2.5 text-sm">
                <p className="flex items-center gap-2 font-semibold text-emerald-300"><CheckCircle2 size={16} /> Identity visible for your account</p>
                <p className="text-white">{identity.full_name}</p>
                <p className="text-xs leading-relaxed text-slate-400">{identity.email}<br />{identity.phone || 'No phone provided'}</p>
                <div className="flex flex-wrap gap-3 pt-1 text-xs">
                  {identity.github_url && <a href={identity.github_url} target="_blank" rel="noreferrer" className="link">GitHub</a>}
                  {identity.linkedin_url && <a href={identity.linkedin_url} target="_blank" rel="noreferrer" className="link">LinkedIn</a>}
                  {identity.portfolio_url && <a href={identity.portfolio_url} target="_blank" rel="noreferrer" className="link">Portfolio</a>}
                </div>
              </div>
            ) : candidate.reveal_status === 'PENDING' ? (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-3.5 text-sm leading-relaxed text-amber-100">
                <p className="flex items-center gap-2 font-semibold"><Eye size={16} /> Request pending administrator review</p>
                <p className="mt-1.5 text-xs text-amber-100/80">You will get a notification when the request is approved or rejected. Identity stays hidden until then.</p>
              </div>
            ) : (
              <form onSubmit={requestReveal} className="space-y-3" noValidate>
                {candidate.reveal_status === 'REJECTED' && (
                  <p className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/[0.07] p-3 text-xs leading-relaxed text-rose-200"><XCircle size={14} className="mt-0.5 shrink-0" /> Your previous request was rejected. You may submit a new request with a clearer reason.</p>
                )}
                <Field label="Related job">
                  <Select value={revealJobId} onChange={(event) => setRevealJobId(event.target.value)}>
                    <option value="">No specific job</option>
                    {jobs.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}
                  </Select>
                </Field>
                <Field label="Hiring reason" required error={reasonError} hint="Explain why identity is needed now, for example a final interview or offer step.">
                  <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="The candidate is in the final round and we need identity details for the offer process." rows={4} maxLength={1000} />
                </Field>
                <Button type="submit" className="w-full" loading={requesting} icon={<Eye size={15} />}>Request identity reveal</Button>
              </form>
            )}
          </Card>

          <Card className="p-5">
            <SectionTitle title="Passport and privacy" />
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2"><span className="text-slate-400">Skill Passport generated</span><Badge tone={candidate.passport.available ? 'emerald' : 'slate'}>{candidate.passport.available ? 'Yes' : 'No'}</Badge></div>
              <div className="flex items-center justify-between gap-2"><span className="text-slate-400">Candidate enabled public sharing</span><Badge tone={candidate.passport.public_sharing ? 'emerald' : 'slate'}>{candidate.passport.public_sharing ? 'Yes' : 'No'}</Badge></div>
              {candidate.passport.public_url ? (
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"><p className="mb-1.5 text-slate-500">Public passport link (available after reveal approval)</p><a href={candidate.passport.public_url} target="_blank" rel="noreferrer" className="link break-all">{candidate.passport.public_url}</a></div>
              ) : (
                <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 leading-relaxed text-slate-500">{candidate.passport.note || 'No public passport link is available in this blind view. The link is withheld until identity is approved.'}</p>
              )}
            </div>
          </Card>

          <InfoNote tone="amber">
            AI analysis and Proof-of-Work scores summarise submitted evidence. They are not verified facts about ability and must not be the only basis for a hiring decision.
          </InfoNote>

          {candidate.identity_revealed && candidate.soft_skills.length > 0 && (
            <Card className="p-5">
              <SectionTitle title="Soft skills (self-reported)" />
              <div className="flex flex-wrap gap-1.5">{candidate.soft_skills.map((skill) => <span key={skill} className="chip">{skill}</span>)}</div>
            </Card>
          )}
        </div>
      </div>
    </motion.div>
  );
}
