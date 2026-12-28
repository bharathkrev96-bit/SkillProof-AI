import { motion } from 'framer-motion';
import { ArrowRight, BriefcaseBusiness, Eye, EyeOff, ListChecks, ShieldCheck, Sparkles, UsersRound } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge, Card, CardSkeleton, ErrorBanner, PageHeader, ProgressBar, SectionTitle, StatCard } from '../../components/ui';
import { api, formatApiError } from '../../services/api';
import type { BlindCandidate } from '../../types';
import { formatDate } from '../../utils/format';

interface RecruiterOverview {
  jobs_count: number;
  candidates_count: number;
  shortlisted_count: number;
  in_interview_count: number;
  pending_reveal_requests: number;
  approved_reveal_requests: number;
  average_score: number;
  pipeline: Array<{ status: string; label: string; count: number }>;
  skill_demand: Array<{ skill: string; jobs: number }>;
  top_candidates: BlindCandidate[];
  recent_jobs: Array<{ id: number; title: string; company: string; required_skills: string[]; created_at: string }>;
  blind_hiring_note: string;
}

export default function RecruiterOverviewPage() {
  const [data, setData] = useState<RecruiterOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await api.get<RecruiterOverview>('/api/recruiter/overview'));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Recruiter workspace" title="Overview" description="Loading your blind hiring dashboard..." />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <CardSkeleton key={index} lines={2} />)}</div>
        <CardSkeleton lines={6} />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div>
        <PageHeader eyebrow="Recruiter workspace" title="Overview" />
        <ErrorBanner message={error || 'Could not load overview.'} onRetry={load} />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <PageHeader
        eyebrow="Recruiter workspace"
        title="Hire the evidence first"
        description="Review anonymised graduates by demonstrated skills, linked proof and explainable scores. Identity stays hidden unless an administrator approves a reveal."
        actions={
          <>
            <Link to="/recruiter/jobs" className="btn-primary"><BriefcaseBusiness size={16} /> Manage jobs</Link>
            <Link to="/recruiter/candidates" className="btn-secondary"><UsersRound size={16} /> Browse blind pool</Link>
          </>
        }
      />

      <div className="flex items-start gap-3 rounded-2xl border border-brand-500/20 bg-brand-500/[0.06] px-4 py-3.5 text-sm leading-relaxed text-brand-100">
        <EyeOff size={18} className="mt-0.5 shrink-0 text-brand-300" />
        <p>{data.blind_hiring_note}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active candidates" value={data.candidates_count} icon={UsersRound} hint="Eligible, active candidates in the blind pool" tone="violet" />
        <StatCard label="Open jobs" value={data.jobs_count} icon={BriefcaseBusiness} hint={`${data.shortlisted_count} shortlist entr${data.shortlisted_count === 1 ? 'y' : 'ies'} across all roles`} tone="sky" />
        <StatCard label="In interview or offer" value={data.in_interview_count} icon={ListChecks} hint="Tracked in your shortlist pipeline" tone="emerald" />
        <StatCard label="Average proof score" value={data.average_score.toFixed(1)} icon={Sparkles} hint="Across active candidates · evidence summary only" tone="amber" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="p-5 sm:p-6">
          <SectionTitle title="Shortlist pipeline" description="Current stage of every candidate on your shortlist." />
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.pipeline} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: 'rgba(139,92,246,0.08)' }} contentStyle={{ background: '#0D1428', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, color: '#E2E8F0', fontSize: 12 }} formatter={(value) => [`${value} candidate(s)`, 'At this stage']} />
                <Bar dataKey="count" fill="#8B5CF6" radius={[8, 8, 0, 0]} maxBarSize={46} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {data.shortlisted_count === 0 && <p className="mt-2 text-center text-xs text-slate-500">No shortlisted candidates yet. Add someone from the blind candidate pool.</p>}
        </Card>

        <Card className="p-5 sm:p-6">
          <SectionTitle title="Skill demand from your jobs" description="Most requested skills in your open roles." />
          {data.skill_demand.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 p-5 text-sm text-slate-500">Create a job with required skills to see demand here.</p>
          ) : (
            <div className="space-y-3.5">
              {data.skill_demand.map((item) => (
                <div key={item.skill}>
                  <div className="mb-1.5 flex justify-between text-xs"><span className="text-slate-300">{item.skill}</span><span className="text-slate-500">{item.jobs} job{item.jobs === 1 ? '' : 's'}</span></div>
                  <ProgressBar value={item.jobs} max={Math.max(1, data.jobs_count)} />
                </div>
              ))}
            </div>
          )}
          <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 text-xs text-slate-400">
            <span className="flex items-center gap-2"><Eye size={14} className="text-amber-300" /> {data.pending_reveal_requests} pending reveal request(s)</span>
            <span>{data.approved_reveal_requests} approved</span>
          </div>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <SectionTitle
          title="Top candidates by Proof-of-Work score"
          description="Still blind: names, colleges, contact details and document links are hidden."
          action={<Link to="/recruiter/candidates" className="btn-ghost !px-2 text-xs text-brand-300">Open candidate pool <ArrowRight size={14} /></Link>}
        />
        {data.top_candidates.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">No active candidates yet.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.top_candidates.map((candidate) => (
              <Link key={candidate.id} to={`/recruiter/candidates/${candidate.id}`} className="group rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 transition hover:border-brand-500/35 hover:bg-brand-500/[0.04]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-bold text-brand-200">{candidate.anonymous_id}</p>
                    <p className="mt-1 text-sm font-semibold text-white">{candidate.display_name}</p>
                  </div>
                  <span className="text-2xl font-extrabold text-white">{candidate.score.overall.toFixed(0)}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {candidate.skills.slice(0, 4).map((skill) => <span key={skill.name} className="chip !text-[10px]">{skill.name}</span>)}
                  {candidate.skills.length > 4 && <span className="chip !text-[10px]">+{candidate.skills.length - 4}</span>}
                </div>
                <p className="mt-3 text-[11px] text-slate-500">{candidate.evidence_count} evidence · {candidate.verified_evidence_count} verified</p>
                <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-brand-300">Review blind profile <ArrowRight size={12} className="transition group-hover:translate-x-0.5" /></p>
              </Link>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-5 sm:p-6">
        <SectionTitle
          title="Recent jobs"
          action={<Link to="/recruiter/jobs" className="btn-ghost !px-2 text-xs text-brand-300">Manage jobs <ArrowRight size={14} /></Link>}
        />
        {data.recent_jobs.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-white/10 p-5">
            <p className="text-sm text-slate-400">You have not posted a job yet. Define required skills so candidates can check their gaps.</p>
            <Link to="/recruiter/jobs" className="btn-primary !px-3 !py-2 text-xs">Create your first job</Link>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {data.recent_jobs.map((job) => (
              <div key={job.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div><p className="text-sm font-bold text-white">{job.title}</p><p className="mt-0.5 text-xs text-slate-500">{job.company || 'Company not stated'} · {formatDate(job.created_at)}</p></div>
                  <Badge tone="violet"><ShieldCheck size={11} /> Blind</Badge>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">{job.required_skills.slice(0, 8).map((skill) => <span key={skill} className="chip !text-[10px]">{skill}</span>)}</div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </motion.div>
  );
}
