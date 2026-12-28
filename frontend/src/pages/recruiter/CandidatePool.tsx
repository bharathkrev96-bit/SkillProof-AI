import { motion } from 'framer-motion';
import { ArrowRight, Columns3, EyeOff, Filter, Search, ShieldCheck, UsersRound, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Button, Card, CardSkeleton, EmptyState, ErrorBanner, Input, PageHeader, Select, SourceBadge, cn } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import type { BlindCandidate } from '../../types';

interface PoolResponse {
  total: number;
  candidates: BlindCandidate[];
}

export default function RecruiterCandidatePoolPage() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [skill, setSkill] = useState(searchParams.get('skill') || '');
  const [verification, setVerification] = useState(searchParams.get('verification') || '');
  const [minScore, setMinScore] = useState(searchParams.get('min_score') || '');
  const [sort, setSort] = useState('score');
  const [data, setData] = useState<PoolResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<number[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = api.query({
        search: search.trim(),
        skill: skill.trim(),
        verification,
        min_score: minScore === '' ? undefined : Number(minScore),
        sort,
      });
      setData(await api.get<PoolResponse>(`/api/recruiter/candidates${query}`));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [search, skill, verification, minScore, sort]);

  useEffect(() => {
    const timer = window.setTimeout(load, 280);
    return () => window.clearTimeout(timer);
  }, [load]);

  const hasFilters = Boolean(search.trim() || skill.trim() || verification || minScore !== '');
  const clearFilters = () => {
    setSearch('');
    setSkill('');
    setVerification('');
    setMinScore('');
    setSort('score');
  };

  const toggleCompare = (candidate: BlindCandidate) => {
    setSelected((current) => {
      if (current.includes(candidate.id)) return current.filter((id) => id !== candidate.id);
      if (current.length >= 4) {
        toast('You can compare up to 4 candidates at a time. Remove one first.', 'warning');
        return current;
      }
      return [...current, candidate.id];
    });
  };

  const compareIds = useMemo(() => selected.join(','), [selected]);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader
        eyebrow="Recruiter workspace"
        title="Candidate Pool"
        description="Browse eligible graduates as anonymous profiles. Names, colleges, contact details, links and documents are removed by the backend until an identity reveal is approved."
        actions={<Badge tone="amber"><EyeOff size={12} /> Blind view enforced by API</Badge>}
      />

      <Card className="mb-5 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search skills, evidence or anonymous ID..." className="pl-10" aria-label="Search candidates" />
          </div>
          <Input value={skill} onChange={(event) => setSkill(event.target.value)} placeholder="Skill filter e.g. FastAPI" className="w-full sm:w-[190px]" aria-label="Filter by skill" />
          <Select value={verification} onChange={(event) => setVerification(event.target.value)} className="w-full sm:w-[205px]" aria-label="Filter by evidence verification">
            <option value="">Any verification status</option>
            <option value="ANY_VERIFIED">Has Admin-Verified evidence</option>
            <option value="ADMIN_VERIFIED">Admin-Verified evidence</option>
            <option value="AI_INFERRED">AI-Inferred evidence</option>
            <option value="SELF_REPORTED">Self-Reported evidence</option>
          </Select>
          <Input type="number" min={0} max={100} value={minScore} onChange={(event) => setMinScore(event.target.value)} placeholder="Min score" className="w-full sm:w-[120px]" aria-label="Minimum Proof-of-Work score" />
          <Select value={sort} onChange={(event) => setSort(event.target.value)} className="w-full sm:w-[150px]" aria-label="Sort candidates">
            <option value="score">Highest score</option>
            <option value="recent">Newest profiles</option>
          </Select>
          {hasFilters && <Button variant="ghost" size="sm" icon={<X size={14} />} onClick={clearFilters}>Clear</Button>}
        </div>
      </Card>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-slate-400">
          <Filter size={14} /> {loading ? 'Searching...' : `${data?.total ?? 0} candidate${(data?.total ?? 0) === 1 ? '' : 's'} found`}
          {selected.length > 0 && <span className="text-brand-300">· {selected.length} selected for comparison</span>}
        </p>
        <Button icon={<Columns3 size={15} />} disabled={selected.length < 2} onClick={() => navigate(`/recruiter/compare?ids=${compareIds}`)}>
          Compare selected ({selected.length})
        </Button>
      </div>

      {loading && !data ? (
        <div className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 4 }).map((_, index) => <CardSkeleton key={index} lines={5} />)}</div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : !data || data.candidates.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title="No candidates match these filters"
          description={hasFilters ? 'Try a broader skill filter, a lower minimum score or clear the filters.' : 'No active candidates are available yet. Candidates appear here after registration.'}
          action={hasFilters ? <Button variant="secondary" onClick={clearFilters}>Clear filters</Button> : undefined}
        />
      ) : (
        <div className={cn('grid gap-4 lg:grid-cols-2', loading && 'opacity-60 transition')}>
          {data.candidates.map((candidate) => {
            const isSelected = selected.includes(candidate.id);
            return (
              <Card key={candidate.id} className={cn('flex h-full flex-col p-5', isSelected && 'border-brand-500/45 bg-brand-500/[0.04]')} hover>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-brand-200">{candidate.anonymous_id}</span>
                      {candidate.identity_revealed ? <Badge tone="emerald"><ShieldCheck size={11} /> Identity approved</Badge> : <Badge tone="amber"><EyeOff size={11} /> Identity hidden</Badge>}
                    </div>
                    <h2 className="mt-2 text-lg font-extrabold tracking-tight text-white">{candidate.display_name}</h2>
                    <p className="mt-0.5 text-xs text-slate-400">{candidate.headline}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-3xl font-extrabold tracking-tight text-white">{candidate.score.overall.toFixed(1)}</p>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Proof score</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
                  <span className="chip">{candidate.evidence_count} evidence</span>
                  <span className="chip !border-emerald-500/25 !bg-emerald-500/10 !text-emerald-200">{candidate.verified_evidence_count} verified</span>
                  <span className="chip">{candidate.skills.length} skills</span>
                  <span className="chip">{candidate.repositories.length} repos</span>
                </div>

                <div className="mt-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Evidence-linked skills</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {candidate.skills.slice(0, 8).map((item) => (
                      <span key={item.name} className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-xs text-slate-200">
                        {item.name}<span className={cn('h-1.5 w-1.5 rounded-full', item.source === 'ADMIN_VERIFIED' ? 'bg-emerald-400' : item.source === 'AI_INFERRED' ? 'bg-sky-400' : 'bg-slate-500')} title={item.source.replace('_', ' ')} />
                      </span>
                    ))}
                    {candidate.skills.length === 0 && <span className="text-xs text-slate-500">No skills extracted yet.</span>}
                    {candidate.skills.length > 8 && <span className="chip !text-[10px]">+{candidate.skills.length - 8} more</span>}
                  </div>
                </div>

                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-400">
                  {candidate.evidence[0] ? <><span className="font-semibold text-slate-300">Latest evidence:</span> {candidate.evidence[0].title} — {candidate.evidence[0].description}</> : 'No evidence submitted yet.'}
                </p>

                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-300">
                    <input type="checkbox" checked={isSelected} onChange={() => toggleCompare(candidate)} className="h-4 w-4 accent-violet-500" />
                    Select to compare
                  </label>
                  <div className="flex items-center gap-2">
                    {candidate.skills.slice(0, 2).map((s) => <SourceBadge key={s.name} source={s.source} className="hidden sm:inline-flex" />)}
                    <Link to={`/recruiter/candidates/${candidate.id}`} className="btn-secondary !px-3 !py-2 text-xs">View blind profile <ArrowRight size={13} /></Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
