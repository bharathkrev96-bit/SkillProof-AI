export function formatDate(value: string | null | undefined, withTime = false): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function timeAgo(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  const diff = Date.now() - date.getTime();
  if (Number.isNaN(diff)) return '';
  const seconds = Math.max(1, Math.floor(diff / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}

export function titleCase(value: string): string {
  return value
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function initials(name: string, email = ''): string {
  const source = (name || email || 'SP').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function roleHome(role: string | undefined): string {
  if (role === 'candidate') return '/candidate';
  if (role === 'recruiter') return '/recruiter';
  if (role === 'admin') return '/admin';
  return '/';
}

export const EVIDENCE_CATEGORIES = [
  'Projects',
  'GitHub Repositories',
  'Hackathons',
  'Internships',
  'Certifications',
  'Technical Competitions',
  'Research Work',
  'Portfolio Work',
  'Other Achievements',
];

export const SUGGESTED_SKILLS = [
  'Python',
  'JavaScript',
  'TypeScript',
  'Java',
  'C++',
  'SQL',
  'React',
  'Node.js',
  'FastAPI',
  'Django',
  'Flask',
  'REST APIs',
  'HTML',
  'CSS',
  'Tailwind CSS',
  'PostgreSQL',
  'MySQL',
  'MongoDB',
  'SQLite',
  'Docker',
  'Git',
  'Linux',
  'AWS',
  'Machine Learning',
  'Pandas',
  'NumPy',
  'Data Analysis',
  'Power BI',
  'Excel',
  'Figma',
  'UI/UX Design',
  'Testing',
  'Agile',
  'Communication',
  'Teamwork',
  'Problem Solving',
  'Leadership',
  'Time Management',
];

export const SOURCE_LABEL: Record<string, string> = {
  SELF_REPORTED: 'Self-Reported',
  AI_INFERRED: 'AI-Inferred',
  ADMIN_VERIFIED: 'Admin-Verified',
};

export const SOURCE_STYLE: Record<string, string> = {
  SELF_REPORTED: 'border-slate-500/30 bg-slate-500/10 text-slate-300',
  AI_INFERRED: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  ADMIN_VERIFIED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
};
