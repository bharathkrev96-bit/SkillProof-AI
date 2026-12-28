import { motion } from 'framer-motion';
import { BrainCircuit, FileText, FolderKanban, Github, Lightbulb, RefreshCw, Sparkles, Tag } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card, CardSkeleton, EmptyState, ErrorBanner, InfoNote, PageHeader, ProgressBar, SectionTitle, SourceBadge, StatCard, StatusBadge } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import type { AIAnalysis } from '../../types';
import { formatDate } from '../../utils/format';

export default function CandidateAISkillsPage() {
  const { toast } = useToast();
  const [analysis, setAnalysis] = useState<AIAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setAnalysis(await api.get<AIAnalysis>('/api/ai/analysis'));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      const data = await api.post<AIAnalysis>('/api/ai/analyze');
      setAnalysis(data);
      toast(`Analysis refreshed. ${data.total_skills} skill(s) found across your inputs.`, 'success', 'AI analysis updated');
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not refresh analysis');
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Candidate workspace" title="AI Skill Analysis" description="Loading grounded skill analysis..." />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <CardSkeleton key={index} lines={2} />)}</div>
        <CardSkeleton lines={6} />
      </div>
    );
  }
  if (error || !analysis) {
    return (
      <div>
        <PageHeader eyebrow="Candidate workspace" title="AI Skill Analysis" />
        <ErrorBanner message={error || 'Analysis could not be loaded.'} onRetry={load} />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <PageHeader
        eyebrow="Candidate workspace"
        title="AI Skill Analysis"
        description="Grounded skill extraction from your profile, evidence descriptions, GitHub analyses and resume text. No external AI key is required."
        actions={<Button variant="secondary" loading={refreshing} icon={<RefreshCw size={15} />} onClick={refresh}>Refresh analysis</Button>}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="violet"><Sparkles size={12} /> Engine: {analysis.engine}</Badge>
        <Badge tone="slate">Last run {formatDate(analysis.generated_at, true)}</Badge>
        {analysis.inputs.ollama_enabled && <Badge tone="sky">Ollama summaries {analysis.inputs.ollama_used ? 'applied' : 'not applied'}</Badge>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Extracted skills" value={analysis.total_skills} icon={BrainCircuit} hint={`Across ${Object.keys(analysis.categorized).length} categories`} tone="violet" />
        <StatCard label="Evidence records" value={analysis.inputs.evidence_records} icon={FolderKanban} hint="Descriptions and explicit skills analysed" tone="sky" />
        <StatCard label="GitHub repositories" value={analysis.inputs.github_repositories} icon={Github} hint="Public metadata and READMEs analysed" tone="emerald" />
        <StatCard label="Resume text" value={analysis.inputs.resume_text_available ? 'Available' : 'Not available'} icon={FileText} hint={analysis.inputs.resume_text_available ? `${analysis.inputs.resume_characters.toLocaleString()} characters read` : 'Upload a readable resume to include it'} tone="amber" />
      </div>

      <InfoNote>
        <strong>How extraction works:</strong> the local rule engine matches known skill names and aliases only. If a skill is not present in your inputs, it is not produced. Self-Reported means you listed it. AI-Inferred means it was found in your evidence, repository or resume text. Admin-Verified means an administrator approved evidence that supports it.
        {analysis.inputs.ollama_enabled && ' Optional Ollama is enabled only to rephrase project summaries; it never adds skills.'}
      </InfoNote>

      {Object.keys(analysis.categorized).length > 0 && (
        <Card className="p-5 sm:p-6">
          <SectionTitle title="Skill categories" description="Counts are computed from extracted skills only." />
          <div className="flex flex-wrap gap-2">
            {Object.entries(analysis.categorized).map(([category, count]) => (
              <span key={category} className="inline-flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-xs text-slate-300">
                <Tag size={13} className="text-brand-300" /> {category}<span className="rounded-md bg-brand-500/15 px-1.5 py-0.5 text-[11px] font-bold text-brand-200">{count}</span>
              </span>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.45fr_0.85fr]">
        <Card className="p-5 sm:p-6">
          <SectionTitle title="Extracted skills" description="Each skill shows its strongest source label, confidence and linked evidence." />
          {analysis.extracted_skills.length === 0 ? (
            <EmptyState icon={BrainCircuit} title="No skills extracted yet" description="Add technical skills to your profile, write specific evidence descriptions or analyse a GitHub repository." compact />
          ) : (
            <div className="space-y-2.5">
              {analysis.extracted_skills.map((skill) => (
                <div key={skill.name} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><p className="text-sm font-bold text-white">{skill.name}</p><SourceBadge source={skill.source} /></div>
                      <p className="mt-1 text-[11px] text-slate-500">{skill.category}</p>
                    </div>
                    <div className="w-full max-w-[160px] shrink-0">
                      <div className="mb-1 flex justify-between text-[11px] text-slate-500"><span>Evidence strength</span><span className="font-semibold text-slate-300">{Math.round(skill.confidence)}%</span></div>
                      <ProgressBar value={skill.confidence} tone={skill.source === 'ADMIN_VERIFIED' ? 'emerald' : skill.source === 'AI_INFERRED' ? 'sky' : 'violet'} />
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {skill.evidence_titles.length > 0 ? skill.evidence_titles.map((title) => <span key={title} className="chip !text-[10px]">Evidence: {title}</span>) : <span className="text-[11px] text-slate-500">Not linked to evidence yet — listed on profile or resume only.</span>}
                    {skill.repo_ids.length > 0 && <span className="chip !border-sky-500/25 !bg-sky-500/10 !text-[10px] !text-sky-200"><Github size={10} /> {skill.repo_ids.length} repo source{skill.repo_ids.length === 1 ? '' : 's'}</span>}
                    {skill.sources.length > 1 && <span className="chip !text-[10px]">Sources: {skill.sources.map((source) => source.replace('_', ' ').toLowerCase()).join(', ')}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <SectionTitle title="Skill recommendations" description="Generated from gaps in your actual inputs." />
            {analysis.recommendations.length === 0 ? <p className="text-sm text-slate-400">No immediate recommendations. Keep your evidence current.</p> : (
              <ul className="space-y-3">
                {analysis.recommendations.map((recommendation, index) => (
                  <li key={index} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-300"><Lightbulb size={15} className="mt-0.5 shrink-0 text-amber-300" />{recommendation}</li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5 sm:p-6">
            <SectionTitle title="Analysis inputs" description="What the engine actually read." />
            <dl className="space-y-2.5 text-sm">
              {[
                ['Profile technical skills', analysis.inputs.profile_technical_skills],
                ['Profile soft skills', analysis.inputs.profile_soft_skills],
                ['Evidence records', analysis.inputs.evidence_records],
                ['GitHub repositories', analysis.inputs.github_repositories],
                ['Resume text available', analysis.inputs.resume_text_available ? 'Yes' : 'No'],
              ].map(([label, value]) => (
                <div key={String(label)} className="flex items-center justify-between gap-3 border-b border-white/[0.05] pb-2.5 last:border-0 last:pb-0"><dt className="text-slate-400">{label}</dt><dd className="font-semibold text-white">{value}</dd></div>
              ))}
            </dl>
          </Card>
        </div>
      </div>

      <Card className="p-5 sm:p-6">
        <SectionTitle title="Project summaries" description="Short summaries built from your evidence descriptions and repository metadata." />
        {analysis.project_summaries.length === 0 ? (
          <EmptyState icon={FolderKanban} title="No projects to summarise yet" description="Add evidence or analyse a GitHub repository to see project summaries here." compact />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {analysis.project_summaries.map((project, index) => (
              <div key={`${project.title}-${index}`} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><p className="text-sm font-bold text-white">{project.title}</p><p className="mt-0.5 text-[11px] text-slate-500">{project.category}</p></div>
                  <StatusBadge status={project.verification_status} />
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{project.summary}</p>
                {project.skills.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{project.skills.slice(0, 12).map((skill) => <span key={skill} className="chip !text-[10px]">{skill}</span>)}</div>}
              </div>
            ))}
          </div>
        )}
      </Card>
    </motion.div>
  );
}
