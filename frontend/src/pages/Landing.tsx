import { motion } from 'framer-motion';
import {
  ArrowRight,
  BadgeCheck,
  BrainCircuit,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronRight,
  EyeOff,
  FileCheck2,
  FolderKanban,
  Gauge,
  Github,
  GraduationCap,
  LockKeyhole,
  Scale,
  ShieldCheck,
  Sparkles,
  Target,
  UserCheck,
  UsersRound,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Logo, ScoreRing, SourceBadge, StatusBadge } from '../components/ui';

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-80px' },
  transition: { duration: 0.55, ease: 'easeOut' },
};

const NAV_LINKS = [
  ['Problem', '#problem'],
  ['How it works', '#how-it-works'],
  ['Candidates', '#candidates'],
  ['Recruiters', '#recruiters'],
  ['Features', '#features'],
  ['Trust', '#trust'],
];

const STEPS = [
  {
    icon: FolderKanban,
    step: '01',
    title: 'Show your work',
    text: 'Add projects, hackathons, internships, certifications, research and GitHub repositories. Attach documents or links as proof.',
  },
  {
    icon: BrainCircuit,
    step: '02',
    title: 'AI maps your evidence',
    text: 'A local, deterministic engine extracts skills only from what you supplied. Every skill stays labelled Self-Reported or AI-Inferred.',
  },
  {
    icon: FileCheck2,
    step: '03',
    title: 'Humans verify',
    text: 'Administrators review documents and decide what becomes Admin-Verified. No AI makes hiring or verification decisions.',
  },
  {
    icon: EyeOff,
    step: '04',
    title: 'Get discovered blindly',
    text: 'Recruiters compare anonymous IDs, evidence and explainable scores. Your identity stays hidden unless an administrator approves a reveal.',
  },
];

const CANDIDATE_BENEFITS = [
  'Turn class projects and self-learning into structured proof of skill.',
  'See exactly which skills are backed by evidence and which are only claimed.',
  'Know your gaps for real jobs and what to build next.',
  'Share a Skill Passport you control, with public sharing off by default.',
  'Get discovered for what you can do, not where you studied.',
];

const RECRUITER_BENEFITS = [
  'Review anonymised candidates with no name, college, photo or contact bias.',
  'See evidence-linked skills with clear source labels and confidence.',
  'Compare candidates side by side on skills, evidence depth and score breakdowns.',
  'Request identity reveal only when there is a documented hiring reason.',
  'Shortlist, track stages and keep private notes in one workflow.',
];

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Evidence-first profiles',
    text: 'Nine evidence categories with documents, external links and three honest verification labels.',
  },
  {
    icon: Github,
    title: 'GitHub repository analysis',
    text: 'Public repository metadata, languages, README and structure analysed through the GitHub REST API.',
  },
  {
    icon: Gauge,
    title: 'Explainable Proof-of-Work score',
    text: 'A 0–100 score built from coverage, skill relevance, verification quality and project depth. Every point is explained.',
  },
  {
    icon: BadgeCheck,
    title: 'Skill Passport with PDF',
    text: 'A polished, downloadable passport with evidence links, verification labels and a consent-controlled public URL.',
  },
  {
    icon: Target,
    title: 'Skill gap analysis',
    text: 'Compare evidence-backed skills with real job requirements and get concrete project recommendations.',
  },
  {
    icon: EyeOff,
    title: 'Blind hiring by default',
    text: 'Anonymity is enforced in the API. Name, college, contact details and document links are removed before responses leave the server.',
  },
];

const TRUST_PRINCIPLES = [
  { icon: LockKeyhole, title: 'Private by default', text: 'Phone and email are never part of the passport. Public sharing is off until the candidate enables it.' },
  { icon: Scale, title: 'No automated hiring', text: 'Scores summarise evidence. They are not a verdict on ability and never auto-reject or auto-hire anyone.' },
  { icon: UserCheck, title: 'Humans verify', text: 'Only an administrator can mark evidence Admin-Verified. Every decision is written to an audit log.' },
  { icon: EyeOff, title: 'Reveal with approval', text: 'Recruiters must give a reason for each identity request. An administrator approves or rejects it.' },
  { icon: BrainCircuit, title: 'Honest AI labels', text: 'Rule-based extraction works offline. Optional Ollama only rephrases summaries and never invents skills.' },
];

