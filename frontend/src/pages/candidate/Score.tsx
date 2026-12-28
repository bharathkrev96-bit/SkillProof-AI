import { motion } from 'framer-motion';
import { AlertTriangle, ArrowUpRight, RefreshCw, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge, Button, Card, CardSkeleton, ErrorBanner, InfoNote, PageHeader, ProgressBar, ScoreRing, SectionTitle, StatusBadge } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import type { Score, ScoreHistory } from '../../types';
import { formatDate } from '../../utils/format';

const ORDER: Array<{ key: 'evidence_coverage' | 'skill_relevance' | 'verification_quality' | 'project_depth'; tone: 'violet' | 'emerald' | 'sky' }> = [
  { key: 'evidence_coverage', tone: 'violet' },
  { key: 'skill_relevance', tone: 'violet' },
  { key: 'verification_quality', tone: 'emerald' },
  { key: 'project_depth', tone: 'sky' },
];

export default function CandidateScorePage() {
  const { toast } = useToast();
  const [score, setScore] = useState<Score | null>(null);
  const [history, setHistory] = useState<ScoreHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [recalculating, setRecalculating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [scoreData, historyData] = await Promise.all([api.get<Score>('/api/scoring/me'), api.get<ScoreHistory[]>('/api/scoring/history')]);
      setScore(scoreData);
      setHistory(historyData);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const recalculate = async () => {
    setRecalculating(true);
    try {
      const updated = await api.post<Score>('/api/scoring/recalculate');
      setScore(updated);
      setHistory(await api.get<ScoreHistory[]>('/api/scoring/history'));
      toast(`Score recalculated: ${updated.overall.toFixed(1)} / 100. A new history entry was recorded.`, 'success', 'Proof-of-Work updated');
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not recalculate score');
    } finally {
      setRecalculating(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Candidate workspace" title="Proof-of-Work Score" description="Loading explainable score..." />
        <div className="grid gap-5 lg:grid-cols-[340px_1fr]"><CardSkeleton lines={6} /><CardSkeleton lines={6} /></div>
        <CardSkeleton lines={5} />
      </div>
    );
  }
  if (error || !score) {
    return (
      <div>
        <PageHeader eyebrow="Candidate workspace" title="Proof-of-Work Score" />
        <ErrorBanner message={error || 'Score could not be loaded.'} onRetry={load} />
      </div>
    );
  }

  const chartData = [...history].reverse().slice(-20).map((item, index) => ({ name: `#${index + 1}`, overall: Number(item.overall), date: formatDate(item.computed_at) }));

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <PageHeader
        eyebrow="Candidate workspace"
        title="Proof-of-Work Score"
        description="An explainable 0–100 summary of your submitted evidence, with fixed component weights that sum to 100."
        actions={<Button variant="secondary" loading={recalculating} icon={<RefreshCw size={15} />} onClick={recalculate}>Recalculate score</Button>}
      />

      <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
        <Card className="flex flex-col items-center justify-center p-6 text-center">
          <ScoreRing score={score.overall} size={200} stroke={14} sublabel="out of 100" />
          <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {score.overall >= 75 ? <Badge tone="emerald">Strong evidence base</Badge> : score.overall >= 45 ? <Badge tone="violet">Building momentum</Badge> : score.overall > 0 ? <Badge tone="amber">Early stage</Badge> : <Badge tone="slate">No evidence yet</Badge>}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">Last calculated {formatDate(score.computed_at, true)}</p>
          <p className="mt-4 text-xs leading-relaxed text-slate-400">Weights: Coverage {Number(score.weights.evidence_coverage)} · Relevance {Number(score.weights.skill_relevance)} · Verification {Number(score.weights.verification_quality)} · Depth {Number(score.weights.project_depth)}</p>
          <Link to="/candidate/evidence" className="btn-primary mt-5 w-full">Strengthen your evidence <ArrowUpRight size={15} /></Link>
        </Card>

        <Card className="p-5 sm:p-6">
          <SectionTitle title="Component scores" description="Each component is calculated from real records and capped at its configured weight." />
          <div className="grid gap-4 sm:grid-cols-2">
            {ORDER.map((item) => {
              const component = score.breakdown[item.key];
              const max = score.weights[item.key];
              if (!component) return null;
              return (
                <div key={item.key} className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-white">{component.label}</p>
                    <p className="shrink-0 text-lg font-extrabold text-white">{Number(component.score).toFixed(1)}<span className="text-xs font-medium text-slate-500"> / {Number(max)}</span></p>
                  </div>
                  <ProgressBar value={component.score} max={Math.max(1, max)} tone={item.tone} className="mt-3" />
                  <p className="mt-3 text-xs leading-relaxed text-slate-400">{component.explanation}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-5"><InfoNote tone="amber"><strong>Important:</strong> {score.disclaimer}</InfoNote></div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="p-5 sm:p-6">
          <SectionTitle title="Why this score" description="Plain-language reasons derived from your evidence data." />
          <ul className="space-y-3">
            {score.reasons.map((reason, index) => (
              <li key={index} className="flex items-start gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3.5 py-3 text-sm leading-relaxed text-slate-300">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-brand-500/15 text-brand-300">{index === score.reasons.length - 1 ? <ShieldCheck size={13} /> : <Sparkles size={13} />}</span>
                {reason}
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-5 sm:p-6">
          <SectionTitle title="Score breakdown details" description="The signals behind each component." />
          <div className="space-y-4">
            {ORDER.map((item) => {
              const component = score.breakdown[item.key];
              if (!component) return null;
              const signals = Array.isArray(component.details?.signals) ? (component.details.signals as string[]) : [];
              return (
                <div key={item.key} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-white">{component.label}</p>
                    <Badge tone={item.tone === 'emerald' ? 'emerald' : item.tone === 'sky' ? 'sky' : 'violet'}>{Math.round(Number(component.ratio) * 100)}% of weight</Badge>
                  </div>
                  {signals.length > 0 ? (
                    <ul className="mt-2.5 space-y-1.5">
                      {signals.slice(0, 6).map((signal) => <li key={signal} className="flex items-start gap-2 text-xs leading-relaxed text-slate-400"><span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-500" /> {signal}</li>)}
                      {signals.length > 6 && <li className="text-xs text-slate-500">+{signals.length - 6} more signal(s)</li>}
                    </ul>
                  ) : <p className="mt-2 text-xs leading-relaxed text-slate-500">{component.explanation}</p>}
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <SectionTitle title="Score history" description="A new history point is recorded after each evidence change, verification decision or manual recalculation." />
        {chartData.length < 2 ? (
          <div className="flex h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 text-center">
            <TrendingUp size={24} className="text-slate-600" />
            <p className="mt-2 text-sm text-slate-400">Not enough history to draw a trend yet.</p>
            <p className="mt-1 text-xs text-slate-500">Add evidence or recalculate your score to create more history points.</p>
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
                <defs><linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#A78BFA" stopOpacity={0.45} /><stop offset="100%" stopColor="#8B5CF6" stopOpacity={0.02} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: '#0D1428', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, color: '#E2E8F0', fontSize: 12 }} formatter={(value) => [`${Number(value).toFixed(1)} / 100`, 'Overall score']} />
                <Area type="monotone" dataKey="overall" stroke="#A78BFA" strokeWidth={2.5} fill="url(#scoreGradient)" dot={{ r: 3, fill: '#A78BFA', strokeWidth: 0 }} activeDot={{ r: 5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {history.slice(0, 6).map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3.5 py-2.5 text-xs">
              <span className="text-slate-500">{formatDate(item.computed_at, true)}</span><span className="text-slate-400">{item.evidence_count} evidence</span><span className="font-bold text-white">{Number(item.overall).toFixed(1)}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <SectionTitle title="Evidence contributing to your score" description="Each record below is part of the current calculation." />
        {score.contributing_evidence.length === 0 ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-dashed border-white/10 p-5 text-sm text-slate-400">
            <AlertTriangle size={17} className="mt-0.5 shrink-0 text-amber-300" />
            <span>No evidence contributes yet, so your score is 0. Add evidence or analyse a GitHub repository to start building it.</span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {score.contributing_evidence.map((item, index) => (
              <div key={`${item.id ?? 'repo'}-${item.repo_id ?? index}`} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{item.category} · {item.contribution}</p>
                  {item.linked_skills.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{item.linked_skills.slice(0, 10).map((skill) => <span key={skill} className="chip !text-[10px]">{skill}</span>)}</div>}
                </div>
                {item.id ? <StatusBadge status={item.verification_status} /> : <Badge tone="sky">AI-Inferred · GitHub</Badge>}
              </div>
            ))}
          </div>
        )}
      </Card>
    </motion.div>
  );
}
