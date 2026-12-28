import { motion } from 'framer-motion';
import { ScrollText, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Card, CardSkeleton, EmptyState, ErrorBanner, Input, PageHeader, Select } from '../../components/ui';
import { api, formatApiError } from '../../services/api';
import { formatDate, titleCase } from '../../utils/format';

interface AuditRow {
  id: number;
  actor_id: number | null;
  actor: string;
  actor_role: string;
  action: string;
  target_type: string;
  target_id: number | null;
  target_label: string;
  details: Record<string, unknown>;
  created_at: string;
}

export default function AdminAuditLogsPage() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [action, setAction] = useState('');
  const [actorRole, setActorRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await api.get<AuditRow[]>(`/api/admin/audit-logs${api.query({ action: action.trim(), actor_role: actorRole, limit: 200 })}`));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [action, actorRole]);

  useEffect(() => {
    const timer = window.setTimeout(load, 250);
    return () => window.clearTimeout(timer);
  }, [load]);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader eyebrow="Administration" title="Audit Logs" description="A chronological record of important actions: registrations, evidence submissions, verification decisions, flags, reveal requests, user status changes, scoring configuration updates and more. Entries are read-only." />

      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <Input value={action} onChange={(event) => setAction(event.target.value)} placeholder="Filter by action e.g. evidence., reveal., scoring_config" className="pl-10" aria-label="Filter audit logs by action" />
          </div>
          <Select value={actorRole} onChange={(event) => setActorRole(event.target.value)} className="w-auto min-w-[160px] !py-2 text-xs" aria-label="Filter by actor role">
            <option value="">All actor roles</option><option value="admin">Admin actions</option><option value="recruiter">Recruiter actions</option><option value="candidate">Candidate actions</option><option value="system">System actions</option>
          </Select>
          <span className="ml-auto text-xs text-slate-500">{loading ? 'Loading...' : `${rows.length} entr${rows.length === 1 ? 'y' : 'ies'} (latest 200)`}</span>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, index) => <CardSkeleton key={index} lines={2} />)}</div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : rows.length === 0 ? (
        <EmptyState icon={ScrollText} title="No audit entries match these filters" description="Clear the action or role filter to see all recorded events." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.02] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3.5">When</th><th className="px-5 py-3.5">Actor</th><th className="px-5 py-3.5">Action</th><th className="px-5 py-3.5">Target</th><th className="px-5 py-3.5">Details</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-white/[0.05] align-top last:border-0 hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">{formatDate(row.created_at, true)}</td>
                    <td className="px-5 py-4">
                      <p className="text-xs font-medium text-slate-200">{row.actor}</p>
                      <Badge className="mt-1" tone={row.actor_role === 'admin' ? 'emerald' : row.actor_role === 'system' ? 'slate' : row.actor_role === 'recruiter' ? 'sky' : 'violet'}>{titleCase(row.actor_role)}</Badge>
                    </td>
                    <td className="px-5 py-4"><code className="rounded-md border border-brand-500/20 bg-brand-500/[0.07] px-2 py-1 font-mono text-[11px] text-brand-200">{row.action}</code></td>
                    <td className="px-5 py-4 text-xs text-slate-400">{row.target_type ? <><p className="font-medium text-slate-300">{titleCase(row.target_type)}{row.target_id ? ` #${row.target_id}` : ''}</p>{row.target_label && <p className="mt-0.5 max-w-[220px] truncate" title={row.target_label}>{row.target_label}</p>}</> : <span className="text-slate-600">None</span>}</td>
                    <td className="max-w-[360px] px-5 py-4"><code className="block whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-slate-500">{Object.keys(row.details || {}).length ? JSON.stringify(row.details) : '—'}</code></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </motion.div>
  );
}
