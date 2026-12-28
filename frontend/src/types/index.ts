export type Role = 'candidate' | 'recruiter' | 'admin';

export interface User {
  id: number;
  email: string;
  role: Role;
  is_active: boolean;
  full_name: string;
  company: string;
  designation: string;
  phone: string;
  candidate_profile_id: number | null;
  public_id: string | null;
  created_at: string | null;
}

export interface CandidateProfile {
  id: number;
  user_id: number;
  email: string;
  public_id: string;
  full_name: string;
  headline: string;
  phone: string;
  location: string;
  career_objective: string;
  education: string;
  degree: string;
  department: string;
  graduation_year: number | null;
  technical_skills: string[];
  soft_skills: string[];
  github_url: string;
  linkedin_url: string;
  portfolio_url: string;
  resume_filename: string;
  has_resume: boolean;
  resume_text_available: boolean;
  public_sharing: boolean;
  share_token: string | null;
  completion: number;
  created_at: string;
  updated_at: string;
}

export interface EvidenceDocument {
  id: number;
  filename: string;
  content_type: string;
  size: number;
  uploaded_at: string;
}

export interface Evidence {
  id: number;
  candidate_id: number;
  title: string;
  category: string;
  description: string;
  skills: string[];
  date: string | null;
  external_url: string;
  source: string;
  github_repo_id: number | null;
  verification_status: 'SELF_REPORTED' | 'AI_INFERRED' | 'ADMIN_VERIFIED';
  flagged: boolean;
  flag_reason: string;
  created_at: string;
  updated_at: string;
  documents: EvidenceDocument[];
}

export interface GitHubAnalysis {
  id: number;
  candidate_id: number;
  repo_url: string;
  owner: string;
  repo_name: string;
  description: string;
  languages: Record<string, number>;
  stars: number;
  forks: number;
  default_branch: string;
  html_url: string;
  readme_excerpt: string;
  structure: string[];
  technologies: string[];
  inferred_skills: string[];
  analysis_note: string;
  analyzed_at: string;
  evidence_id: number | null;
}

export interface ExtractedSkill {
  name: string;
  category: string;
  source: 'SELF_REPORTED' | 'AI_INFERRED' | 'ADMIN_VERIFIED';
  sources: string[];
  confidence: number;
  evidence_ids: number[];
  repo_ids: number[];
  evidence_titles: string[];
}

export interface ProjectSummary {
  title: string;
  category: string;
  summary: string;
  skills: string[];
  verification_status: string;
  source: string;
  evidence_id: number | null;
  repo_id: number | null;
}

export interface AIAnalysis {
  engine: string;
  generated_at: string;
  total_skills: number;
  categorized: Record<string, number>;
  extracted_skills: ExtractedSkill[];
  project_summaries: ProjectSummary[];
  recommendations: string[];
  inputs: {
    profile_technical_skills: number;
    profile_soft_skills: number;
    evidence_records: number;
    github_repositories: number;
    resume_text_available: boolean;
    resume_characters: number;
    ollama_enabled: boolean;
    ollama_used: boolean;
  };
}

export interface BreakdownItem {
  label: string;
  score: number;
  max_score: number;
  ratio: number;
  explanation: string;
  details: Record<string, unknown>;
}

export interface ContributingEvidence {
  id: number | null;
  repo_id?: number;
  title: string;
  category: string;
  verification_status: string;
  supporting: string[];
  linked_skills: string[];
  contribution: string;
}

export interface Score {
  candidate_id: number;
  overall: number;
  evidence_coverage: number;
  skill_relevance: number;
  verification_quality: number;
  project_depth: number;
  breakdown: Record<string, BreakdownItem>;
  reasons: string[];
  contributing_evidence: ContributingEvidence[];
  weights: Record<string, number>;
  computed_at: string;
  disclaimer: string;
}

export interface ScoreHistory {
  id: number;
  overall: number;
  evidence_coverage: number;
  skill_relevance: number;
  verification_quality: number;
  project_depth: number;
  evidence_count: number;
  computed_at: string;
}

export interface PassportSnapshot {
  generated_at: string;
  passport_number?: string;
  public_id: string;
  profile: {
    full_name: string;
    headline: string;
    location: string;
    career_objective: string;
    education: string;
    degree: string;
    department: string;
    graduation_year: number | null;
    technical_skills: string[];
    soft_skills: string[];
    github_url: string;
    linkedin_url: string;
    portfolio_url: string;
    profile_completion: number;
  };
  skills: Array<{
    name: string;
    category: string;
    source: string;
    sources: string[];
    confidence: number;
    evidence_ids: number[];
    repo_ids: number[];
  }>;
  evidence: Array<{
    id: number;
    title: string;
    category: string;
    description: string;
    skills: string[];
    date: string | null;
    external_url: string;
    source: string;
    verification_status: string;
    document_count: number;
    created_at: string | null;
  }>;
  repositories: Array<{
    repo_name: string;
    owner: string;
    html_url: string;
    description: string;
    languages: Record<string, number>;
    stars: number;
    forks: number;
    inferred_skills: string[];
    technologies: string[];
    analyzed_at: string | null;
  }>;
  score: Omit<Score, 'computed_at'> & { computed_at: string };
  verification_summary: {
    self_reported: number;
    ai_inferred: number;
    admin_verified: number;
    evidence_total: number;
  };
  disclaimer: string;
  public_sharing?: boolean;
  public_url?: string | null;
}

export interface Passport {
  passport_number: string | null;
  issued_at: string | null;
  updated_at: string | null;
  has_pdf: boolean;
  public_sharing: boolean;
  share_token: string | null;
  public_url: string | null;
  snapshot: PassportSnapshot;
  disclaimer: string;
}

