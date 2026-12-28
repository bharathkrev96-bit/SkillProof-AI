import { motion } from 'framer-motion';
import { Activity, ArrowRight, BriefcaseBusiness, Eye, FileCheck2, Flag, Gauge, ShieldCheck, UserCheck, UsersRound } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card, CardSkeleton, ErrorBanner, PageHeader, SectionTitle, StatCard } from '../../components/ui';
import { api, formatApiError } from '../../services/api';
import { formatDate } from '../../utils/format';

interface AdminOverview {
  users_total: number;
  candidates_total: number;
  recruiters_total: number;
  admins_total: number;
  active_users: number;
  inactive_users: number;
  evidence_total: number;
  pending_evidence: number;
  flagged_evidence: number;
  admin_verified_evidence: number;
  pending_reveal_requests: number;
  average_score: number;
  recent_audit: Array<{ id: number; actor: string; actor_role: string; action: string; target_type: string; target_id: number | null; created_at: string }>;
}

const QUICK_LINKS = [
  { to: '/admin/evidence', icon: FileCheck2, title: 'Evidence Verification', text: 'Review evidence and documents' },
  { to: '/admin/certificates', icon: ShieldCheck, title: 'Certificate Verification', text: 'Check uploaded certificates' },
  { to: '/admin/flagged', icon: Flag, title: 'Flagged Records', text: 'Resolve records under review' },
  { to: '/admin/reveal-requests', icon: Eye, title: 'Reveal Requests', text: 'Approve or reject identity disclosure' },
  { to: '/admin/users', icon: UsersRound, title: 'User Management', text: 'Activate or deactivate accounts' },
  { to: '/admin/scoring', icon: Gauge, title: 'Scoring Configuration', text: 'Set weights and recalculate scores' },
];

export default function AdminOverviewPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await api.get<AdminOverview>('/api/admin/overview'));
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
        <PageHeader eyebrow="Administration" title="Overview" description="Loading platform health..." />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <CardSkeleton key={index} lines={2} />)}</div>
        <CardSkeleton lines={6} />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div>
        <PageHeader eyebrow="Administration" title="Overview" />
        <ErrorBanner message={error || 'Could not load overview.'} onRetry={load} />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Platform overview"
        description="Monitor users, evidence review queues and privacy requests. Only authorized administrators can verify evidence, and every decision is logged."
        actions={<Link to="/admin/evidence" className="btn-primary"><FileCheck2 size={16} /> Open review queue</Link>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Registered users" value={data.users_total} icon={UsersRound} hint={`${data.candidates_total} candidates · ${data.recruiters_total} recruiters · ${data.admins_total} admins`} tone="violet" />
        <StatCard label="Pending evidence review" value={data.pending_evidence} icon={FileCheck2} hint={`${data.evidence_total} total · ${data.admin_verified_evidence} admin-verified`} tone="amber" />
        <StatCard label="Flagged records" value={data.flagged_evidence} icon={Flag} hint="Need attention before verification" tone="rose" />
        <StatCard label="Pending reveal requests" value={data.pending_reveal_requests} icon={Eye} hint="Identity disclosure waiting for a decision" tone="sky" />
      </div>

      {(data.pending_evidence > 0 || data.flagged_evidence > 0 || data.pending_reveal_requests > 0) && (
        <div className="grid gap-3 sm:grid-cols-3">
          {data.pending_evidence > 0 && <Link to="/admin/evidence?pending=1" className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3.5 text-sm text-amber-100 transition hover:border-amber-400/45"><span><strong>{data.pending_evidence}</strong> evidence record(s) never reviewed</span><ArrowRight size={16} /></Link>}
          {data.flagged_evidence > 0 && <Link to="/admin/flagged" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] px-4 py-3.5 text-sm text-rose-100 transition hover:border-rose-400/45"><span><strong>{data.flagged_evidence}</strong> flagged record(s) to resolve</span><ArrowRight size={16} /></Link>}
          {data.pending_reveal_requests > 0 && <Link to="/admin/reveal-requests" className="flex items-center justify-between gap-3 rounded-2xl border border-sky-500/25 bg-sky-500/[0.06] px-4 py-3.5 text-sm text-sky-100 transition hover:border-sky-400/45"><span><strong>{data.pending_reveal_requests}</strong> identity reveal request(s)</span><ArrowRight size={16} /></Link>}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="p-5 sm:p-6">
          <SectionTitle title="Administrative shortcuts" description="Common governance tasks." />
          <div className="grid gap-3 sm:grid-cols-2">
            {QUICK_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.to} to={item.to} className="group flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3.5 transition hover:border-brand-500/35 hover:bg-brand-500/[0.05]">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-300"><Icon size={17} /></span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-white">{item.title}</span><span className="block text-[11px] text-slate-500">{item.text}</span></span>
                  <ArrowRight size={14} className="shrink-0 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-brand-300" />
                </Link>
              );
            })}
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <SectionTitle title="Platform signals" />
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.05] pb-3"><span className="text-slate-400">Active / inactive users</span><span className="font-semibold text-white">{data.active_users} / {data.inactive_users}</span></div>
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.05] pb-3"><span className="text-slate-400">Evidence total</span><span className="font-semibold text-white">{data.evidence_total}</span></div>
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.05] pb-3"><span className="text-slate-400">Average Proof-of-Work score</span><span className="font-semibold text-white">{data.average_score.toFixed(1)} / 100</span></div>
              <div className="flex items-center justify-between gap-2"><span className="text-slate-400">Admin-verified evidence</span><span className="font-semibold text-emerald-300">{data.admin_verified_evidence}</span></div>
            </div>
            <p className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-[11px] leading-relaxed text-slate-500">Scores summarise submitted evidence only. They are not an automated hiring decision and never replace human review.</p>
          </Card>
          <Card className="flex items-start gap-3 p-5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-300"><UserCheck size={18} /></span>
            <div><p className="text-sm font-semibold text-white">Human decision policy</p><p className="mt-1 text-xs leading-relaxed text-slate-400">AI extracts skills and explains scores. Administrators verify evidence. Recruiters request identity only with a reason. Every admin action creates an audit entry.</p><Link to="/admin/audit-logs" className="link mt-2 inline-block text-xs">View audit logs</Link></div>
          </Card>
        </div>
      </div>

      <Card className="p-5 sm:p-6">
        <SectionTitle title="Recent audit activity" description="The latest recorded actions across the platform." action={<Link to="/admin/audit-logs" className="btn-ghost !px-2 text-xs text-brand-300">All audit logs <ArrowRight size={14} /></Link>} />
        {data.recent_audit.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-white/10 p-5 text-sm text-slate-500"><Activity size={17} /> No audit entries yet.</div>
        ) : (
          <div className="space-y-2">
            {data.recent_audit.map((entry) => (
              <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3.5 py-3">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <Badge tone={entry.actor_role === 'admin' ? 'emerald' : entry.actor_role === 'system' ? 'slate' : 'violet'}>{entry.actor_role}</Badge>
                  <span className="font-mono text-xs text-brand-200">{entry.action}</span>
                  <span className="text-xs text-slate-500">by {entry.actor}{entry.target_type ? ` · ${entry.target_type}${entry.target_id ? ` #${entry.target_id}` : ''}` : ''}</span>
                </div>
                <span className="text-[11px] text-slate-500">{formatDate(entry.created_at, true)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </motion.div>
  );
}
