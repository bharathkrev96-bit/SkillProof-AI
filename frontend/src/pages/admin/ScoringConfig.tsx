import { motion } from 'framer-motion';
import { AlertTriangle, Calculator, RotateCcw, Save, SlidersHorizontal } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card, CardSkeleton, ErrorBanner, Field, InfoNote, Input, PageHeader, ProgressBar, SectionTitle } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { api, formatApiError } from '../../services/api';
import { formatDate } from '../../utils/format';

interface ScoringConfig {
  evidence_coverage_weight: number;
  skill_relevance_weight: number;
  verification_quality_weight: number;
  project_depth_weight: number;
  updated_at: string;
}

interface ConfigUpdateResponse extends ScoringConfig {
  recalculated_candidates: number;
  message: string;
}

const FIELDS: Array<{ key: keyof Pick<ScoringConfig, 'evidence_coverage_weight' | 'skill_relevance_weight' | 'verification_quality_weight' | 'project_depth_weight'>; label: string; description: string }> = [
  { key: 'evidence_coverage_weight', label: 'Evidence Coverage', description: 'Rewards more evidence records and variety across categories. Full quantity at 5 records, full variety at 4 categories.' },
  { key: 'skill_relevance_weight', label: 'Skill Relevance', description: 'Measures how many recorded skills are backed by evidence or repositories, plus breadth of demonstrated skills (full at 6).' },
  { key: 'verification_quality_weight', label: 'Verification Quality', description: 'Average review strength: Self-Reported 0.20, AI-Inferred 0.45, Admin-Verified 1.00.' },
  { key: 'project_depth_weight', label: 'Demonstrated Project Depth', description: 'Rewards rich descriptions, external links, documents and repository signals. Full depth at 20 points.' },
];

const DEFAULTS: Record<string, string> = {
  evidence_coverage_weight: '30',
  skill_relevance_weight: '30',
  verification_quality_weight: '25',
  project_depth_weight: '15',
};

