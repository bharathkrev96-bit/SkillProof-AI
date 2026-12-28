import { motion } from 'framer-motion';
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  BrainCircuit,
  CheckCircle2,
  FilePlus2,
  FolderKanban,
  Gauge,
  Github,
  Lightbulb,
  ListTodo,
  ShieldCheck,
  Sparkles,
  Target,
  UserRound,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, CardSkeleton, ErrorBanner, PageHeader, ProgressBar, ScoreRing, SectionTitle, StatCard, cn } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { api, formatApiError } from '../../services/api';
import type { CandidateOverview, Score } from '../../types';
import { formatDate, timeAgo } from '../../utils/format';

const COMPONENT_META = [
  { key: 'evidence_coverage', label: 'Evidence Coverage', tone: 'violet' as const },
  { key: 'skill_relevance', label: 'Skill Relevance', tone: 'violet' as const },
  { key: 'verification_quality', label: 'Verification Quality', tone: 'emerald' as const },
  { key: 'project_depth', label: 'Project Depth', tone: 'sky' as const },
];

const ACTIVITY_ICON: Record<string, typeof FolderKanban> = {
  evidence: FolderKanban,
  success: CheckCircle2,
  warning: ListTodo,
  info: Bell,
  reveal: ShieldCheck,
};

export default function CandidateOverviewPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<CandidateOverview | null>(null);
  const [score, setScore] = useState<Score | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [overviewData, scoreData] = await Promise.all([
        api.get<CandidateOverview>('/api/candidates/me/overview'),
        api.get<Score>('/api/scoring/me'),
      ]);
      setOverview(overviewData);
      setScore(scoreData);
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
      <div className="space-y-6">
        <PageHeader eyebrow="Candidate workspace" title="Overview" description="Loading your evidence dashboard..." />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <CardSkeleton key={index} lines={2} />
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2"><CardSkeleton lines={6} /></div>
          <CardSkeleton lines={6} />
        </div>
      </div>
    );
  }

  if (error || !overview || !score) {
    return (
      <div>
        <PageHeader eyebrow="Candidate workspace" title="Overview" />
        <ErrorBanner message={error || 'Could not load your overview.'} onRetry={load} />
      </div>
    );
  }

  const firstName = (user?.full_name || 'there').split(' ')[0];

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <PageHeader
        eyebrow="Candidate workspace"
        title={`Welcome back, ${firstName}`}
        description="Your dashboard is built from real evidence records. Add proof, get it reviewed and see your Proof-of-Work score respond."
        actions={
          <>
            <Link to="/candidate/evidence" className="btn-primary">
              <FilePlus2 size={16} /> Add evidence
            </Link>
            <Link to="/candidate/github" className="btn-secondary">
              <Github size={16} /> Analyse GitHub
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Evidence submitted" value={overview.evidence_total} icon={FolderKanban} hint={`${overview.self_reported_evidence} self-reported · ${overview.ai_inferred_evidence} AI-inferred`} tone="violet" />
        <StatCard label="Admin-verified evidence" value={overview.verified_evidence} icon={ShieldCheck} hint="Reviewed and approved by an administrator" tone="emerald" />
        <StatCard label="Extracted skills" value={overview.extracted_skills} icon={BrainCircuit} hint={`${overview.verified_skills} supported by verified evidence`} tone="sky" />
        <StatCard label="Proof-of-Work score" value={overview.proof_score.toFixed(1)} icon={Gauge} hint="Out of 100 · evidence summary, not a hiring verdict" tone="amber" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <SectionTitle
            title="Proof-of-Work at a glance"
            description="Every component is calculated from your submitted evidence, with no pedigree inputs."
            action={
              <Link to="/candidate/score" className="btn-ghost !px-2 text-xs text-brand-300">
                Full breakdown <ArrowRight size={14} />
              </Link>
            }
          />
          <div className="flex flex-col items-center gap-7 sm:flex-row sm:items-center">
            <div className="shrink-0">
              <ScoreRing score={overview.proof_score} size={164} />
            </div>
            <div className="w-full flex-1 space-y-4">
              {COMPONENT_META.map((component) => {
                const value = Number(score[component.key as keyof Score] ?? 0);
                const max = Number(score.weights[component.key] ?? 0);
                return (
                  <div key={component.key}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                      <span className="text-slate-300">{component.label}</span>
                      <span className="font-semibold text-white">
                        {value.toFixed(1)} <span className="text-xs font-normal text-slate-500">/ {Number(max)}</span>
                      </span>
                    </div>
                    <ProgressBar value={value} max={Math.max(1, max)} tone={component.tone} />
                  </div>
                );
              })}
            </div>
          </div>
          <p className="mt-5 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-3 text-[11px] leading-relaxed text-slate-500">
            {overview.disclaimer}
          </p>
        </Card>

        <div className="space-y-5">
          <Card className="p-6">
            <SectionTitle
              title="Profile completion"
              action={
                <Link to="/candidate/profile" className="btn-ghost !px-2 text-xs text-brand-300">
                  Edit profile <ArrowRight size={14} />
                </Link>
              }
            />
            <div className="flex items-end justify-between">
              <p className="text-4xl font-extrabold tracking-tight text-white">{overview.profile_completion}%</p>
              <span className={cn('text-xs font-medium', overview.profile_completion === 100 ? 'text-emerald-300' : 'text-slate-400')}>
                {overview.profile_completion === 100 ? 'Complete' : 'In progress'}
              </span>
            </div>
            <ProgressBar value={overview.profile_completion} tone={overview.profile_completion >= 80 ? 'emerald' : 'violet'} className="mt-3" />
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              <Link to="/candidate/passport" className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5 text-slate-300 transition hover:border-brand-500/30 hover:text-white">
                <BadgeCheck size={14} className="text-brand-300" /> Passport {overview.passport_generated ? 'ready' : 'not generated'}
              </Link>
              <Link to="/candidate/github" className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5 text-slate-300 transition hover:border-brand-500/30 hover:text-white">
                <Github size={14} className="text-brand-300" /> {overview.github_repositories} repo{overview.github_repositories === 1 ? '' : 's'}
              </Link>
            </div>
          </Card>

          <Card className="p-6">
            <SectionTitle title="Next recommended actions" description="Grounded in gaps in your current evidence." />
            {overview.next_actions.length === 0 ? (
              <p className="text-sm text-slate-400">You are in good shape. Keep adding new evidence as you complete work.</p>
            ) : (
              <ul className="space-y-3">
                {overview.next_actions.map((action, index) => (
                  <li key={index} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-300">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-brand-500/15 text-brand-300">
                      {index === 0 ? <Sparkles size={12} /> : <Lightbulb size={12} />}
                    </span>
                    {action}
                  </li>
                ))}
              </ul>
            )}
            <Link to="/candidate/gap" className="btn-secondary mt-5 w-full">
              <Target size={15} /> Check a job skill gap
            </Link>
          </Card>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <SectionTitle title="Recent activity" description="Your latest notifications and evidence updates." />
          {overview.recent_activity.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">No activity yet. Add your first evidence record to get started.</p>
          ) : (
            <div className="space-y-2.5">
              {overview.recent_activity.map((item, index) => {
                const Icon = ACTIVITY_ICON[item.type] || Bell;
                return (
                  <Link
                    key={`${item.time}-${index}`}
                    to={item.link || '/candidate'}
                    className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 transition hover:border-brand-500/25 hover:bg-white/[0.04]"
                  >
                    <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-brand-300">
                      <Icon size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-white">{item.title}</p>
                        <span className="text-[11px] text-slate-500">{timeAgo(item.time)}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-400">{item.detail}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-6">
          <SectionTitle title="Build your proof" description="Shortcuts to the most useful next steps." />
          <div className="space-y-2.5">
            {[
              { to: '/candidate/profile', icon: UserRound, title: 'Complete your profile', text: 'Education, objective, skills and links.' },
              { to: '/candidate/evidence', icon: FolderKanban, title: 'Add evidence + documents', text: 'Projects, internships, certifications and more.' },
              { to: '/candidate/ai', icon: BrainCircuit, title: 'Review AI skill analysis', text: 'See sources, linked evidence and recommendations.' },
              { to: '/candidate/passport', icon: BadgeCheck, title: 'Generate your Skill Passport', text: 'Preview, download as PDF and control sharing.' },
            ].map((action) => {
              const Icon = action.icon;
              return (
                <Link key={action.to} to={action.to} className="group flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 transition hover:border-brand-500/30 hover:bg-brand-500/[0.05]">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-300">
                    <Icon size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-white">{action.title}</span>
                    <span className="block text-[11px] leading-relaxed text-slate-500">{action.text}</span>
                  </span>
                  <ArrowRight size={15} className="shrink-0 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-brand-300" />
                </Link>
              );
            })}
          </div>
          <p className="mt-4 text-center text-[11px] text-slate-500">Member since {formatDate(user?.created_at)}</p>
        </Card>
      </div>
    </motion.div>
  );
}
