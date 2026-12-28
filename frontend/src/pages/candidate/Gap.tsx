import { motion } from 'framer-motion';
import { AlertCircle, BookOpen, BriefcaseBusiness, CheckCircle2, CircleDashed, Lightbulb, MapPin, Target } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Card, CardSkeleton, EmptyState, ErrorBanner, PageHeader, ProgressBar, ReadinessBadge, ScoreRing, SectionTitle, cn } from '../../components/ui';
import { api, formatApiError } from '../../services/api';
import type { GapResult, GapSkill, MatchingJobSummary } from '../../types';

function SkillList({ items, tone }: { items: GapSkill[]; tone: 'emerald' | 'amber' | 'rose' }) {
  const styles = {
    emerald: 'border-emerald-500/25 bg-emerald-500/[0.07] text-emerald-200',
    amber: 'border-amber-500/25 bg-amber-500/[0.07] text-amber-200',
    rose: 'border-rose-500/25 bg-rose-500/[0.07] text-rose-200',
  };
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span key={item.name} className={cn('inline-flex flex-col rounded-xl border px-3 py-2', styles[tone])}>
          <span className="text-xs font-semibold">{item.name}</span>
          {item.reason && <span className="mt-0.5 text-[10px] leading-relaxed opacity-80">{item.reason}</span>}
        </span>
      ))}
    </div>
  );
}

