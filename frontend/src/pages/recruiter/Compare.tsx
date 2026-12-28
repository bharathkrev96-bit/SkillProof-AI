import { motion } from 'framer-motion';
import { Check, Columns3, EyeOff, Minus, ShieldCheck, UsersRound } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, Button, Card, CardSkeleton, EmptyState, ErrorBanner, PageHeader, SectionTitle, SourceBadge, StatusBadge, cn } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import type { BlindCandidate } from '../../types';

interface CompareResult {
  candidates: BlindCandidate[];
  skill_matrix: Array<{
    skill: string;
    candidates: Array<{ candidate_id: number; anonymous_id: string; has_skill: boolean; source: string | null; confidence: number }>;
  }>;
  blind_note: string;
}

const SCORE_ROWS: Array<{ key: 'evidence_coverage' | 'skill_relevance' | 'verification_quality' | 'project_depth'; label: string }> = [
  { key: 'evidence_coverage', label: 'Evidence Coverage' },
  { key: 'skill_relevance', label: 'Skill Relevance' },
  { key: 'verification_quality', label: 'Verification Quality' },
  { key: 'project_depth', label: 'Project Depth' },
];

export default function RecruiterComparePage() {
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const idsParam = searchParams.get('ids') || '';
  const [pool, setPool] = useState<BlindCandidate[]>([]);
  const [poolLoading, setPoolLoading] = useState(true);
  const [poolError, setPoolError] = useState('');
  const [selected, setSelected] = useState<number[]>([]);
  const [result, setResult] = useState<CompareResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setPoolLoading(true);
    api
      .get<{ total: number; candidates: BlindCandidate[] }>('/api/recruiter/candidates?sort=score')
      .then((data) => {
        if (active) setPool(data.candidates);
      })
      .catch((err) => {
        if (active) setPoolError(formatApiError(err));
      })
      .finally(() => {
        if (active) setPoolLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const parsed = idsParam
      .split(',')
      .map((part) => Number(part.trim()))
      .filter((value) => Number.isInteger(value) && value > 0);
    setSelected(Array.from(new Set(parsed)));
  }, [idsParam]);

  const loadComparison = useCallback(async (ids: string) => {
    const parsed = ids.split(',').map((part) => Number(part.trim())).filter((value) => Number.isInteger(value) && value > 0);
    if (parsed.length < 2 || parsed.length > 4) {
      setResult(null);
      setError(ids ? 'Select between 2 and 4 candidates to compare.' : '');
      return;
    }
    setLoading(true);
    setError('');
    try {
      setResult(await api.get<CompareResult>(`/api/recruiter/candidates/compare?ids=${parsed.join(',')}`));
    } catch (err) {
      setResult(null);
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadComparison(idsParam);
  }, [idsParam, loadComparison]);

  const toggle = (candidate: BlindCandidate) => {
    setSelected((current) => {
      if (current.includes(candidate.id)) return current.filter((id) => id !== candidate.id);
      if (current.length >= 4) {
        toast('You can compare up to 4 candidates at a time.', 'warning');
        return current;
      }
      return [...current, candidate.id];
    });
  };

  const runCompare = () => {
    if (selected.length < 2) {
      toast('Select at least 2 candidates to compare.', 'warning');
      return;
    }
    setSearchParams({ ids: selected.join(',') });
  };

  const selectedInOrder = useMemo(() => {
    if (!result) return [];
    const order = idsParam.split(',').map((part) => Number(part.trim()));
    return [...result.candidates].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  }, [result, idsParam]);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader
        eyebrow="Recruiter workspace"
        title="Candidate Comparison"
        description="Compare 2 to 4 blind candidates side by side on skills, evidence, project experience and score breakdowns. Identity fields remain hidden unless separately approved."
        actions={<Badge tone="amber"><EyeOff size={12} /> Blind comparison</Badge>}
      />

      <Card className="mb-5 p-5">
        <SectionTitle title="Select candidates" description="Pick 2 to 4 candidates from the active pool, then run the comparison." action={<Button icon={<Columns3 size={15} />} onClick={runCompare} disabled={selected.length < 2}>Compare selected ({selected.length})</Button>} />
        {poolLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, index) => <CardSkeleton key={index} lines={2} />)}</div>
        ) : poolError ? (
          <ErrorBanner message={poolError} />
        ) : pool.length === 0 ? (
          <EmptyState icon={UsersRound} title="No candidates to compare yet" description="Candidates appear here after they register and complete their profiles." compact />
        ) : (
          <div className="grid max-h-[290px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
            {pool.map((candidate) => {
              const active = selected.includes(candidate.id);
              return (
                <button
                  key={candidate.id}
                  type="button"
                  onClick={() => toggle(candidate)}
                  className={cn('flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition', active ? 'border-brand-500/45 bg-brand-500/[0.08]' : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20')}
                >
                  <span className="min-w-0">
                    <span className="block font-mono text-[11px] font-bold text-brand-200">{candidate.anonymous_id}</span>
                    <span className="mt-0.5 block truncate text-sm font-semibold text-white">{candidate.display_name}</span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">{candidate.evidence_count} evidence · {candidate.skills.length} skills</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-lg font-extrabold text-white">{candidate.score.overall.toFixed(0)}</span>
                    <span className={cn('inline-flex h-5 w-5 items-center justify-center rounded-md border', active ? 'border-brand-400 bg-brand-500 text-white' : 'border-white/15 bg-white/[0.03] text-transparent')}><Check size={13} /></span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {!idsParam && !loading && !error && (
        <EmptyState icon={Columns3} title="No comparison loaded yet" description="Choose candidates above and press Compare selected. You can also open the Candidate Pool and select candidates there." action={<Link to="/recruiter/candidates" className="btn-secondary">Open Candidate Pool</Link>} />
      )}

      {error && <ErrorBanner message={error} onRetry={() => loadComparison(idsParam)} />}

      {loading ? (
        <div className="space-y-4"><CardSkeleton lines={6} /><CardSkeleton lines={6} /></div>
      ) : result && selectedInOrder.length >= 2 ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-2xl border border-amber-500/20 bg-amber-500/[0.05] px-4 py-3.5 text-sm leading-relaxed text-amber-100">
            <EyeOff size={17} className="mt-0.5 shrink-0 text-amber-300" />
            <p>{result.blind_note}</p>
          </div>

          <Card className="overflow-hidden">
            <div className="border-b border-white/[0.06] px-5 py-4"><h2 className="text-base font-bold text-white">Score and evidence comparison</h2><p className="mt-1 text-xs text-slate-500">Every value comes from the stored evidence and scoring engine. The score is a summary, not a hiring verdict.</p></div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.06] bg-white/[0.02]">
                    <th className="w-48 px-5 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">Measure</th>
                    {selectedInOrder.map((candidate) => (
                      <th key={candidate.id} className="min-w-[190px] px-5 py-4 align-top">
                        <span className="block font-mono text-[11px] font-bold text-brand-200">{candidate.anonymous_id}</span>
                        <span className="mt-1 block text-base font-bold text-white">{candidate.display_name}</span>
                        <span className="mt-1 block text-[11px] font-normal text-slate-500">{candidate.headline}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-white/[0.05]">
                    <td className="px-5 py-4 font-semibold text-slate-300">Proof-of-Work score</td>
                    {selectedInOrder.map((candidate) => <td key={candidate.id} className="px-5 py-4"><span className="text-2xl font-extrabold text-white">{candidate.score.overall.toFixed(1)}</span><span className="text-xs text-slate-500"> / 100</span></td>)}
                  </tr>
                  {SCORE_ROWS.map((row) => (
                    <tr key={row.key} className="border-b border-white/[0.05]">
                      <td className="px-5 py-3.5 text-slate-400">{row.label}</td>
                      {selectedInOrder.map((candidate) => (
                        <td key={candidate.id} className="px-5 py-3.5">
                          <span className="font-semibold text-white">{Number(candidate.score[row.key]).toFixed(1)}</span><span className="text-xs text-slate-500"> / {Math.round(candidate.score.weights[row.key] ?? 0)}</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="border-b border-white/[0.05]">
                    <td className="px-5 py-3.5 text-slate-400">Evidence records / verified</td>
                    {selectedInOrder.map((candidate) => <td key={candidate.id} className="px-5 py-3.5 text-white">{candidate.evidence_count} <span className="text-xs text-slate-500">/ {candidate.verified_evidence_count} admin-verified</span></td>)}
                  </tr>
                  <tr className="border-b border-white/[0.05]">
                    <td className="px-5 py-3.5 text-slate-400">Project & repository evidence</td>
                    {selectedInOrder.map((candidate) => {
                      const projectLike = candidate.evidence.filter((item) => ['Projects', 'GitHub Repositories', 'Hackathons', 'Portfolio Work', 'Research Work'].includes(item.category)).length;
                      return <td key={candidate.id} className="px-5 py-3.5 text-white">{projectLike} project-type <span className="text-xs text-slate-500">· {candidate.repositories.length} GitHub repo(s)</span></td>;
                    })}
                  </tr>
                  <tr>
                    <td className="px-5 py-3.5 text-slate-400">Identity status</td>
                    {selectedInOrder.map((candidate) => (
                      <td key={candidate.id} className="px-5 py-3.5">
                        {candidate.identity_revealed ? <Badge tone="emerald"><ShieldCheck size={11} /> Revealed to you</Badge> : <Badge tone="amber"><EyeOff size={11} /> Hidden</Badge>}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-white/[0.06] px-5 py-4"><h2 className="text-base font-bold text-white">Skills matrix</h2><p className="mt-1 text-xs text-slate-500">A tick shows the skill is present. The label shows how it is supported: Admin-Verified, AI-Inferred or Self-Reported.</p></div>
            <div className="max-h-[520px] overflow-auto">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead className="sticky top-0 z-10 bg-ink-850">
                  <tr className="border-b border-white/[0.06]">
                    <th className="w-48 px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">Skill</th>
                    {selectedInOrder.map((candidate) => <th key={candidate.id} className="min-w-[170px] px-5 py-3.5 text-xs font-bold text-slate-200">{candidate.display_name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {result.skill_matrix.length === 0 ? (
                    <tr><td colSpan={selectedInOrder.length + 1} className="px-5 py-8 text-center text-sm text-slate-500">None of these candidates have extracted skills yet.</td></tr>
                  ) : result.skill_matrix.map((row) => (
                    <tr key={row.skill} className="border-b border-white/[0.04] last:border-0">
                      <td className="px-5 py-3 font-medium text-slate-300">{row.skill}</td>
                      {selectedInOrder.map((candidate) => {
                        const match = row.candidates.find((cell) => cell.candidate_id === candidate.id);
                        return (
                          <td key={candidate.id} className="px-5 py-3">
                            {match?.has_skill && match.source ? (
                              <span className="inline-flex flex-wrap items-center gap-2"><SourceBadge source={match.source} /><span className="text-[11px] text-slate-500">{Math.round(match.confidence)}%</span></span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs text-slate-600"><Minus size={13} /> Not found</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))' }}>
            {selectedInOrder.map((candidate) => (
              <Card key={candidate.id} className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div><p className="font-mono text-[11px] font-bold text-brand-200">{candidate.anonymous_id}</p><h3 className="mt-1 text-sm font-bold text-white">{candidate.display_name}</h3></div>
                  <Link to={`/recruiter/candidates/${candidate.id}`} className="link text-xs">Full profile</Link>
                </div>
                <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">Evidence ({candidate.evidence.length})</p>
                <div className="mt-2 space-y-2">
                  {candidate.evidence.length === 0 ? <p className="text-xs text-slate-500">No evidence submitted.</p> : candidate.evidence.map((item) => (
                    <div key={item.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                      <div className="flex items-start justify-between gap-2"><p className="text-xs font-semibold text-white">{item.title}</p><StatusBadge status={item.verification_status} /></div>
                      <p className="mt-1 text-[11px] text-slate-500">{item.category}{item.date ? ` · ${item.date}` : ''}</p>
                      <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{item.description}</p>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      ) : null}
    </motion.div>
  );
}
