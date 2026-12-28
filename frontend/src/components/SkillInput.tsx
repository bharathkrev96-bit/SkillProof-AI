import { Plus, X } from 'lucide-react';
import { KeyboardEvent, useMemo, useState } from 'react';
import { cn } from './ui';

interface SkillInputProps {
  value: string[];
  onChange: (next: string[]) => void;
  suggestions?: string[];
  placeholder?: string;
  accent?: 'violet' | 'sky' | 'emerald';
  id?: string;
}

export function SkillInput({
  value,
  onChange,
  suggestions = [],
  placeholder = 'Type a skill and press Enter',
  accent = 'violet',
  id,
}: SkillInputProps) {
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);

  const lower = useMemo(() => new Set(value.map((item) => item.toLowerCase())), [value]);
  const filtered = useMemo(() => {
    const term = draft.trim().toLowerCase();
    return suggestions
      .filter((item) => !lower.has(item.toLowerCase()))
      .filter((item) => (term ? item.toLowerCase().includes(term) : true))
      .slice(0, 8);
  }, [draft, lower, suggestions]);

  const add = (raw: string) => {
    const parts = raw
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const next = [...value];
    const seen = new Set(value.map((item) => item.toLowerCase()));
    parts.forEach((part) => {
      const cleaned = part.replace(/\s+/g, ' ').slice(0, 80);
      if (cleaned && !seen.has(cleaned.toLowerCase())) {
        seen.add(cleaned.toLowerCase());
        next.push(cleaned);
      }
    });
    onChange(next);
    setDraft('');
  };

  const remove = (name: string) => onChange(value.filter((item) => item !== name));

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      add(draft);
    } else if (event.key === 'Backspace' && !draft && value.length) {
      remove(value[value.length - 1]);
    }
  };

  const accents = {
    violet: 'border-brand-500/40 bg-brand-500/15 text-brand-200',
    sky: 'border-sky-500/30 bg-sky-500/10 text-sky-200',
    emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
  };

  return (
    <div className="relative">
      {value.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {value.map((skill) => (
            <span key={skill} className={cn('inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium', accents[accent])}>
              {skill}
              <button type="button" onClick={() => remove(skill)} className="rounded p-0.5 opacity-70 transition hover:bg-white/10 hover:opacity-100" aria-label={`Remove ${skill}`}>
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <input
          id={id}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => window.setTimeout(() => setFocused(false), 150)}
          placeholder={placeholder}
          className="input"
          autoComplete="off"
        />
        <button type="button" onClick={() => add(draft)} disabled={!draft.trim()} className="btn-secondary shrink-0 px-3" aria-label="Add skill">
          <Plus size={16} />
        </button>
      </div>
      {focused && (
        <div className="absolute left-0 right-0 z-20 mt-2 max-h-56 overflow-y-auto rounded-xl border border-white/10 bg-ink-850 p-2 shadow-2xl">
          {filtered.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {filtered.map((item) => (
                <button
                  key={item}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => add(item)}
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-slate-300 transition hover:border-brand-500/40 hover:bg-brand-500/10 hover:text-brand-200"
                >
                  + {item}
                </button>
              ))}
            </div>
          ) : (
            <p className="px-1 py-1.5 text-xs text-slate-500">
              {draft.trim() ? `Press Enter to add "${draft.trim()}" as a custom skill.` : 'Type to add a skill.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
