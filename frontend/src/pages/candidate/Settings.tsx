import { motion } from 'framer-motion';
import { BadgeCheck, Bell, BrainCircuit, KeyRound, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge, Button, Card, PageHeader, ProgressBar, SectionTitle } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import type { CandidateProfile } from '../../types';
import { formatDate } from '../../utils/format';

export default function CandidateSettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<CandidateProfile | null>(null);

  useEffect(() => {
    api.get<CandidateProfile>('/api/candidates/me/profile').then(setProfile).catch(() => undefined);
  }, []);

  const signOut = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader eyebrow="Candidate workspace" title="Settings" description="Review your account, privacy status and local demo information. Profile details are edited on the My Profile page." />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <SectionTitle title="Account" description="Your login identity and role." />
          <div className="space-y-3 text-sm">
            {[
              ['Full name', user?.full_name || 'Not set'],
              ['Email address', user?.email || '—'],
              ['Role', 'Candidate'],
              ['Candidate public ID', user?.public_id || '—'],
              ['Member since', formatDate(user?.created_at)],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.05] pb-3 last:border-0 last:pb-0">
                <span className="text-slate-400">{label}</span>
                <span className="font-medium text-white">{value}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/candidate/profile" className="btn-secondary"><UserRound size={15} /> Edit profile</Link>
            <Button variant="danger" icon={<LogOut size={15} />} onClick={signOut}>Sign out</Button>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <SectionTitle title="Visibility and privacy" description="You control what is shared and with whom." />
          <div className="space-y-3">
            <div className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-300"><ShieldCheck size={17} /></span>
              <div>
                <p className="text-sm font-semibold text-white">Blind recruiter view</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">Always on. Recruiters see an anonymous ID, skills, evidence and score. Your name, college, contact details, links and documents stay hidden until an administrator approves a reveal request.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-300"><BadgeCheck size={17} /></span>
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white">Public Skill Passport</p>
                  <Badge tone={profile?.public_sharing ? 'emerald' : 'slate'}>{profile?.public_sharing ? 'Sharing enabled' : 'Sharing disabled'}</Badge>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">Off by default. You can enable or disable it at any time. Disabling makes the old public link stop working.</p>
                <Link to="/candidate/passport" className="link mt-2 inline-block text-xs">Manage passport sharing</Link>
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <SectionTitle title="Profile strength" description="A complete profile helps recruiters understand your evidence without seeing your identity." />
          {profile ? (
            <>
              <div className="flex items-end justify-between"><p className="text-3xl font-extrabold text-white">{profile.completion}%</p><span className="text-xs text-slate-500">complete</span></div>
              <ProgressBar value={profile.completion} tone={profile.completion >= 80 ? 'emerald' : 'violet'} className="mt-3" />
              <p className="mt-3 text-xs leading-relaxed text-slate-400">{profile.has_resume ? 'Resume uploaded.' : 'No resume uploaded yet.'} {profile.technical_skills.length} technical skill(s), {profile.soft_skills.length} soft skill(s).</p>
              <Link to="/candidate/profile" className="btn-secondary mt-4">Open My Profile</Link>
            </>
          ) : (
            <p className="text-sm text-slate-500">Loading profile summary...</p>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <SectionTitle title="Notifications and AI" description="How updates and local analysis work." />
          <div className="space-y-3">
            <div className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-300"><Bell size={17} /></span>
              <div>
                <p className="text-sm font-semibold text-white">In-app notifications</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">Verification decisions, shortlist updates, reveal requests and profile changes appear in your inbox. Use the bell in the top bar to see unread items.</p>
                <Link to="/candidate/notifications" className="link mt-2 inline-block text-xs">Open notifications</Link>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-300"><BrainCircuit size={17} /></span>
              <div>
                <p className="text-sm font-semibold text-white">Local AI analysis</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">Rule-based skill extraction runs on your machine. It needs no paid API key. AI only labels and summarises evidence; it never makes hiring decisions.</p>
                <Link to="/candidate/ai" className="link mt-2 inline-block text-xs">Review AI Skill Analysis</Link>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-300"><KeyRound size={17} /></span>
              <div>
                <p className="text-sm font-semibold text-white">Security</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">Passwords are stored as salted PBKDF2 hashes. Login uses signed JWT tokens that expire automatically. For this local demo, keep your demo password private.</p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </motion.div>
  );
}