export interface Job {
  id: number;
  recruiter_id: number;
  title: string;
  company: string;
  description: string;
  location: string;
  job_type: string;
  experience_min: number;
  experience_max: number;
  required_skills: string[];
  created_at: string;
  updated_at: string;
  applications_shortlisted: number;
}

export interface CandidateSkill {
  name: string;
  category: string;
  source: 'SELF_REPORTED' | 'AI_INFERRED' | 'ADMIN_VERIFIED';
  sources: string[];
  confidence: number;
  evidence_ids: number[];
  repo_ids: number[];
}

export interface BlindEvidence {
  id: number;
  title: string;
  category: string;
  description: string;
  skills: string[];
  date: string | null;
  verification_status: string;
  source: string;
  flagged: boolean;
  has_document: boolean;
  document_count: number;
  has_external_link: boolean;
  external_url?: string;
  documents?: EvidenceDocument[];
}

export interface BlindCandidate {
  id: number;
  anonymous_id: string;
  identity_revealed: boolean;
  reveal_approved_at: string | null;
  display_name: string;
  headline: string;
  identity: null | {
    full_name: string;
    email: string;
    phone: string;
    location: string;
    headline: string;
    education: string;
    degree: string;
    department: string;
    graduation_year: number | null;
    github_url: string;
    linkedin_url: string;
    portfolio_url: string;
  };
  blind_note: string;
  skills: CandidateSkill[];
  technical_skills: string[];
  soft_skills: string[];
  education_summary: null | { education: string; degree: string; department: string; graduation_year: number | null };
  evidence: BlindEvidence[];
  evidence_count: number;
  verified_evidence_count: number;
  repositories: Array<{
    id: number;
    description: string;
    languages: Record<string, number>;
    stars: number;
    forks: number;
    technologies: string[];
    inferred_skills: string[];
    readme_available: boolean;
    structure_count: number;
    analyzed_at: string | null;
    analysis_note: string;
    repo_name: string;
    owner: string;
    html_url: string;
  }>;
  score: Score;
  passport: {
    available: boolean;
    public_sharing: boolean;
    public_url: string | null;
    note?: string;
  };
  profile_completion: number | null;
  reveal_status?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
  reveal_request_id?: number | null;
}

export interface ShortlistEntry {
  id: number;
  candidate_id: number;
  anonymous_id: string;
  display_name: string;
  identity_revealed: boolean;
  job_id: number | null;
  job_title: string | null;
  status: 'SHORTLISTED' | 'REVIEWING' | 'INTERVIEW' | 'OFFER' | 'REJECTED';
  status_label: string;
  created_at: string;
  updated_at: string;
  candidate: BlindCandidate;
}

export interface Note {
  id: number;
  candidate_id: number;
  anonymous_id: string;
  job_id: number | null;
  job_title: string | null;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface RevealRequest {
  id: number;
  candidate_id: number;
  anonymous_id: string;
  job_id: number | null;
  job_title: string | null;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  admin_note: string;
  created_at: string;
  reviewed_at: string | null;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export interface GapSkill {
  name: string;
  category: string;
  candidate_skill_name?: string;
  source?: string;
  confidence?: number;
  evidence_ids?: number[];
  repo_ids?: number[];
  reason?: string;
}

export interface GapResult {
  job: {
    id: number;
    title: string;
    company: string;
    location: string;
    job_type: string;
    experience_min: number;
    experience_max: number;
    required_skills: string[];
  };
  matched_skills: GapSkill[];
  partial_skills: GapSkill[];
  missing_skills: GapSkill[];
  matched_count: number;
  partial_count: number;
  missing_count: number;
  required_count: number;
  readiness_score: number;
  readiness_indicator: 'READY' | 'DEVELOPING' | 'NOT_READY';
  readiness_label: string;
  recommended_projects: Array<{ skill: string; category: string; idea: string }>;
  learning_areas: Array<{ category: string; skills: string[]; guidance: string }>;
  generated_at: string;
}

export interface MatchingJobSummary {
  job: GapResult['job'];
  readiness_score: number;
  readiness_indicator: GapResult['readiness_indicator'];
  readiness_label: string;
  matched_count: number;
  partial_count: number;
  missing_count: number;
  required_count: number;
}

export interface CandidateOverview {
  evidence_total: number;
  verified_evidence: number;
  ai_inferred_evidence: number;
  self_reported_evidence: number;
  extracted_skills: number;
  verified_skills: number;
  proof_score: number;
  score_components: Record<string, number>;
  profile_completion: number;
  github_repositories: number;
  unread_notifications: number;
  recent_activity: Array<{ type: string; title: string; detail: string; time: string; link: string }>;
  next_actions: string[];
  passport_generated: boolean;
  public_sharing: boolean;
  disclaimer: string;
}

export interface AdminEvidence {
  id: number;
  candidate_id: number;
  title: string;
  category: string;
  description: string;
  skills: string[];
  date: string | null;
  external_url: string;
  source: string;
  github_repo_id: number | null;
  verification_status: string;
  flagged: boolean;
  flag_reason: string;
  created_at: string;
  updated_at: string;
  documents: EvidenceDocument[];
  candidate: {
    id: number;
    public_id: string;
    full_name: string;
    email: string;
    headline: string;
    education: string;
    department: string;
  } | null;
  reviews: Array<{
    id: number;
    decision: string;
    notes: string;
    created_at: string;
    admin_id: number;
    admin_name: string;
  }>;
}

export interface RecruiterProfile {
  id: number;
  user_id: number;
  email: string;
  full_name: string;
  company: string;
  designation: string;
  phone: string;
  created_at: string;
  updated_at: string;
}
