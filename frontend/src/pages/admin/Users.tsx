import { motion } from 'framer-motion';
import { Search, ShieldCheck, UserCheck, UserX, UsersRound } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card, CardSkeleton, ConfirmDialog, EmptyState, ErrorBanner, Input, PageHeader, Select } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import { formatDate, titleCase } from '../../utils/format';

interface AdminUserRow {
  id: number;
  email: string;
  role: 'candidate' | 'recruiter' | 'admin';
  is_active: boolean;
  created_at: string;
  full_name: string;
  company: string;
  public_id: string | null;
  profile_completion: number | null;
  evidence_count: number;
  proof_score: number | null;
}

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const { toast } = useToast();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [pending, setPending] = useState<AdminUserRow | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setUsers(await api.get<AdminUserRow[]>(`/api/admin/users${api.query({ role, search: search.trim(), status })}`));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [search, role, status]);

  useEffect(() => {
    const timer = window.setTimeout(load, 250);
    return () => window.clearTimeout(timer);
  }, [load]);

  const changeStatus = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await api.patch(`/api/admin/users/${pending.id}/status`, { is_active: !pending.is_active });
      toast(`${pending.email} was ${pending.is_active ? 'deactivated' : 'reactivated'}. The action was written to the audit log.`, 'success', 'User updated');
      setPending(null);
      await load();
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not update user');
    } finally {
      setBusy(false);
    }
  };

  const roleTone = (value: string) => (value === 'admin' ? 'emerald' : value === 'recruiter' ? 'sky' : 'violet');

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader eyebrow="Administration" title="User Management" description="View registered candidates, recruiters and administrators. Deactivated users cannot log in or use existing tokens. Every status change is logged and notified." />

      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, public ID or company..." className="pl-10" aria-label="Search users" />
          </div>
          <Select value={role} onChange={(event) => setRole(event.target.value)} className="w-auto min-w-[150px] !py-2 text-xs" aria-label="Filter by role">
            <option value="">All roles</option><option value="candidate">Candidates</option><option value="recruiter">Recruiters</option><option value="admin">Administrators</option>
          </Select>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-auto min-w-[150px] !py-2 text-xs" aria-label="Filter by status">
            <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Deactivated</option>
          </Select>
          <span className="ml-auto text-xs text-slate-500">{loading ? 'Loading...' : `${users.length} user${users.length === 1 ? '' : 's'}`}</span>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, index) => <CardSkeleton key={index} lines={2} />)}</div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : users.length === 0 ? (
        <EmptyState icon={UsersRound} title="No users match these filters" description="Try a different search term, role or status filter." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.02] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3.5">User</th><th className="px-5 py-3.5">Role</th><th className="px-5 py-3.5">Status</th><th className="px-5 py-3.5">Details</th><th className="px-5 py-3.5">Joined</th><th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((row) => (
                  <tr key={row.id} className="border-b border-white/[0.05] last:border-0 hover:bg-white/[0.02]">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-white">{row.full_name || (row.role === 'admin' ? 'Administrator' : 'Unnamed user')} {row.id === me?.id && <span className="ml-1 text-[10px] font-medium text-brand-300">(you)</span>}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{row.email}</p>
                    </td>
                    <td className="px-5 py-4"><Badge tone={roleTone(row.role)}>{titleCase(row.role)}</Badge></td>
                    <td className="px-5 py-4"><Badge tone={row.is_active ? 'emerald' : 'rose'}>{row.is_active ? 'Active' : 'Deactivated'}</Badge></td>
                    <td className="px-5 py-4 text-xs leading-relaxed text-slate-400">
                      {row.role === 'candidate' && <><p className="font-mono text-brand-200">{row.public_id}</p><p className="mt-0.5">{row.evidence_count} evidence · score {row.proof_score !== null ? row.proof_score.toFixed(1) : 'not calculated'} · profile {row.profile_completion ?? 0}%</p></>}
                      {row.role === 'recruiter' && <p>{row.company || 'No company set'}</p>}
                      {row.role === 'admin' && <p>Full platform access</p>}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-500">{formatDate(row.created_at)}</td>
                    <td className="px-5 py-4 text-right">
                      <Button variant={row.is_active ? 'danger' : 'secondary'} size="sm" icon={row.is_active ? <UserX size={14} /> : <UserCheck size={14} />} disabled={row.id === me?.id || row.role === 'admin'} onClick={() => setPending(row)}>
                        {row.is_active ? 'Deactivate' : 'Activate'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-500"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-brand-300" /> Deactivating a user blocks login, rejects existing tokens and removes candidate profiles from the active blind pool. Reactivating restores access.</p>

      <ConfirmDialog
        open={Boolean(pending)}
        onClose={() => !busy && setPending(null)}
        onConfirm={changeStatus}
        loading={busy}
        tone={pending?.is_active ? 'danger' : 'primary'}
        title={pending?.is_active ? 'Deactivate this account?' : 'Reactivate this account?'}
        message={pending ? (pending.is_active ? `${pending.full_name || pending.email} (${pending.email}) will lose access immediately. If this is a candidate, they also disappear from the active recruiter pool. You can reactivate the account later.` : `${pending.full_name || pending.email} (${pending.email}) will be able to log in again and use the platform with their existing data.`) : ''}
        confirmLabel={pending?.is_active ? 'Deactivate account' : 'Reactivate account'}
      />
    </motion.div>
  );
}