export default function Landing() {
  return (
    <div className="relative overflow-hidden">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/75 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="SkillProof AI home">
            <Logo size={38} />
          </Link>
          <nav className="hidden items-center gap-7 lg:flex">
            {NAV_LINKS.map(([label, href]) => (
              <a key={href} href={href} className="text-sm font-medium text-slate-400 transition hover:text-white">
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login" className="btn-ghost hidden sm:inline-flex">
              Sign in
            </Link>
            <Link to="/register" className="btn-primary px-3.5 py-2 text-xs sm:px-4 sm:py-2.5 sm:text-sm">
              Get started <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative">
        <div className="absolute inset-0 bg-hero-glow" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:pb-28 lg:pt-24">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-3.5 py-1.5 text-xs font-semibold text-brand-200">
              <Sparkles size={14} /> Evidence-first blind hiring for graduates
            </span>
            <h1 className="mt-6 text-[42px] font-black leading-[1.04] tracking-tight text-white sm:text-6xl xl:text-[72px]">
              Hire the Work,
              <br />
              <span className="bg-gradient-to-r from-brand-300 via-brand-400 to-sky-300 bg-clip-text text-transparent">Not the Name.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
              SkillProof AI helps graduates prove what they can do and helps recruiters find them for their evidence — not their college, marks or surname.
            </p>
            <p className="mt-3 text-sm font-semibold tracking-wide text-brand-200/90">Proof over pedigree. Skills over college names. Evidence over claims.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="btn-primary px-5 py-3 text-sm sm:text-base">
                Build your Skill Passport <ArrowRight size={18} />
              </Link>
              <Link to="/register?role=recruiter" className="btn-secondary px-5 py-3 text-sm sm:text-base">
                <BriefcaseBusiness size={17} /> I'm hiring
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-400" /> Runs locally
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-400" /> No paid AI keys
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-400" /> Explainable scoring
              </span>
            </div>
          </motion.div>

          {/* Hero visual */}
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="relative mx-auto w-full max-w-[520px]"
          >
            <div className="absolute -inset-8 rounded-full bg-brand-600/20 blur-3xl" />
            <div className="relative rounded-3xl border border-white/10 bg-ink-850/90 p-5 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-300">Blind candidate view</p>
                  <p className="mt-1 font-mono text-sm font-bold text-white">CAND-7F3A9C</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                  <EyeOff size={12} /> Identity hidden
                </span>
              </div>

              <div className="mt-5 flex items-center gap-5 rounded-2xl border border-white/[0.06] bg-ink-900/70 p-4">
                <ScoreRing score={82.4} size={132} stroke={10} />
                <div className="min-w-0 flex-1 space-y-2.5">
                  {[
                    ['Evidence Coverage', 27, 30, 'violet'],
                    ['Skill Relevance', 26, 30, 'violet'],
                    ['Verification Quality', 18.5, 25, 'emerald'],
                    ['Project Depth', 12.5, 15, 'sky'],
                  ].map(([label, value, max, tone]) => (
                    <div key={String(label)}>
                      <div className="flex justify-between text-[11px]">
                        <span className="truncate text-slate-400">{label}</span>
                        <span className="font-semibold text-slate-200">{value}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                        <div
                          className={`h-full rounded-full ${tone === 'emerald' ? 'bg-emerald-400' : tone === 'sky' ? 'bg-sky-400' : 'bg-brand-400'}`}
                          style={{ width: `${(Number(value) / Number(max)) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {[
                  ['Python', 'ADMIN_VERIFIED'],
                  ['FastAPI', 'ADMIN_VERIFIED'],
                  ['React', 'AI_INFERRED'],
                  ['Docker', 'AI_INFERRED'],
                  ['SQL', 'SELF_REPORTED'],
                ].map(([skill, source]) => (
                  <span key={skill} className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1.5 text-[11px] font-medium text-slate-200">
                    {skill}
                    <span className={`h-1.5 w-1.5 rounded-full ${source === 'ADMIN_VERIFIED' ? 'bg-emerald-400' : source === 'AI_INFERRED' ? 'bg-sky-400' : 'bg-slate-500'}`} />
                  </span>
                ))}
              </div>

              <div className="mt-4 space-y-2.5">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-white">Campus lost-and-found web app</p>
                    <StatusBadge status="ADMIN_VERIFIED" />
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">Full-stack portal with React, FastAPI and PostgreSQL. 140 test listings in a class pilot.</p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-white">Public transport tracker hackathon</p>
                    <StatusBadge status="AI_INFERRED" />
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">36-hour prototype. Built the API for arrival estimates from sample GPS data.</p>
                </div>
              </div>
            </div>

            <motion.div
              animate={{ y: [0, -10, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -left-4 bottom-10 hidden rounded-2xl border border-emerald-500/25 bg-ink-850/95 px-4 py-3 shadow-card backdrop-blur sm:block"
            >
              <p className="flex items-center gap-2 text-xs font-bold text-white">
                <ShieldCheck size={15} className="text-emerald-400" /> Identity protected
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Reveal needs admin approval</p>
            </motion.div>
            <motion.div
              animate={{ y: [0, 10, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -right-3 top-8 hidden rounded-2xl border border-brand-500/25 bg-ink-850/95 px-4 py-3 shadow-card backdrop-blur sm:block"
            >
              <p className="flex items-center gap-2 text-xs font-bold text-white">
                <BrainCircuit size={15} className="text-brand-300" /> Every skill has a source
              </p>
              <div className="mt-1.5 flex gap-1.5">
                <SourceBadge source="ADMIN_VERIFIED" />
                <SourceBadge source="AI_INFERRED" />
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Problem */}
      <section id="problem" className="relative border-y border-white/[0.06] bg-ink-900/40 py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeUp} className="max-w-3xl">
            <p className="section-eyebrow">The problem is not talent. It is the filter.</p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              A college name is a shortcut. <span className="text-slate-500">It is a poor measure of ability.</span>
            </h2>
          </motion.div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                icon: GraduationCap,
                title: 'Pedigree hides potential',
                text: 'A talented graduate from a lesser-known college is often filtered out before anyone reads a single project. The brand of a campus crowds out the proof of work.',
              },
              {
                icon: FileCheck2,
                title: 'Resumes reward claims',
                text: '"Familiar with Python" and "shipped a tested API" look almost the same on paper. Recruiters have no quick way to tell evidence from assertion.',
              },
              {
                icon: BrainCircuit,
                title: 'AI can add new bias',
                text: 'An opaque model that scores people or auto-rejects them just hides the bias behind a number. Hiring needs transparent signals and human judgement.',
              },
            ].map((item, index) => {
              const Icon = item.icon;
              return (
                <motion.div key={item.title} {...fadeUp} transition={{ ...fadeUp.transition, delay: index * 0.08 }} className="card p-6">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-300">
                    <Icon size={20} />
                  </span>
                  <h3 className="mt-4 text-lg font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.text}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeUp} className="mx-auto max-w-3xl text-center">
            <p className="section-eyebrow">How it works</p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">From classroom work to credible proof in four steps.</h2>
            <p className="mt-4 text-base leading-relaxed text-slate-400">No pedigree filters. No black-box decisions. Just evidence, clearly labelled and reviewed by people.</p>
          </motion.div>
          <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <motion.div key={step.step} {...fadeUp} transition={{ ...fadeUp.transition, delay: index * 0.07 }} className="card card-hover relative p-6">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500/25 to-brand-500/5 text-brand-300 ring-1 ring-brand-500/25">
                      <Icon size={20} />
                    </span>
                    <span className="text-2xl font-black text-white/[0.08]">{step.step}</span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{step.text}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="pb-20 lg:pb-24">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <motion.div id="candidates" {...fadeUp} className="card relative overflow-hidden p-7 sm:p-9">
            <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-600/20 blur-3xl" />
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-brand-500/25 bg-brand-500/10 text-brand-300">
              <GraduationCap size={23} />
            </span>
            <p className="section-eyebrow mt-5">For candidates</p>
            <h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">Prove your skills, not your college.</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">Everything you have built deserves a fair review. SkillProof turns it into a passport you can share with confidence.</p>
            <ul className="mt-6 space-y-3">
              {CANDIDATE_BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-start gap-3 text-sm leading-relaxed text-slate-300">
                  <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-400" /> {benefit}
                </li>
              ))}
            </ul>
            <Link to="/register" className="btn-primary mt-7">
              Create your candidate account <ArrowRight size={16} />
            </Link>
          </motion.div>

          <motion.div id="recruiters" {...fadeUp} transition={{ ...fadeUp.transition, delay: 0.1 }} className="card relative overflow-hidden p-7 sm:p-9">
            <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-sky-600/15 blur-3xl" />
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-500/25 bg-sky-500/10 text-sky-300">
              <UsersRound size={23} />
            </span>
            <p className="section-eyebrow mt-5">For recruiters</p>
            <h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">Meet the evidence before the name.</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">Find early talent by looking at what they have actually built, with a workflow designed to reduce unconscious bias.</p>
            <ul className="mt-6 space-y-3">
              {RECRUITER_BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-start gap-3 text-sm leading-relaxed text-slate-300">
                  <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-400" /> {benefit}
                </li>
              ))}
            </ul>
            <Link to="/register?role=recruiter" className="btn-secondary mt-7">
              Create your recruiter account <ArrowRight size={16} />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-y border-white/[0.06] bg-ink-900/40 py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeUp} className="max-w-3xl">
            <p className="section-eyebrow">Platform features</p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">A complete evidence workflow, not a resume keyword scanner.</h2>
          </motion.div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <motion.div key={feature.title} {...fadeUp} transition={{ ...fadeUp.transition, delay: index * 0.06 }} className="card card-hover p-6">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-brand-300">
                    <Icon size={20} />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-white">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{feature.text}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Trust */}
      <section id="trust" className="py-20 lg:py-24">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
          <motion.div {...fadeUp}>
            <p className="section-eyebrow">Trust and privacy principles</p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Built so that trust is earned, not assumed.</h2>
            <p className="mt-4 text-base leading-relaxed text-slate-400">
              Blind hiring only works if anonymity is real. That is why candidate privacy is enforced in the backend API, not hidden with CSS. Identity details never enter a recruiter response until an administrator approves a specific reveal request.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {['API-level anonymity', 'Consent-based public passport', 'Full audit trail', 'No auto-rejection'].map((item) => (
                <span key={item} className="chip border-brand-500/20 bg-brand-500/[0.07] text-brand-200">
                  <ShieldCheck size={12} /> {item}
                </span>
              ))}
            </div>
          </motion.div>
          <div className="grid gap-4 sm:grid-cols-2">
            {TRUST_PRINCIPLES.map((principle, index) => {
              const Icon = principle.icon;
              return (
                <motion.div key={principle.title} {...fadeUp} transition={{ ...fadeUp.transition, delay: index * 0.06 }} className={`card p-5 ${index === 4 ? 'sm:col-span-2' : ''}`}>
                  <div className="flex items-start gap-3.5">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-300">
                      <Icon size={18} />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-white">{principle.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-400">{principle.text}</p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="pb-20 lg:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeUp} className="relative overflow-hidden rounded-3xl border border-brand-500/25 bg-gradient-to-br from-brand-700/40 via-ink-800 to-ink-850 px-6 py-12 text-center shadow-glow sm:px-12 sm:py-16">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_90%_at_50%_0%,rgba(167,139,250,0.25),transparent_70%)]" />
            <div className="relative">
              <p className="section-eyebrow">Start with your work</p>
              <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                The best candidate for the role may not have the loudest college name.
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                Give every graduate a fair way to show evidence. Give every recruiter a clearer way to see it.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link to="/register" className="btn-primary px-5 py-3">
                  Create your free account <ArrowRight size={17} />
                </Link>
                <Link to="/login" className="btn-secondary px-5 py-3">
                  Explore the local demo <ChevronRight size={17} />
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] bg-ink-900/50">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.3fr_1fr_1fr] lg:px-8">
          <div>
            <Logo size={38} />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              An evidence-first, blind-hiring platform for graduates and early-talent teams. Proof over pedigree. Skills over college names. Evidence over claims.
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Platform</p>
            <div className="mt-3 space-y-2 text-sm text-slate-400">
              <Link to="/register" className="block transition hover:text-white">For candidates</Link>
              <Link to="/register?role=recruiter" className="block transition hover:text-white">For recruiters</Link>
              <Link to="/login" className="block transition hover:text-white">Sign in</Link>
              <a href="/docs" target="_blank" rel="noreferrer" className="block transition hover:text-white">API documentation</a>
            </div>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Principles</p>
            <div className="mt-3 space-y-2 text-sm text-slate-400">
              <p>AI assists. Humans decide.</p>
              <p>Evidence is labelled, never assumed.</p>
              <p>Identity is revealed only with approval.</p>
            </div>
          </div>
        </div>
        <div className="border-t border-white/[0.06] px-4 py-5 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} SkillProof AI · Hire the Work, Not the Name. · Local-first demo application.
        </div>
      </footer>
    </div>
  );
}
