export type Role = 'student' | 'recruiter' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  company?: string | null;
  created_at?: string;
}

export interface Profile {
  user_id: number;
  headline: string;
  bio: string;
  skills: string[];
  education: string;
  experience: string;
  resume_text: string;
  location: string;
  phone: string;
  links: string;
}

export type JobType = 'job' | 'internship';
export type WorkMode = 'onsite' | 'remote' | 'hybrid';
export type JobStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'closed';

export interface Job {
  id: number;
  recruiter_id: number;
  title: string;
  company: string;
  type: JobType;
  work_mode: WorkMode;
  location: string;
  salary_min: number | null;
  salary_max: number | null;
  stipend: number | null;
  description: string;
  skills: string[];
  min_experience: number;
  status: JobStatus;
  rejection_reason?: string | null;
  created_at: string;
  updated_at?: string;
  recruiter_name?: string;
  application_count?: number;
  match?: Match;
}

export type AppStatus =
  | 'applied'
  | 'reviewing'
  | 'shortlisted'
  | 'interview'
  | 'offer'
  | 'hired'
  | 'rejected'
  | 'withdrawn';

export interface Application {
  id: number;
  job_id: number;
  student_id: number;
  cover_letter: string;
  status: AppStatus;
  match_score: number | null;
  match_reason: string | null;
  created_at: string;
  updated_at: string;
  title?: string;
  company?: string;
  type?: JobType;
  location?: string;
  work_mode?: WorkMode;
  skills?: string[];
  job_status?: JobStatus;
  student_name?: string;
  student_email?: string;
  headline?: string;
  has_resume?: boolean;
  resume_text?: string;
  education?: string;
  experience?: string;
}

export interface Match {
  score: number;
  breakdown: { skillCoverage: number; textSimilarity: number; profileCompleteness: number };
  matchedSkills: string[];
  missingSkills: string[];
  keywords: string[];
  summary: string;
}

export interface MeResponse {
  user: User | null;
  profile: Profile | null;
  completeness?: number;
  provider: 'local' | 'llm';
}

export interface PublicStats {
  jobs: number;
  internships: number;
  students: number;
  companies: number;
  hires: number;
}

export interface RecruiterData {
  applications: Application[];
  jobs: Job[];
  stats: { openJobs: number; pending: number; applicants: number; shortlisted: number };
}

export interface AdminOverview {
  counts: { students: number; recruiters: number; jobs: number; pending: number; applications: number; hired: number };
  funnel: { status: AppStatus; n: number }[];
  topJobs: { id: number; title: string; company: string; type: JobType; status: JobStatus; applications: number }[];
  monthly: { month: string; n: number }[];
  pendingJobs: Job[];
  recent: { status: AppStatus; created_at: string; student_name: string; title: string; company: string }[];
}
