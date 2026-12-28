import { Award, BadgeCheck, CalendarDays, ExternalLink, Github, Globe, Linkedin, MapPin, ShieldCheck } from 'lucide-react';
import type { PassportSnapshot } from '../types';
import { formatDate, SOURCE_LABEL, titleCase } from '../utils/format';
import { Card, ProgressBar, ScoreRing, SourceBadge, StatusBadge } from './ui';

const COMPONENTS: Array<{ key: 'evidence_coverage' | 'skill_relevance' | 'verification_quality' | 'project_depth'; weightKey: string; label: string }> = [
  { key: 'evidence_coverage', weightKey: 'evidence_coverage', label: 'Evidence Coverage' },
  { key: 'skill_relevance', weightKey: 'skill_relevance', label: 'Skill Relevance' },
  { key: 'verification_quality', weightKey: 'verification_quality', label: 'Verification Quality' },
  { key: 'project_depth', weightKey: 'project_depth', label: 'Project Depth' },
];

export default function PassportView({
  snapshot,
  passportNumber,
  issuedAt,
  compactHeader = false,
}: {
  snapshot: PassportSnapshot;
  passportNumber?: string | null;
  issuedAt?: string | null;
  compactHeader?: boolean;
}) {
  const profile = snapshot.profile;
  const score = snapshot.score;
  const verification = snapshot.verification_summary;

  return (
    <div className="overflow-hidden rounded-3xl border border-brand-500/25 bg-gradient-to-b from-ink-800 to-ink-900 shadow-glow">
      {/* Passport header */}
      <div className="relative border-b border-white/[0.07] bg-[radial-gradient(ellipse_80%_120%_at_0%_0%,rgba(124,58,237,0.3),transparent_65%)] px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-brand-300">
              <ShieldCheck size={14} /> SkillProof AI · Skill Passport
            </p>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">{profile.full_name || 'Unnamed candidate'}</h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-300">{profile.headline || 'No professional headline provided.'}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="chip font-mono !text-brand-200">{snapshot.public_id}</span>
              {(passportNumber || snapshot.passport_number) && (
                <span className="chip">
                  <BadgeCheck size={12} className="text-emerald-300" /> {passportNumber || snapshot.passport_number}
                </span>
              )}
              <span className="chip">
                <CalendarDays size={12} /> Issued {formatDate(issuedAt || snapshot.generated_at)}
              </span>
              {profile.location && (
                <span className="chip">
                  <MapPin size={12} /> {profile.location}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-col items-center rounded-2xl border border-white/10 bg-ink-950/50 p-3">
            <ScoreRing score={score.overall} size={compactHeader ? 132 : 150} stroke={10} />
            <p className="mt-1 text-[10px] uppercase tracking-wider text-slate-500">of 100 · evidence only</p>
          </div>
        </div>
      </div>

      <div className="space-y-6 px-5 py-6 sm:px-8 sm:py-7">
        {/* Profile summary */}
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-4 lg:col-span-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Career objective</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{profile.career_objective || 'No career objective provided.'}</p>
            <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Education</p>
            <p className="mt-1.5 text-sm text-slate-300">
              {[profile.degree, profile.department, profile.education, profile.graduation_year].filter(Boolean).join(' · ') || 'Not provided'}
            </p>
          </div>
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Portfolio links</p>
            <div className="mt-3 space-y-2.5 text-sm">
              {profile.github_url && (
                <a href={profile.github_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-slate-300 transition hover:text-brand-300">
                  <Github size={15} /> GitHub <ExternalLink size={12} className="ml-auto opacity-60" />
                </a>
              )}
              {profile.linkedin_url && (
                <a href={profile.linkedin_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-slate-300 transition hover:text-brand-300">
                  <Linkedin size={15} /> LinkedIn <ExternalLink size={12} className="ml-auto opacity-60" />
                </a>
              )}
              {profile.portfolio_url && (
                <a href={profile.portfolio_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-slate-300 transition hover:text-brand-300">
                  <Globe size={15} /> Portfolio <ExternalLink size={12} className="ml-auto opacity-60" />
                </a>
              )}
              {!profile.github_url && !profile.linkedin_url && !profile.portfolio_url && <p className="text-sm text-slate-500">No links provided.</p>}
            </div>
            <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Profile completion</p>
            <ProgressBar value={profile.profile_completion} className="mt-2" showLabel />
          </div>
        </div>

        {/* Score explanation */}
        <div>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <h3 className="flex items-center gap-2 text-base font-bold text-white">
              <Award size={17} className="text-brand-300" /> Proof-of-Work Score Breakdown
            </h3>
            <span className="text-xs text-slate-500">Calculated from evidence only</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {COMPONENTS.map((component) => (
              <div key={component.key} className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-400">{component.label}</p>
                  <p className="text-sm font-bold text-white">
                    {Number((score as unknown as Record<string, number>)[component.key] ?? 0).toFixed(1)}
                    <span className="text-xs font-medium text-slate-500"> / {Math.round(score.weights?.[component.weightKey] ?? 0)}</span>
                  </p>
                </div>
                <ProgressBar
                  value={(score as unknown as Record<string, number>)[component.key] ?? 0}
                  max={Math.max(1, score.weights?.[component.weightKey] ?? 100)}
                  tone={component.key === 'verification_quality' ? 'emerald' : component.key === 'project_depth' ? 'sky' : 'violet'}
                  className="mt-3"
                />
              </div>
            ))}
          </div>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Why this score</p>
              <ul className="mt-2.5 space-y-2">
                {score.reasons.slice(0, 5).map((reason, index) => (
                  <li key={index} className="flex items-start gap-2 text-xs leading-relaxed text-slate-300">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                    {reason}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Verification summary</p>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <p className="text-2xl font-extrabold text-white">{verification.evidence_total}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Evidence items</p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-emerald-300">{verification.admin_verified}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Admin-verified</p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-sky-300">{verification.ai_inferred}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">AI-inferred</p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-slate-300">{verification.self_reported}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Self-reported</p>
                </div>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
                Admin-Verified means an administrator reviewed the submitted evidence. It is not a guarantee of employment history.
              </p>
            </div>
          </div>
        </div>

        {/* Skills */}
        <div>
          <h3 className="mb-3 text-base font-bold text-white">Demonstrated Skills</h3>
          {snapshot.skills.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 p-5 text-sm text-slate-500">No skills have been extracted yet.</p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {snapshot.skills.map((skill) => (
                <div key={skill.name} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{skill.name}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">{skill.category}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <SourceBadge source={skill.source} />
                    <span className="text-[10px] text-slate-500">{Math.round(skill.confidence)}% evidence strength</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Evidence */}
        <div>
          <h3 className="mb-3 text-base font-bold text-white">Evidence Portfolio</h3>
          {snapshot.evidence.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 p-5 text-sm text-slate-500">No evidence records submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {snapshot.evidence.map((item) => (
                <div key={item.id} className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-white">{item.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.category}
                        {item.date ? ` · ${formatDate(item.date)}` : ''}
                        {item.document_count > 0 ? ` · ${item.document_count} document${item.document_count > 1 ? 's' : ''}` : ''}
                      </p>
                    </div>
                    <StatusBadge status={item.verification_status} />
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{item.description}</p>
                  {item.skills.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {item.skills.map((skill) => (
                        <span key={skill} className="chip">
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                  {item.external_url && (
                    <a href={item.external_url} target="_blank" rel="noreferrer" className="link mt-3 inline-flex items-center gap-1.5 text-xs">
                      View supporting link <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Repositories */}
        {snapshot.repositories.length > 0 && (
          <div>
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-white">
              <Github size={17} /> GitHub Repository Analysis
            </h3>
            <div className="space-y-3">
              {snapshot.repositories.map((repo) => (
                <div key={`${repo.owner}/${repo.repo_name}`} className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-white">
                      {repo.owner}/{repo.repo_name}
                    </p>
                    <span className="chip">AI-Inferred · {repo.stars} star{repo.stars === 1 ? '' : 's'}</span>
                  </div>
                  {repo.description && <p className="mt-1.5 text-sm text-slate-300">{repo.description}</p>}
                  <p className="mt-2 text-xs text-slate-500">
                    Languages: {Object.keys(repo.languages || {}).join(', ') || 'none reported'} · Inferred skills:{' '}
                    {repo.inferred_skills.join(', ') || 'none detected'}
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                    Analysed from public metadata, README and languages. This does not confirm authorship or the candidate's role.
                  </p>
                  {repo.html_url && (
                    <a href={repo.html_url} target="_blank" rel="noreferrer" className="link mt-2 inline-flex items-center gap-1.5 text-xs">
                      Open public repository <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="rounded-2xl border border-brand-500/15 bg-brand-500/[0.05] p-4">
          <p className="text-xs leading-relaxed text-slate-400">{snapshot.disclaimer}</p>
          <p className="mt-2 text-[11px] text-slate-500">
            SkillProof AI · Proof over pedigree. Skills over college names. Evidence over claims. · Labels:{' '}
            {Object.values(SOURCE_LABEL).join(' / ')} · {titleCase('Hire the Work, Not the Name.')}
          </p>
        </div>
      </div>
    </div>
  );
}
