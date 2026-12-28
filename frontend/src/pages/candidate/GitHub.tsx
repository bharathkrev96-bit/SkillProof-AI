import { motion } from 'framer-motion';
import { AlertTriangle, ExternalLink, FileCode2, FolderTree, GitFork, Github, Search, Star, Trash2 } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, CardSkeleton, ConfirmDialog, EmptyState, ErrorBanner, InfoNote, Input, PageHeader } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import type { GitHubAnalysis } from '../../types';
import { formatDate } from '../../utils/format';

const LANGUAGE_COLORS = ['bg-brand-400', 'bg-sky-400', 'bg-emerald-400', 'bg-amber-400', 'bg-rose-400', 'bg-teal-400', 'bg-indigo-400'];

export default function CandidateGitHubPage() {
  const { toast } = useToast();
  const [repos, setRepos] = useState<GitHubAnalysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [urlError, setUrlError] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<GitHubAnalysis | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRepos(await api.get<GitHubAnalysis[]>('/api/github'));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const analyze = async (event: FormEvent) => {
    event.preventDefault();
    setUrlError('');
    const value = repoUrl.trim();
    if (!/^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+/i.test(value)) {
      setUrlError('Enter a public repository URL such as https://github.com/owner/repository.');
      return;
    }
    setAnalyzing(true);
    try {
      const result = await api.post<GitHubAnalysis>('/api/github/analyze', { repo_url: value });
      toast(`${result.owner}/${result.repo_name} analysed. ${result.inferred_skills.length} skill(s) inferred and saved as AI-Inferred evidence.`, 'success', 'Repository analysed');
      setRepoUrl('');
      await load();
    } catch (err) {
      const message = formatApiError(err);
      setUrlError(message);
      toast(message, 'error', 'GitHub analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/api/github/${pendingDelete.id}`);
      toast('Repository analysis and its linked evidence were removed.', 'info', 'GitHub analysis removed');
      setPendingDelete(null);
      await load();
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not remove analysis');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader
        eyebrow="Candidate workspace"
        title="GitHub Analysis"
        description="Paste a public GitHub repository URL. The backend reads public metadata, languages, README and root structure through the GitHub REST API."
      />

      <Card className="mb-5 p-5 sm:p-6">
        <form onSubmit={analyze} className="flex flex-col gap-3 sm:flex-row sm:items-start" noValidate>
          <div className="flex-1">
            <label className="label" htmlFor="repo-url">Public GitHub repository URL</label>
            <div className="relative">
              <Github size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <Input id="repo-url" value={repoUrl} onChange={(event) => setRepoUrl(event.target.value)} placeholder="https://github.com/owner/repository" className="pl-10" disabled={analyzing} />
            </div>
          </div>
          <Button type="submit" loading={analyzing} icon={<Search size={16} />} className="sm:mt-[26px]">
            {analyzing ? 'Analysing...' : 'Analyse repository'}
          </Button>
        </form>
        {urlError && <div className="mt-3"><ErrorBanner message={urlError} /></div>}
        <div className="mt-4">
          <InfoNote tone="amber">
            This module analyses public repository data only. It never claims that submitting a repository proves authorship, ownership or your exact role. Skills from GitHub are labelled <strong>AI-Inferred</strong>, not verified.
          </InfoNote>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-4"><CardSkeleton lines={6} /><CardSkeleton lines={5} /></div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : repos.length === 0 ? (
        <EmptyState icon={Github} title="No repositories analysed yet" description="Try a public repository with a README. Analysis saves the repository profile and creates AI-Inferred evidence on your account." />
      ) : (
        <div className="space-y-5">
          {repos.map((repo) => {
            const languageEntries = Object.entries(repo.languages || {});
            const languageTotal = languageEntries.reduce((sum, [, bytes]) => sum + Number(bytes), 0) || 1;
            return (
              <Card key={repo.id} className="overflow-hidden">
                <div className="border-b border-white/[0.06] p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="sky"><Github size={12} /> Repository analysis</Badge>
                        <Badge tone="slate">Default branch: {repo.default_branch || 'unknown'}</Badge>
                      </div>
                      <h2 className="mt-2.5 break-words text-xl font-extrabold tracking-tight text-white">
                        {repo.owner}<span className="text-slate-500">/</span>{repo.repo_name}
                      </h2>
                      <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-400">{repo.description || 'No repository description was provided.'}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a href={repo.html_url} target="_blank" rel="noreferrer" className="btn-secondary !px-3 !py-2 text-xs">
                        <ExternalLink size={14} /> Open on GitHub
                      </a>
                      <Button variant="danger" size="sm" icon={<Trash2 size={14} />} onClick={() => setPendingDelete(repo)}>Remove</Button>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="chip"><Star size={12} className="text-amber-300" /> {repo.stars} stars</span>
                    <span className="chip"><GitFork size={12} className="text-sky-300" /> {repo.forks} forks</span>
                    <span className="chip"><FileCode2 size={12} className="text-brand-300" /> {languageEntries.length} language{languageEntries.length === 1 ? '' : 's'}</span>
                    <span className="chip">Analysed {formatDate(repo.analyzed_at, true)}</span>
                  </div>
                </div>

                <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-2">
                  <div className="space-y-5">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Programming languages</p>
                      {languageEntries.length === 0 ? (
                        <p className="mt-2 text-sm leading-relaxed text-slate-500">GitHub reports no programming languages for this repository. Analysis continues with metadata, README and file names.</p>
                      ) : (
                        <>
                          <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
                            {languageEntries.map(([language, bytes], index) => (
                              <div key={language} className={LANGUAGE_COLORS[index % LANGUAGE_COLORS.length]} style={{ width: `${(Number(bytes) / languageTotal) * 100}%` }} title={language} />
                            ))}
                          </div>
                          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                            {languageEntries.map(([language, bytes], index) => (
                              <span key={language} className="inline-flex items-center gap-2 text-xs text-slate-300">
                                <span className={`h-2 w-2 rounded-full ${LANGUAGE_COLORS[index % LANGUAGE_COLORS.length]}`} />
                                {language} <span className="text-slate-500">{((Number(bytes) / languageTotal) * 100).toFixed(1)}%</span>
                              </span>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Potential skills demonstrated (AI-Inferred)</p>
                      {repo.inferred_skills.length === 0 ? (
                        <p className="mt-2 text-sm text-slate-500">No known skills were detected from the available metadata, README and languages.</p>
                      ) : (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {repo.inferred_skills.map((skill) => (
                            <span key={skill} className="rounded-lg border border-sky-500/25 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-200">{skill}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    {repo.technologies.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Technologies detected</p>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">{repo.technologies.slice(0, 25).map((tech) => <span key={tech} className="chip">{tech}</span>)}</div>
                      </div>
                    )}
                    {repo.structure.length > 0 && (
                      <div>
                        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500"><FolderTree size={13} /> Root structure ({repo.structure.length})</p>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {repo.structure.slice(0, 24).map((entry) => (
                            <span key={entry} className="rounded-md border border-white/[0.07] bg-ink-900/70 px-2 py-1 font-mono text-[11px] text-slate-300">{entry}</span>
                          ))}
                          {repo.structure.length > 24 && <span className="chip">+{repo.structure.length - 24} more</span>}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">README excerpt</p>
                      {repo.readme_excerpt ? (
                        <pre className="mt-2 max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-white/[0.06] bg-ink-950/70 p-4 font-sans text-xs leading-relaxed text-slate-300">{repo.readme_excerpt}</pre>
                      ) : (
                        <p className="mt-2 rounded-xl border border-dashed border-white/10 p-4 text-sm text-slate-500">No README was found, so README text is not part of this analysis.</p>
                      )}
                    </div>
                    <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-3.5 py-3 text-xs leading-relaxed text-amber-100/90">
                      <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                      <p>{repo.analysis_note}</p>
                    </div>
                    {repo.evidence_id && (
                      <Link to="/candidate/evidence" className="link inline-flex items-center gap-1.5 text-xs">View linked evidence record #{repo.evidence_id} <ExternalLink size={12} /></Link>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => !deleting && setPendingDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Remove this GitHub analysis?"
        message={pendingDelete ? `${pendingDelete.owner}/${pendingDelete.repo_name}, its inferred skills and the linked evidence record will be removed. Your score and AI analysis will be recalculated.` : ''}
        confirmLabel="Remove analysis"
      />
    </motion.div>
  );
}
