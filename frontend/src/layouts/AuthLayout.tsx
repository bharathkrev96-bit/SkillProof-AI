import { motion } from 'framer-motion';
import { BadgeCheck, BrainCircuit, LockKeyhole, ShieldCheck } from 'lucide-react';
import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/ui';

const POINTS = [
  { icon: ShieldCheck, title: 'Blind by default', text: 'Recruiters see evidence and skills first. Identity needs admin approval.' },
  { icon: BrainCircuit, title: 'Explainable AI signals', text: 'Every extracted skill shows its source and linked evidence.' },
  { icon: BadgeCheck, title: 'Human verification', text: 'Only administrators can mark evidence as Admin-Verified.' },
];

export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      <aside className="relative hidden w-[46%] flex-col justify-between overflow-hidden border-r border-white/[0.07] bg-ink-900/70 p-10 lg:flex xl:p-14">
        <div className="absolute inset-0 bg-hero-glow" />
        <div className="relative">
          <Link to="/">
            <Logo size={40} />
          </Link>
        </div>
        <div className="relative max-w-lg">
          <p className="section-eyebrow mb-4">Proof over pedigree</p>
          <h2 className="text-4xl font-extrabold leading-[1.12] tracking-tight text-white">
            Your work should speak <span className="bg-gradient-to-r from-brand-300 to-sky-300 bg-clip-text text-transparent">before your name.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-400">
            SkillProof AI turns projects, repositories and achievements into a transparent, evidence-linked Skill Passport.
          </p>
          <div className="mt-9 space-y-4">
            {POINTS.map((point) => {
              const Icon = point.icon;
              return (
                <div key={point.title} className="flex items-start gap-3.5">
                  <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand-500/25 bg-brand-500/10 text-brand-300">
                    <Icon size={17} />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{point.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-slate-400">{point.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <p className="relative flex items-center gap-2 text-xs text-slate-500">
          <LockKeyhole size={13} /> Local-first demo. Passwords are hashed. No paid AI keys are required.
        </p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Link to="/">
              <Logo size={40} />
            </Link>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">{subtitle}</p>
          <div className="mt-7">{children}</div>
          <div className="mt-6 text-center text-sm text-slate-400">{footer}</div>
        </motion.div>
      </main>
    </div>
  );
}