export default function AdminScoringConfigPage() {
  const { toast } = useToast();
  const [config, setConfig] = useState<ScoringConfig | null>(null);
  const [form, setForm] = useState<Record<string, string>>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get<ScoringConfig>('/api/admin/scoring-config');
      setConfig(data);
      setForm({
        evidence_coverage_weight: String(data.evidence_coverage_weight),
        skill_relevance_weight: String(data.skill_relevance_weight),
        verification_quality_weight: String(data.verification_quality_weight),
        project_depth_weight: String(data.project_depth_weight),
      });
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const numericValues = FIELDS.map((field) => Number(form[field.key]));
  const total = numericValues.reduce((sum, value) => sum + (Number.isFinite(value) ? value : 0), 0);
  const valid = numericValues.every((value) => Number.isFinite(value) && value >= 0 && value <= 100);
  const balanced = Math.abs(total - 100) < 0.01;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    if (!valid) return setFormError('Every weight must be a number between 0 and 100.');
    if (!balanced) return setFormError(`Weights must add up to exactly 100. The current total is ${total}.`);
    setSaving(true);
    try {
      const response = await api.put<ConfigUpdateResponse>('/api/admin/scoring-config', {
        evidence_coverage_weight: Number(form.evidence_coverage_weight),
        skill_relevance_weight: Number(form.skill_relevance_weight),
        verification_quality_weight: Number(form.verification_quality_weight),
        project_depth_weight: Number(form.project_depth_weight),
      });
      setConfig(response);
      toast(response.message, 'success', 'Scoring weights saved');
      await load();
    } catch (err) {
      const message = formatApiError(err);
      setFormError(message);
      toast(message, 'error', 'Could not save scoring weights');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !config) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Administration" title="Scoring Configuration" description="Loading scoring weights..." />
        <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]"><CardSkeleton lines={6} /><CardSkeleton lines={5} /></div>
      </div>
    );
  }
  if (error || !config) {
    return (
      <div>
        <PageHeader eyebrow="Administration" title="Scoring Configuration" />
        <ErrorBanner message={error || 'Could not load scoring configuration.'} onRetry={load} />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <PageHeader
        eyebrow="Administration"
        title="Scoring Configuration"
        description="Set the weights of the Proof-of-Work score. Weights must add up to 100. Saving recalculates every candidate's score and records a history point."
        actions={<Badge tone="violet"><SlidersHorizontal size={12} /> Admin only</Badge>}
      />

      <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <Card className="p-5 sm:p-6">
          <SectionTitle title="Component weights" description="Each weight is the maximum points a candidate can earn from that component." />
          <form onSubmit={submit} className="space-y-5" noValidate>
            {formError && <ErrorBanner message={formError} />}
            {FIELDS.map((field) => (
              <div key={field.key} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                <div className="grid gap-3 sm:grid-cols-[1fr_120px] sm:items-start">
                  <div>
                    <label htmlFor={field.key} className="text-sm font-bold text-white">{field.label}</label>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{field.description}</p>
                  </div>
                  <div>
                    <div className="relative">
                      <Input id={field.key} type="number" min={0} max={100} step="1" value={form[field.key]} onChange={(event) => setForm({ ...form, [field.key]: event.target.value })} className="pr-11 text-right font-bold" />
                      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-500">pts</span>
                    </div>
                    <ProgressBar value={Number.isFinite(Number(form[field.key])) ? Number(form[field.key]) : 0} max={100} className="mt-2" showLabel />
                  </div>
                </div>
              </div>
            ))}

            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 ${balanced && valid ? 'border-emerald-500/25 bg-emerald-500/[0.06]' : 'border-rose-500/25 bg-rose-500/[0.06]'}`}>
              <div className="flex items-center gap-2.5">
                {balanced && valid ? <Calculator size={18} className="text-emerald-300" /> : <AlertTriangle size={18} className="text-rose-300" />}
                <div>
                  <p className="text-sm font-bold text-white">Total: {Number.isFinite(total) ? total : 0} / 100</p>
                  <p className="text-xs text-slate-400">{balanced && valid ? 'Weights are valid and balanced.' : 'Adjust the weights so the total is exactly 100.'}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" icon={<RotateCcw size={15} />} onClick={() => { setForm(DEFAULTS); setFormError(''); }} disabled={saving}>Restore defaults (30/30/25/15)</Button>
                <Button type="submit" loading={saving} icon={<Save size={15} />} disabled={!balanced || !valid}>Save and recalculate all</Button>
              </div>
            </div>
          </form>
        </Card>

        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <SectionTitle title="Current saved configuration" description={`Last updated ${formatDate(config.updated_at, true)}`} />
            <div className="space-y-3">
              {FIELDS.map((field) => (
                <div key={field.key}>
                  <div className="mb-1.5 flex justify-between text-xs"><span className="text-slate-300">{field.label}</span><span className="font-semibold text-white">{Number(config[field.key])} pts</span></div>
                  <ProgressBar value={Number(config[field.key])} max={100} tone={field.key === 'verification_quality_weight' ? 'emerald' : field.key === 'project_depth_weight' ? 'sky' : 'violet'} />
                </div>
              ))}
            </div>
          </Card>
          <InfoNote tone="amber">
            <strong>What changes when you save:</strong> every candidate's Proof-of-Work score is recalculated with the new weights. The overall score equals the sum of the four component scores, which cannot exceed 100. A new score history point is recorded for each candidate. Candidate skills and evidence are not changed. The change is written to the audit log.
          </InfoNote>
          <InfoNote>
            <strong>What does not change:</strong> the scoring formulas, the evidence status factors or any verification result. Weights change how much each component matters, not the underlying evidence or statuses. The score remains an evidence summary, not an automated hiring decision.
          </InfoNote>
        </div>
      </div>
    </motion.div>
  );
}
