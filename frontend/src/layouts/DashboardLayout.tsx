import {
  Award,
  BadgeCheck,
  Bell,
  BrainCircuit,
  BriefcaseBusiness,
  Columns3,
  Eye,
  FileCheck2,
  Flag,
  FolderKanban,
  Gauge,
  Github,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  ScrollText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  StickyNote,
  Target,
  UserRound,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import type { Role } from '../types';
import { roleHome } from '../utils/format';
import { Avatar, Badge, Logo, cn } from '../components/ui';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV: Record<Role, NavItem[]> = {
  candidate: [
    { to: '/candidate', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/candidate/profile', label: 'My Profile', icon: UserRound },
    { to: '/candidate/evidence', label: 'My Evidence', icon: FolderKanban },
    { to: '/candidate/github', label: 'GitHub Analysis', icon: Github },
    { to: '/candidate/ai', label: 'AI Skill Analysis', icon: BrainCircuit },
    { to: '/candidate/score', label: 'Proof-of-Work Score', icon: Gauge },
    { to: '/candidate/passport', label: 'Skill Passport', icon: BadgeCheck },
    { to: '/candidate/gap', label: 'Skill Gap Analysis', icon: Target },
    { to: '/candidate/notifications', label: 'Notifications', icon: Bell },
    { to: '/candidate/settings', label: 'Settings', icon: Settings },
  ],
  recruiter: [
    { to: '/recruiter', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/recruiter/jobs', label: 'Job Management', icon: BriefcaseBusiness },
    { to: '/recruiter/candidates', label: 'Candidate Pool', icon: UsersRound, end: true },
    { to: '/recruiter/compare', label: 'Candidate Comparison', icon: Columns3 },
    { to: '/recruiter/shortlist', label: 'Shortlist', icon: ListChecks },
    { to: '/recruiter/notes', label: 'Notes', icon: StickyNote },
    { to: '/recruiter/notifications', label: 'Notifications', icon: Bell },
    { to: '/recruiter/settings', label: 'Settings', icon: Settings },
  ],
  admin: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/users', label: 'User Management', icon: UsersRound },
    { to: '/admin/evidence', label: 'Evidence Verification', icon: FileCheck2 },
    { to: '/admin/certificates', label: 'Certificate Verification', icon: Award },
    { to: '/admin/flagged', label: 'Flagged Records', icon: Flag },
    { to: '/admin/reveal-requests', label: 'Reveal Requests', icon: Eye },
    { to: '/admin/verifications', label: 'Verification History', icon: History },
    { to: '/admin/scoring', label: 'Scoring Configuration', icon: SlidersHorizontal },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
    { to: '/admin/notifications', label: 'Notifications', icon: Bell },
  ],
};

const ROLE_LABEL: Record<Role, string> = {
  candidate: 'Candidate workspace',
  recruiter: 'Recruiter workspace',
  admin: 'Administration',
};

const TITLES: Array<[string, string]> = [
  ['/candidate/profile', 'My Profile'],
  ['/candidate/evidence', 'My Evidence'],
  ['/candidate/github', 'GitHub Analysis'],
  ['/candidate/ai', 'AI Skill Analysis'],
  ['/candidate/score', 'Proof-of-Work Score'],
  ['/candidate/passport', 'Skill Passport'],
  ['/candidate/gap', 'Skill Gap Analysis'],
  ['/candidate/notifications', 'Notifications'],
  ['/candidate/settings', 'Settings'],
  ['/candidate', 'Candidate Overview'],
  ['/recruiter/jobs', 'Job Management'],
  ['/recruiter/candidates/compare', 'Candidate Comparison'],
  ['/recruiter/candidates/', 'Blind Candidate Profile'],
  ['/recruiter/candidates', 'Candidate Pool'],
  ['/recruiter/compare', 'Candidate Comparison'],
  ['/recruiter/shortlist', 'Shortlist'],
  ['/recruiter/notes', 'Notes'],
  ['/recruiter/notifications', 'Notifications'],
  ['/recruiter/settings', 'Settings'],
  ['/recruiter', 'Recruiter Overview'],
  ['/admin/users', 'User Management'],
  ['/admin/evidence', 'Evidence Verification'],
  ['/admin/certificates', 'Certificate Verification'],
  ['/admin/flagged', 'Flagged Records'],
  ['/admin/reveal-requests', 'Reveal Requests'],
  ['/admin/verifications', 'Verification History'],
  ['/admin/scoring', 'Scoring Configuration'],
  ['/admin/audit-logs', 'Audit Logs'],
  ['/admin/notifications', 'Notifications'],
  ['/admin', 'Admin Overview'],
];

function pageTitle(pathname: string): string {
  const match = TITLES.find(([prefix]) => (prefix.endsWith('/') && prefix !== '/admin/' ? pathname.startsWith(prefix) : pathname === prefix));
  return match ? match[1] : 'SkillProof AI';
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  const role = user?.role || 'candidate';
  const navigation = NAV[role];
  const notificationsPath = `/${role}/notifications`;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    const loadUnread = () => {
      api
        .get<{ count: number }>('/api/notifications/unread-count')
        .then((data) => {
          if (active) setUnread(data.count);
        })
        .catch(() => undefined);
    };
    loadUnread();
    const timer = window.setInterval(loadUnread, 25000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const displayName = user?.full_name || user?.email || 'User';

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-[72px] items-center justify-between px-5">
        <button onClick={() => navigate(roleHome(role))} className="text-left" aria-label="Go to dashboard home">
          <Logo />
        </button>
        <button className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu">
          <X size={18} />
        </button>
      </div>

      <div className="px-5 pb-3">
        <Badge tone="violet" className="w-full justify-center py-2">
          <ShieldCheck size={12} /> {ROLE_LABEL[role]}
        </Badge>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {navigation.map((item) => {
          const Icon = item.icon;
          const isNotification = item.to === notificationsPath;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                  isActive
                    ? 'bg-gradient-to-r from-brand-600/30 to-brand-500/10 text-white shadow-[inset_0_0_0_1px_rgba(139,92,246,0.25)]'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={17} className={cn('shrink-0 transition', isActive ? 'text-brand-300' : 'text-slate-500 group-hover:text-slate-300')} />
                  <span className="flex-1">{item.label}</span>
                  {isNotification && unread > 0 && (
                    <span className="rounded-full bg-brand-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">{unread > 99 ? '99+' : unread}</span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/[0.07] p-4">
        <div className="flex items-center gap-3">
          <Avatar name={displayName} email={user?.email} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{displayName}</p>
            <p className="truncate text-xs text-slate-500">{user?.email}</p>
          </div>
          <button onClick={handleLogout} className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300" title="Sign out" aria-label="Sign out">
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[268px] border-r border-white/[0.07] bg-ink-900/90 backdrop-blur-xl lg:block">{sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] max-w-[86vw] border-r border-white/10 bg-ink-900 shadow-2xl">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-[268px]">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-3 border-b border-white/[0.07] bg-ink-950/75 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button className="rounded-xl border border-white/10 p-2 text-slate-300 transition hover:bg-white/[0.06] lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu size={18} />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white sm:text-base">{pageTitle(location.pathname)}</p>
              <p className="hidden text-[11px] text-slate-500 sm:block">Hire the Work, Not the Name.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(notificationsPath)}
              className="relative rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-slate-300 transition hover:border-brand-500/35 hover:text-white"
              aria-label="Open notifications"
            >
              <Bell size={17} />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </button>
            <div className="hidden items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] py-1.5 pl-1.5 pr-3 sm:flex">
              <Avatar name={displayName} email={user?.email} size="sm" />
              <div className="leading-tight">
                <p className="max-w-[140px] truncate text-xs font-semibold text-white">{displayName}</p>
                <p className="text-[10px] capitalize text-slate-500">{role}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
