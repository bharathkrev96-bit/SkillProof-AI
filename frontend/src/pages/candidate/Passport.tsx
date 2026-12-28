import { motion } from 'framer-motion';
import { BadgeCheck, Check, Copy, Download, ExternalLink, FileText, Link2, Loader2, RefreshCw, Share2, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import PassportView from '../../components/PassportView';
import { Badge, Button, Card, CardSkeleton, ErrorBanner, InfoNote, PageHeader } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import type { Passport } from '../../types';
import { formatDate } from '../../utils/format';

export default function CandidatePassportPage() {
  const { toast } = useToast();
  const [passport, setPassport] = useState<Passport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setPassport(await api.get<Passport>('/api/passport/me'));
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const generate = async () => {
    setGenerating(true);
    try {
      const data = await api.post<Passport>('/api/passport/generate');
      setPassport(data);
      toast('Your Skill Passport PDF was generated from your latest evidence. Public sharing stays off until you enable it.', 'success', 'Passport ready');
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not generate passport');
    } finally {
      setGenerating(false);
    }
  };

  const download = async () => {
    if (!passport) return;
    setDownloading(true);
    try {
      await api.download('/api/passport/pdf', `SkillProof-Passport-${passport.snapshot.public_id}.pdf`);
      toast('Passport PDF downloaded.', 'success');
    } catch (err) {
      toast(formatApiError(err), 'error', 'Download failed');
    } finally {
      setDownloading(false);
    }
  };

  const toggleSharing = async () => {
    if (!passport) return;
    const next = !passport.public_sharing;
    if (next && !window.confirm('Enable public sharing? Anyone with the private link can then view your name, profile, skills and evidence. You can disable it at any time.')) return;
    setSharing(true);
    try {
      const data = await api.put<Passport>('/api/passport/sharing', { public_sharing: next });
      setPassport(data);
      toast(next ? 'Public sharing enabled. Copy the private link to share your passport.' : 'Public sharing disabled. The old public link no longer works.', 'success', 'Sharing updated');
    } catch (err) {
      toast(formatApiError(err), 'error', 'Could not update sharing');
    } finally {
      setSharing(false);
    }
  };

  const copyLink = async () => {
    if (!passport?.public_url) return;
    try {
      await navigator.clipboard.writeText(passport.public_url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      toast('Public passport link copied to clipboard.', 'success');
    } catch {
      toast('Could not access the clipboard. Select and copy the link manually.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Candidate workspace" title="Skill Passport" description="Loading your passport preview..." />
        <CardSkeleton lines={4} />
        <CardSkeleton lines={8} />
      </div>
    );
  }
  if (error || !passport) {
    return (
      <div>
        <PageHeader eyebrow="Candidate workspace" title="Skill Passport" />
        <ErrorBanner message={error || 'Passport could not be loaded.'} onRetry={load} />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader
        eyebrow="Candidate workspace"
        title="Skill Passport"
        description="A portable, evidence-backed summary of your verified profile and demonstrated skills. Preview it live, generate a PDF and control public sharing."
        actions={
          <>
            <Button variant="secondary" loading={generating} icon={<RefreshCw size={15} />} onClick={generate}>
              {passport.has_pdf ? 'Regenerate PDF' : 'Generate PDF'}
            </Button>
            <Button loading={downloading} icon={<Download size={16} />} onClick={download} disabled={!passport.has_pdf}>
              Download PDF
            </Button>
          </>
        }
      />

      <div className="mb-5 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-sm font-bold text-white"><BadgeCheck size={17} className="text-brand-300" /> Passport status</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">Preview always shows your latest data. The PDF uses the data at the moment you generate it.</p>
            </div>
            <Badge tone={passport.has_pdf ? 'emerald' : 'amber'}>{passport.has_pdf ? 'PDF generated' : 'PDF not generated'}</Badge>
          </div>
          <div className="mt-4 grid gap-2.5 text-sm sm:grid-cols-2">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Passport number</p>
              <p className="mt-1 font-mono text-xs font-semibold text-white">{passport.passport_number || 'Assigned on first generate'}</p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Issue date</p>
              <p className="mt-1 text-xs font-semibold text-white">{passport.issued_at ? formatDate(passport.issued_at, true) : 'Not issued yet'}</p>
            </div>
          </div>
          {!passport.has_pdf && (
            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-400">
              <FileText size={14} className="mt-0.5 shrink-0 text-brand-300" /> Generate the PDF when your profile and evidence are ready. You can regenerate it after any update.
            </p>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-sm font-bold text-white"><Share2 size={16} className="text-brand-300" /> Public sharing consent</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">Off by default. Turn it on only when you want to share your passport with someone.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={passport.public_sharing}
              aria-label="Toggle public passport sharing"
              onClick={toggleSharing}
              disabled={sharing}
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${passport.public_sharing ? 'bg-brand-500' : 'bg-white/10'} disabled:opacity-60`}
            >
              <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${passport.public_sharing ? 'left-6' : 'left-1'}`} />
            </button>
          </div>
          {sharing && <p className="mt-2 flex items-center gap-2 text-xs text-slate-400"><Loader2 size={13} className="animate-spin" /> Updating sharing...</p>}
          {passport.public_sharing && passport.public_url ? (
            <div className="mt-4 space-y-2.5">
              <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-ink-900/70 p-2">
                <Link2 size={14} className="ml-1.5 shrink-0 text-slate-500" />
                <input readOnly value={passport.public_url} className="min-w-0 flex-1 bg-transparent text-xs text-slate-300 outline-none" onFocus={(event) => event.target.select()} aria-label="Public passport URL" />
                <Button variant="secondary" size="sm" icon={copied ? <Check size={13} /> : <Copy size={13} />} onClick={copyLink}>{copied ? 'Copied' : 'Copy'}</Button>
                <a href={passport.public_url} target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 p-2 text-slate-300 transition hover:border-brand-500/35 hover:text-white" aria-label="Open public passport in a new tab"><ExternalLink size={14} /></a>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">Anyone with this link can view your passport preview. Your phone, login email and uploaded documents are never included.</p>
            </div>
          ) : (
            <p className="mt-4 rounded-xl border border-dashed border-white/10 p-3.5 text-xs leading-relaxed text-slate-500">
              Public link is unavailable while sharing is off. Enabling sharing creates a private, unguessable link.
            </p>
          )}
        </Card>
      </div>

      <div className="mb-5"><InfoNote tone="emerald"><strong>Privacy note:</strong> your phone number, account email and uploaded files are never placed in the passport. Verified profile details, skills, evidence links, verification labels and score are included only when you choose to share.</InfoNote></div>

      <PassportView snapshot={passport.snapshot} passportNumber={passport.passport_number} issuedAt={passport.issued_at} />
    </motion.div>
  );
}