export default function CandidateGapPage() {
  const [jobs, setJobs] = useState<MatchingJobSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [gap, setGap] = useState<GapResult | null>(null);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loadingGap, setLoadingGap] = useState(false);
  const [error, setError] = useState('');
  const [gapError, setGapError] = useState('');

  const loadJobs = useCallback(async () => {
    setLoadingJobs(true);
    setError('');
    try {
      const rows = await api.get<MatchingJobSummary[]>('/api/matching/jobs');
      setJobs(rows);
      setSelectedId((current) => current ?? (rows[0]?.job.id ?? null));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (selectedId === null) {
      setGap(null);
      return;
    }
    let active = true;
    setLoadingGap(true);
    setGapError('');
    api
      .get<GapResult>(`/api/matching/jobs/${selectedId}`)
      .then((data) => {
        if (active) setGap(data);
      })
      .catch((err) => {
        if (active) setGapError(formatApiError(err));
      })
      .finally(() => {
        if (active) setLoadingGap(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  if (loadingJobs) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Candidate workspace" title="Skill Gap Analysis" description="Loading real job requirements..." />
        <div className="grid gap-5 lg:grid-cols-[320px_1fr]"><CardSkeleton lines={5} /><CardSkeleton lines={7} /></div>
      </div>
    );
  }
  if (error) {
    return (
      <div>
        <PageHeader eyebrow="Candidate workspace" title="Skill Gap Analysis" />
        <ErrorBanner message={error} onRetry={loadJobs} />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader
        eyebrow="Candidate workspace"
        title="Skill Gap Analysis"
        description="Compare your evidence-linked skills with the requirements of real jobs posted by recruiters. Matched, partial and missing skills come from your actual data."
      />

      {jobs.length === 0 ? (
        <EmptyState icon={Target} title="No jobs are open yet" description="A recruiter needs to post a job before gap analysis can compare your evidence with real requirements. Ask a demo recruiter account to create one." />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
          <div className="space-y-3">
            <p className="px-1 text-xs font-bold uppercase tracking-wider text-slate-500">Target jobs ({jobs.length})</p>
            {jobs.map((item) => {
              const active = selectedId === item.job.id;
              return (
                <button
                  key={item.job.id}
                  type="button"
                  onClick={() => setSelectedId(item.job.id)}
                  className={cn(
                    'w-full rounded-2xl border p-4 text-left transition',
                    active ? 'border-brand-500/45 bg-brand-500/[0.09] shadow-glow' : 'border-white/[0.07] bg-ink-850/70 hover:border-white/20',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{item.job.title}</p>
                      <p className="mt-0.5 truncate text-xs text-slate-400">{item.job.company || 'Company not stated'}</p>
                    </div>
                    <span className="shrink-0 text-lg font-extrabold text-brand-200">{item.readiness_score}%</span>
                  </div>
                  <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500"><MapPin size={11} /> {item.job.location || 'Location flexible'} · {item.job.job_type}</p>
                  <div className="mt-3"><ReadinessBadge indicator={item.readiness_indicator} /></div>
                  <ProgressBar value={item.readiness_score} className="mt-3" tone={item.readiness_indicator === 'READY' ? 'emerald' : item.readiness_indicator === 'DEVELOPING' ? 'amber' : 'rose'} />
                </button>
              );
            })}
          </div>

          <div className="min-w-0">
            {gapError ? (
              <ErrorBanner message={gapError} onRetry={() => setSelectedId((current) => current)} />
            ) : loadingGap || !gap ? (
              <div className="space-y-4"><CardSkeleton lines={5} /><CardSkeleton lines={5} /></div>
            ) : (
              <div className="space-y-5">
                <Card className="p-5 sm:p-6">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <ScoreRing score={gap.readiness_score} size={150} stroke={11} label="Readiness" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="violet"><BriefcaseBusiness size={12} /> Target role</Badge>
                        <ReadinessBadge indicator={gap.readiness_indicator} />
                      </div>
                      <h2 className="mt-2 text-xl font-extrabold tracking-tight text-white">{gap.job.title}</h2>
                      <p className="mt-1 text-sm text-slate-400">{gap.job.company || 'Company not stated'} · {gap.job.location || 'Location flexible'} · {gap.job.job_type}</p>
                      <p className="mt-2 text-sm leading-relaxed text-slate-300">{gap.readiness_label}.</p>
                      <p className="mt-1.5 text-xs text-slate-500">Experience asked: {gap.job.experience_min}–{gap.job.experience_max} years · {gap.required_count} required skill(s). Readiness is guidance, not a hiring decision.</p>
                    </div>
                  </div>
                  <div className="mt-5 grid grid-cols-3 gap-3">
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-3"><p className="text-2xl font-extrabold text-emerald-300">{gap.matched_count}</p><p className="mt-0.5 text-[11px] text-slate-400">Matched skills</p></div>
                    <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-3.5 py-3"><p className="text-2xl font-extrabold text-amber-300">{gap.partial_count}</p><p className="mt-0.5 text-[11px] text-slate-400">Partially demonstrated</p></div>
                    <div className="rounded-xl border border-rose-500/20 bg-rose-500/[0.06] px-3.5 py-3"><p className="text-2xl font-extrabold text-rose-300">{gap.missing_count}</p><p className="mt-0.5 text-[11px] text-slate-400">Missing skills</p></div>
                  </div>
                </Card>

                <div className="grid gap-4 xl:grid-cols-3">
                  <Card className="p-5">
                    <p className="flex items-center gap-2 text-sm font-bold text-emerald-300"><CheckCircle2 size={16} /> Matched skills</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">Backed by evidence, analysis or verification.</p>
                    <div className="mt-3.5">{gap.matched_skills.length ? <SkillList items={gap.matched_skills} tone="emerald" /> : <p className="text-sm text-slate-500">None yet for this role.</p>}</div>
                  </Card>
                  <Card className="p-5">
                    <p className="flex items-center gap-2 text-sm font-bold text-amber-300"><AlertCircle size={16} /> Partially demonstrated</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">Listed on your profile only, with no linked evidence yet.</p>
                    <div className="mt-3.5">{gap.partial_skills.length ? <SkillList items={gap.partial_skills} tone="amber" /> : <p className="text-sm text-slate-500">No partially demonstrated skills.</p>}</div>
                  </Card>
                  <Card className="p-5">
                    <p className="flex items-center gap-2 text-sm font-bold text-rose-300"><CircleDashed size={16} /> Missing skills</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">Not found on your profile, evidence, repositories or resume.</p>
                    <div className="mt-3.5">{gap.missing_skills.length ? <SkillList items={gap.missing_skills} tone="rose" /> : <p className="text-sm text-slate-500">No missing skills. Great alignment!</p>}</div>
                  </Card>
                </div>

                <Card className="p-5 sm:p-6">
                  <SectionTitle title="Recommended projects" description="Build something real to close each gap, then add it as evidence." />
                  {gap.recommended_projects.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-white/10 p-5 text-sm text-slate-400">All required skills are matched by evidence. Add newer, deeper work to keep your proof current.</p>
                  ) : (
                    <div className="space-y-3">
                      {gap.recommended_projects.map((project) => (
                        <div key={project.skill} className="flex items-start gap-3.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                          <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-300"><Lightbulb size={17} /></span>
                          <div>
                            <p className="text-sm font-semibold text-white">Project for {project.skill} <span className="ml-1.5 text-[10px] font-medium uppercase tracking-wider text-slate-500">{project.category}</span></p>
                            <p className="mt-1 text-sm leading-relaxed text-slate-400">{project.idea}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                {gap.learning_areas.length > 0 && (
                  <Card className="p-5 sm:p-6">
                    <SectionTitle title="Suggested learning areas" description="Grouped by skill category for focused practice." />
                    <div className="grid gap-3 md:grid-cols-2">
                      {gap.learning_areas.map((area) => (
                        <div key={area.category} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                          <p className="flex items-center gap-2 text-sm font-semibold text-white"><BookOpen size={15} className="text-sky-300" /> {area.category}</p>
                          <div className="mt-2 flex flex-wrap gap-1.5">{area.skills.map((skill) => <span key={skill} className="chip !text-[10px]">{skill}</span>)}</div>
                          <p className="mt-2.5 text-xs leading-relaxed text-slate-400">{area.guidance}</p>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
