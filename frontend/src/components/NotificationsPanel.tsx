import { AnimatePresence, motion } from 'framer-motion';
import { Bell, BellOff, CheckCheck, Eye, Info, ShieldCheck, UserCheck, XCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../contexts/ToastContext';
import { api, formatApiError } from '../services/api';
import type { NotificationItem } from '../types';
import { timeAgo } from '../utils/format';
import { Button, Card, CardSkeleton, EmptyState, ErrorBanner, PageHeader, cn } from './ui';

const ICONS: Record<string, typeof Bell> = {
  success: CheckCheck,
  warning: Info,
  evidence: ShieldCheck,
  reveal: Eye,
  info: Bell,
};

export default function NotificationsPanel() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await api.get<NotificationItem[]>('/api/notifications'));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const unreadCount = useMemo(() => items.filter((item) => !item.is_read).length, [items]);
  const visible = useMemo(() => (tab === 'unread' ? items.filter((item) => !item.is_read) : items), [items, tab]);

  const openItem = async (item: NotificationItem) => {
    if (!item.is_read) {
      try {
        await api.post(`/api/notifications/${item.id}/read`);
        setItems((current) => current.map((row) => (row.id === item.id ? { ...row, is_read: true } : row)));
      } catch (err) {
        toast(formatApiError(err), 'error', 'Could not update notification');
        return;
      }
    }
    if (item.link) navigate(item.link);
  };

  const markAll = async () => {
    setMarkingAll(true);
    try {
      const result = await api.post<{ updated: number; message: string }>('/api/notifications/read-all');
      setItems((current) => current.map((row) => ({ ...row, is_read: true })));
      toast(result.updated > 0 ? `${result.updated} notification(s) marked as read.` : 'All notifications were already read.', 'success', 'Inbox updated');
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not mark notifications as read');
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        description="Verification decisions, shortlist updates, reveal requests, passport events and account actions appear here."
        actions={
          <Button variant="secondary" loading={markingAll} icon={<CheckCheck size={15} />} onClick={markAll} disabled={unreadCount === 0}>
            Mark all as read
          </Button>
        }
      />

      <div className="mb-5 flex w-fit items-center gap-1 rounded-xl border border-white/[0.07] bg-ink-850/70 p-1.5">
        {(
          [
            ['all', `All (${items.length})`],
            ['unread', `Unread (${unreadCount})`],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={cn('rounded-lg px-3.5 py-2 text-xs font-semibold transition', tab === value ? 'bg-brand-500/20 text-brand-200' : 'text-slate-400 hover:text-white')}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, index) => <CardSkeleton key={index} lines={2} />)}</div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={BellOff}
          title={tab === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description={tab === 'unread' ? 'You are all caught up. Switch to All to see earlier notifications.' : 'Activity on your account will appear here. Add evidence or update your profile to get started.'}
          compact
        />
      ) : (
        <div className="space-y-2.5">
          <AnimatePresence initial={false}>
            {visible.map((item) => {
              const Icon = ICONS[item.type] || Bell;
              return (
                <motion.div key={item.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => openItem(item)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openItem(item);
                      }
                    }}
                    className={cn(
                      'flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 transition',
                      item.is_read ? 'border-white/[0.06] bg-ink-850/50 hover:border-white/15' : 'border-brand-500/25 bg-brand-500/[0.06] hover:border-brand-500/45',
                    )}
                  >
                    <span className={cn('mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border', item.is_read ? 'border-white/10 bg-white/[0.03] text-slate-400' : 'border-brand-500/30 bg-brand-500/15 text-brand-300')}>
                      <Icon size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="flex items-center gap-2 text-sm font-semibold text-white">
                          {item.title}
                          {!item.is_read && <span className="h-2 w-2 rounded-full bg-brand-400" aria-label="Unread" />}
                        </p>
                        <span className="text-[11px] text-slate-500">{timeAgo(item.created_at)}</span>
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-slate-400">{item.message}</p>
                      {item.link && <p className="mt-2 text-[11px] font-semibold text-brand-300">Open related page</p>}
                    </div>
                    {!item.is_read && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          openItem({ ...item, link: '' });
                        }}
                        className="hidden shrink-0 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-brand-500/35 hover:text-white sm:block"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
}
