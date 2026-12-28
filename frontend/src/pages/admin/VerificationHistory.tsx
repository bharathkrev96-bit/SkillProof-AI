import { motion } from 'framer-motion';
import { History } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Card, CardSkeleton, EmptyState, ErrorBanner, PageHeader, Select, StatusBadge } from '../../components/ui';
import { api, formatApiError } from '../../services/api';
import { formatDate, titleCase } from '../../utils/format';

interface ReviewRow {
  id: number;
  evidence_id: number;
  evidence_title: string;
  evidence_category: string;
  decision: 'APPROVED' | 'REJECTED';
  notes: string;
  created_at: string;
  admin_id: number;
  admin_name: string;
  candidate_id: number;
  candidate_public_id: string;
  candidate_name: string;
  current_verification_status: string;
}

export default function AdminVerificationHistoryPage() {
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [decision, setDecision] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await api.get<ReviewRow[]>(`/api/admin/verifications${api.query({ decision })}`));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [decision]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader
        eyebrow="Administration"
        title="Verification History"
        description="Every approve and reject decision, with the administrator, notes and the evidence's current status. This record cannot be edited from the dashboard."
        actions={
          <Select value={decision} onChange={(event) => setDecision(event.target.value)} className="w-auto min-w-[160px] !py-2 text-xs" aria-label="Filter by decision">
            <option value="">All decisions</option><option value="APPROVED">Approved only</option><option value="REJECTED">Rejected only</option>
          </Select>
        }
      />

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, index) => <CardSkeleton key={index} lines={2} />)}</div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : rows.length === 0 ? (
        <EmptyState icon={History} title="No verification decisions yet" description="Open Evidence Verification or Certificate Verification to review a record. Each decision creates an entry here and in the audit log." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.02] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3.5">When</th><th className="px-5 py-3.5">Evidence</th><th className="px-5 py-3.5">Candidate</th><th className="px-5 py-3.5">Decision</th><th className="px-5 py-3.5">Administrator</th><th className="px-5 py-3.5">Current status</th><th className="px-5 py-3.5">Notes</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-white/[0.05] align-top last:border-0 hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">{formatDate(row.created_at, true)}</td>
                    <td className="px-5 py-4"><p className="font-semibold text-white">{row.evidence_title}</p><p className="mt-0.5 text-xs text-slate-500">{row.evidence_category} · Evidence #{row.evidence_id}</p></td>
                    <td className="px-5 py-4"><p className="text-slate-200">{row.candidate_name}</p><p className="mt-0.5 font-mono text-xs text-brand-200">{row.candidate_public_id}</p></td>
                    <td className="px-5 py-4"><Badge tone={row.decision === 'APPROVED' ? 'emerald' : 'rose'}>{titleCase(row.decision)}</Badge></td>
                    <td className="px-5 py-4 text-xs text-slate-400">{row.admin_name}</td>
                    <td className="px-5 py-4"><StatusBadge status={row.current_verification_status} /></td>
                    <td className="max-w-[280px] px-5 py-4 text-xs leading-relaxed text-slate-400">{row.notes || <span className="text-slate-600">No notes</span>}</td>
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
