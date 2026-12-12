import http from 'node:http';
import { q, jobToJSON, profileToJSON, parseJSON } from './db.js';
import {
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  sessionCookie,
  clearCookie,
  getSessionUser,
  throttle,
} from './auth.js';
import {
  matchJob,
  buildCorpus,
  coverLetter,
  reviewResume,
  interviewQuestions,
  parseJobDescription,
  extractSkills,
  aiProvider,
} from './ai.js';

const PORT = Number(process.env.PORT || 8787);
const APP_STATUSES = new Set(['applied', 'reviewing', 'shortlisted', 'interview', 'offer', 'hired', 'rejected', 'withdrawn']);

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const routes = [];
const route = (method, pattern, handler) =>
  routes.push({ method, parts: pattern.split('/').filter(Boolean), handler });

/* ----------------------------- shared helpers ----------------------------- */

function publicUser(user) {
  if (!user) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role, company: user.company, created_at: user.created_at };
}

function getProfile(userId) {
  const row = q.get('SELECT * FROM profiles WHERE user_id = ?', userId);
  if (row) return profileToJSON(row);
  return { user_id: userId, headline: '', bio: '', skills: [], education: '', experience: '', resume_text: '', location: '', phone: '', links: '' };
}

function requireAuth(ctx) {
  if (!ctx.user) throw new HttpError(401, 'Please sign in to continue.');
  return ctx.user;
}

function requireRole(ctx, ...roles) {
  const user = requireAuth(ctx);
  if (!roles.includes(user.role)) throw new HttpError(403, 'You do not have access to this action.');
  return user;
}

function ensureProfile(userId) {
  q.run('INSERT OR IGNORE INTO profiles (user_id) VALUES (?)', userId);
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

function profileCompleteness(profile) {
  if (!profile) return 0;
  let score = 0;
  if (profile.headline) score += 15;
  if (profile.bio && profile.bio.length > 40) score += 15;
  if ((profile.skills || []).length >= 3) score += 20;
  if (profile.education) score += 15;
  if (profile.experience) score += 15;
  if (profile.resume_text && profile.resume_text.length > 150) score += 20;
  return Math.min(100, score);
}

function loadJob(id) {
  return jobToJSON(q.get('SELECT * FROM jobs WHERE id = ?', Number(id)));
}

function jobWithMeta(row) {
  const job = jobToJSON(row);
  if (!job) return null;
  return { ...job, application_count: Number(row.application_count || 0) };
}

/* -------------------------------- auth ----------------------------------- */

route('POST', '/api/auth/register', async (ctx) => {
  const { name, email, password, role, company } = ctx.body;
  if (!name || String(name).trim().length < 2) throw new HttpError(400, 'Please enter your full name.');
  if (!validEmail(email)) throw new HttpError(400, 'Please enter a valid email address.');
  if (!password || String(password).length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
  const finalRole = ['student', 'recruiter', 'admin'].includes(role) ? role : 'student';
  if (finalRole === 'admin') throw new HttpError(403, 'Admin accounts are created by the placement cell.');

  const existing = q.get('SELECT id FROM users WHERE email = ?', String(email).toLowerCase().trim());
  if (existing) throw new HttpError(409, 'An account with this email already exists.');

  const result = q.run(
    'INSERT INTO users (email, password_hash, name, role, company) VALUES (?, ?, ?, ?, ?)',
    String(email).toLowerCase().trim(),
    hashPassword(password),
    String(name).trim(),
    finalRole,
    finalRole === 'recruiter' ? String(company || '').trim() : null
  );
  const userId = Number(result.lastInsertRowid);
  ensureProfile(userId);

  const { token, expires } = createSession(userId);
  ctx.res.setHeader('Set-Cookie', sessionCookie(token, expires));
  return { user: publicUser(q.get('SELECT * FROM users WHERE id = ?', userId)) };
});

route('POST', '/api/auth/login', async (ctx) => {
  const email = String(ctx.body.email || '').toLowerCase().trim();
  if (!throttle(`login:${ctx.ip}`)) throw new HttpError(429, 'Too many attempts. Try again in a few minutes.');
  const user = q.get('SELECT * FROM users WHERE email = ?', email);
  if (!user || !verifyPassword(ctx.body.password || '', user.password_hash)) {
    throw new HttpError(401, 'Incorrect email or password.');
  }
  const { token, expires } = createSession(user.id);
  ctx.res.setHeader('Set-Cookie', sessionCookie(token, expires));
  return { user: publicUser(user) };
});

route('POST', '/api/auth/logout', async (ctx) => {
  const token = (ctx.req.headers.cookie || '').match(/hl_session=([^;]+)/)?.[1];
  destroySession(token);
  ctx.res.setHeader('Set-Cookie', clearCookie());
  return { ok: true };
});

route('GET', '/api/me', async (ctx) => {
  if (!ctx.user) return { user: null, profile: null, provider: aiProvider() };
  ensureProfile(ctx.user.id);
  return {
    user: publicUser(ctx.user),
    profile: getProfile(ctx.user.id),
    completeness: profileCompleteness(getProfile(ctx.user.id)),
    provider: aiProvider(),
  };
});

route('PUT', '/api/profile', async (ctx) => {
  const user = requireAuth(ctx);
  ensureProfile(user.id);
  const b = ctx.body;
  const skills = Array.isArray(b.skills)
    ? b.skills
    : String(b.skills || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
  q.run(
    `UPDATE profiles SET headline=?, bio=?, skills=?, education=?, experience=?, resume_text=?, location=?, phone=?, links=?, updated_at=datetime('now')
     WHERE user_id=?`,
    String(b.headline || '').slice(0, 160),
    String(b.bio || '').slice(0, 2000),
    JSON.stringify(skills.slice(0, 60)),
    String(b.education || '').slice(0, 3000),
    String(b.experience || '').slice(0, 6000),
    String(b.resumeText ?? b.resume_text ?? '').slice(0, 20000),
    String(b.location || '').slice(0, 120),
    String(b.phone || '').slice(0, 40),
    String(b.links || '').slice(0, 500)
  );
  if (b.name && String(b.name).trim().length >= 2) {
    q.run('UPDATE users SET name = ? WHERE id = ?', String(b.name).trim().slice(0, 80), user.id);
  }
  if (b.company && user.role === 'recruiter') {
    q.run('UPDATE users SET company = ? WHERE id = ?', String(b.company).trim().slice(0, 120), user.id);
  }
  const profile = getProfile(user.id);
  return { profile, completeness: profileCompleteness(profile) };
});

/* -------------------------------- jobs ----------------------------------- */

route('GET', '/api/jobs', async (ctx) => {
  const p = ctx.url.searchParams;
  const limit = Math.min(Number(p.get('limit') || 24), 60);
  const offset = Math.max(Number(p.get('offset') || 0), 0);
  const where = [];
  const params = [];

  if (ctx.user?.role === 'recruiter' && p.get('mine') === '1') {
    where.push('j.recruiter_id = ?');
    params.push(ctx.user.id);
  } else if (ctx.user?.role === 'admin' && p.get('all') === '1') {
    // admins can see everything, optionally filtered by status
  } else {
    where.push(`j.status = 'approved'`);
  }

  const status = p.get('status');
  if (status && (ctx.user?.role === 'recruiter' || ctx.user?.role === 'admin')) {
    where.push('j.status = ?');
    params.push(status);
  }

  const type = p.get('type');
  if (type && (type === 'job' || type === 'internship')) {
    where.push('j.type = ?');
    params.push(type);
  }
  const mode = p.get('mode');
  if (mode) {
    where.push('j.work_mode = ?');
    params.push(mode);
  }
  const search = (p.get('q') || '').trim();
  if (search) {
    where.push('(j.title LIKE ? OR j.company LIKE ? OR j.description LIKE ? OR j.skills LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  const location = (p.get('location') || '').trim();
  if (location) {
    where.push('j.location LIKE ?');
    params.push(`%${location}%`);
  }
  const skill = (p.get('skill') || '').trim();
  if (skill) {
    where.push('j.skills LIKE ?');
    params.push(`%${skill.toLowerCase()}%`);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = q.get(`SELECT COUNT(*) as n FROM jobs j ${whereSql}`, ...params).n;
  const rows = q.all(
    `SELECT j.*, u.name as recruiter_name,
            (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) as application_count
     FROM jobs j JOIN users u ON u.id = j.recruiter_id
     ${whereSql}
     ORDER BY j.created_at DESC, j.id DESC
     LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset
  );

  let jobs = rows.map(jobWithMeta);
  const sort = p.get('sort');
  if (sort === 'match' && ctx.user?.role === 'student') {
    const profile = getProfile(ctx.user.id);
    const corpus = buildCorpus();
    jobs = jobs
      .map((job) => ({ ...job, match: matchJob(profile, job, corpus) }))
      .sort((a, b) => b.match.score - a.match.score);
  }
  if (!ctx.user || ctx.user.role === 'student') {
    jobs = jobs.map(({ recruiter_name, ...rest }) => rest);
  }
  return { jobs, total, limit, offset };
});

route('GET', '/api/jobs/:id', async (ctx) => {
  const row = q.get(
    `SELECT j.*, u.name as recruiter_name, u.company as recruiter_company,
            (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) as application_count
     FROM jobs j JOIN users u ON u.id = j.recruiter_id WHERE j.id = ?`,
    Number(ctx.params.id)
  );
  if (!row) throw new HttpError(404, 'Job not found.');
  const job = jobWithMeta(row);
  const isOwner = ctx.user && (ctx.user.id === row.recruiter_id || ctx.user.role === 'admin');
  if (row.status !== 'approved' && !isOwner) throw new HttpError(404, 'Job not found.');
  let myApplication = null;
  let match = null;
  if (ctx.user?.role === 'student') {
    myApplication = q.get('SELECT id, status, match_score, created_at FROM applications WHERE job_id = ? AND student_id = ?', job.id, ctx.user.id) || null;
    match = matchJob(getProfile(ctx.user.id), job);
  }
  return { job, myApplication, match, isOwner };
});

route('POST', '/api/jobs', async (ctx) => {
  const user = requireRole(ctx, 'recruiter', 'admin');
  const b = ctx.body;
  if (!b.title || String(b.title).trim().length < 3) throw new HttpError(400, 'Job title is required.');
  if (!b.description || String(b.description).trim().length < 30) throw new HttpError(400, 'Please add a description (at least 30 characters).');

  const company = b.company || user.company || '';
  if (!company) throw new HttpError(400, 'Company name is required.');

  const skills = (Array.isArray(b.skills) ? b.skills : extractSkills(`${b.title} ${b.description}`)).map((s) => String(s).toLowerCase().trim()).filter(Boolean).slice(0, 20);

  const result = q.run(
    `INSERT INTO jobs (recruiter_id, title, company, type, work_mode, location, salary_min, salary_max, stipend, description, skills, min_experience, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    user.id,
    String(b.title).trim().slice(0, 120),
    String(company).trim().slice(0, 120),
    b.type === 'internship' ? 'internship' : 'job',
    ['onsite', 'remote', 'hybrid'].includes(b.work_mode) ? b.work_mode : 'onsite',
    String(b.location || '').trim().slice(0, 120),
    b.salary_min != null ? Math.max(0, Number(b.salary_min)) : null,
    b.salary_max != null ? Math.max(0, Number(b.salary_max)) : null,
    b.stipend != null ? Math.max(0, Number(b.stipend)) : null,
    String(b.description).trim().slice(0, 20000),
    JSON.stringify(skills),
    Math.max(0, Number(b.min_experience) || 0),
    user.role === 'admin' || b.publish === false ? (b.publish === false ? 'draft' : 'approved') : 'pending'
  );
  return { job: loadJob(Number(result.lastInsertRowid)) };
});

route('PATCH', '/api/jobs/:id', async (ctx) => {
  const user = requireRole(ctx, 'recruiter', 'admin');
  const job = loadJob(ctx.params.id);
  if (!job) throw new HttpError(404, 'Job not found.');
  if (job.recruiter_id !== user.id && user.role !== 'admin') throw new HttpError(403, 'You can only edit your own postings.');

  const b = ctx.body;
  const fields = [];
  const params = [];
  const push = (col, value) => {
    fields.push(`${col} = ?`);
    params.push(value);
  };

  if (b.title !== undefined) push('title', String(b.title).trim().slice(0, 120));
  if (b.company !== undefined) push('company', String(b.company).trim().slice(0, 120));
  if (b.type !== undefined) push('type', b.type === 'internship' ? 'internship' : 'job');
  if (b.work_mode !== undefined) push('work_mode', ['onsite', 'remote', 'hybrid'].includes(b.work_mode) ? b.work_mode : 'onsite');
  if (b.location !== undefined) push('location', String(b.location).trim().slice(0, 120));
  if (b.salary_min !== undefined) push('salary_min', b.salary_min === null ? null : Math.max(0, Number(b.salary_min)));
  if (b.salary_max !== undefined) push('salary_max', b.salary_max === null ? null : Math.max(0, Number(b.salary_max)));
  if (b.stipend !== undefined) push('stipend', b.stipend === null ? null : Math.max(0, Number(b.stipend)));
  if (b.description !== undefined) push('description', String(b.description).trim().slice(0, 20000));
  if (b.skills !== undefined) push('skills', JSON.stringify((Array.isArray(b.skills) ? b.skills : []).map((s) => String(s).toLowerCase().trim()).filter(Boolean).slice(0, 20)));
  if (b.min_experience !== undefined) push('min_experience', Math.max(0, Number(b.min_experience) || 0));
  if (b.status !== undefined) {
    const allowed = user.role === 'admin' ? ['draft', 'pending', 'approved', 'rejected', 'closed'] : ['draft', 'pending', 'closed'];
    if (!allowed.includes(b.status)) throw new HttpError(403, 'You cannot set this status.');
    push('status', b.status);
  }
  if (!fields.length) return { job };

  params.push(job.id);
  q.run(`UPDATE jobs SET ${fields.join(', ')}, updated_at = datetime('now') WHERE id = ?`, ...params);
  return { job: loadJob(job.id) };
});

route('DELETE', '/api/jobs/:id', async (ctx) => {
  const user = requireRole(ctx, 'recruiter', 'admin');
  const job = loadJob(ctx.params.id);
  if (!job) throw new HttpError(404, 'Job not found.');
  if (job.recruiter_id !== user.id && user.role !== 'admin') throw new HttpError(403, 'Not your posting.');
  q.run('DELETE FROM jobs WHERE id = ?', job.id);
  return { ok: true };
});

route('GET', '/api/jobs/:id/applicants', async (ctx) => {
  const user = requireRole(ctx, 'recruiter', 'admin');
  const job = loadJob(ctx.params.id);
  if (!job) throw new HttpError(404, 'Job not found.');
  if (job.recruiter_id !== user.id && user.role !== 'admin') throw new HttpError(403, 'Not your posting.');

  const rows = q.all(
    `SELECT a.*, u.name, u.email, p.headline, p.skills, p.location, p.resume_text, p.education, p.experience
     FROM applications a
     JOIN users u ON u.id = a.student_id
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE a.job_id = ?
     ORDER BY a.match_score DESC, a.created_at DESC`,
    job.id
  );
  return {
    job,
    applicants: rows.map((r) => ({
      ...r,
      skills: parseJSON(r.skills, []),
      has_resume: !!(r.resume_text && r.resume_text.length > 50),
    })),
  };
});

/* ----------------------------- applications ------------------------------- */

route('POST', '/api/jobs/:id/apply', async (ctx) => {
  const user = requireRole(ctx, 'student');
  const job = loadJob(ctx.params.id);
  if (!job) throw new HttpError(404, 'Job not found.');
  if (job.status !== 'approved') throw new HttpError(400, 'This posting is no longer accepting applications.');

  const existing = q.get('SELECT id FROM applications WHERE job_id = ? AND student_id = ?', job.id, user.id);
  if (existing) throw new HttpError(409, 'You already applied to this role.');

  const profile = getProfile(user.id);
  if (!profile.headline && !(profile.skills || []).length && !profile.resume_text) {
    throw new HttpError(400, 'Add your skills or resume to your profile before applying.');
  }

  const match = matchJob(profile, job);
  const result = q.run(
    'INSERT INTO applications (job_id, student_id, cover_letter, match_score, match_reason) VALUES (?, ?, ?, ?, ?)',
    job.id,
    user.id,
    String(ctx.body.coverLetter || '').slice(0, 8000),
    match.score,
    match.summary
  );
  return { application: q.get('SELECT * FROM applications WHERE id = ?', Number(result.lastInsertRowid)) };
});

route('GET', '/api/applications/mine', async (ctx) => {
  const user = requireRole(ctx, 'student');
  const rows = q.all(
    `SELECT a.*, j.title, j.company, j.type, j.location, j.work_mode, j.status as job_status
     FROM applications a JOIN jobs j ON j.id = a.job_id
     WHERE a.student_id = ?
     ORDER BY a.created_at DESC`,
    user.id
  );
  return { applications: rows };
});

route('PATCH', '/api/applications/:id', async (ctx) => {
  const user = requireAuth(ctx);
  const app = q.get(
    `SELECT a.*, j.recruiter_id FROM applications a JOIN jobs j ON j.id = a.job_id WHERE a.id = ?`,
    Number(ctx.params.id)
  );
  if (!app) throw new HttpError(404, 'Application not found.');

  const nextStatus = ctx.body.status;
  if (!APP_STATUSES.has(nextStatus)) throw new HttpError(400, 'Unknown status.');

  if (user.role === 'student') {
    if (app.student_id !== user.id) throw new HttpError(403, 'Not your application.');
    if (nextStatus !== 'withdrawn') throw new HttpError(403, 'You can only withdraw an application.');
  } else if (user.role === 'recruiter') {
    if (app.recruiter_id !== user.id) throw new HttpError(403, 'Not your posting.');
    if (nextStatus === 'withdrawn') throw new HttpError(400, 'Only the candidate can withdraw.');
  } else if (user.role !== 'admin') {
    throw new HttpError(403, 'Not allowed.');
  }

  q.run(`UPDATE applications SET status = ?, updated_at = datetime('now') WHERE id = ?`, nextStatus, app.id);
  return { application: q.get('SELECT * FROM applications WHERE id = ?', app.id) };
});

route('GET', '/api/dashboard', async (ctx) => {
  const user = requireRole(ctx, 'student');
  const profile = getProfile(user.id);
  const applications = q.all(
    `SELECT a.*, j.title, j.company, j.type, j.location, j.work_mode, j.skills, j.status as job_status
     FROM applications a JOIN jobs j ON j.id = a.job_id
     WHERE a.student_id = ? ORDER BY a.created_at DESC`,
    user.id
  ).map((a) => ({ ...a, skills: parseJSON(a.skills, []) }));

  const appliedIds = new Set(applications.map((a) => a.job_id));
  const openJobs = q.all(
    `SELECT j.* FROM jobs j WHERE j.status = 'approved' ORDER BY j.created_at DESC LIMIT 80`
  ).map(jobToJSON).filter((j) => !appliedIds.has(j.id));

  const corpus = buildCorpus();
  const recommended = openJobs
    .map((job) => ({ ...job, match: matchJob(profile, job, corpus) }))
    .sort((a, b) => b.match.score - a.match.score)
    .slice(0, 6);

  const byStatus = {};
  for (const a of applications) byStatus[a.status] = (byStatus[a.status] || 0) + 1;

  return {
    applications,
    recommended,
    byStatus,
    completeness: profileCompleteness(profile),
    stats: {
      total: applications.length,
      active: applications.filter((a) => !['rejected', 'withdrawn', 'hired'].includes(a.status)).length,
      interviews: (byStatus.interview || 0) + (byStatus.offer || 0) + (byStatus.hired || 0),
      offers: (byStatus.offer || 0) + (byStatus.hired || 0),
    },
  };
});

route('GET', '/api/recruiter/applications', async (ctx) => {
  const user = requireRole(ctx, 'recruiter', 'admin');
  const rows = q.all(
    `SELECT a.*, j.title, j.company, u.name as student_name, u.email as student_email, p.skills, p.headline, p.education, p.experience, p.resume_text
     FROM applications a
     JOIN jobs j ON j.id = a.job_id
     JOIN users u ON u.id = a.student_id
     LEFT JOIN profiles p ON p.user_id = u.id
     ${user.role === 'admin' ? '' : 'WHERE j.recruiter_id = ?'}
     ORDER BY a.created_at DESC LIMIT 300`,
    ...(user.role === 'admin' ? [] : [user.id])
  );
  const jobs = q.all(
    `SELECT j.*, (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) as application_count
     FROM jobs j ${user.role === 'admin' ? '' : 'WHERE j.recruiter_id = ?'} ORDER BY j.created_at DESC`,
    ...(user.role === 'admin' ? [] : [user.id])
  ).map(jobWithMeta);

  return {
    applications: rows.map((r) => ({ ...r, skills: parseJSON(r.skills, []) })),
    jobs,
    stats: {
      openJobs: jobs.filter((j) => j.status === 'approved').length,
      pending: jobs.filter((j) => j.status === 'pending').length,
      applicants: rows.length,
      shortlisted: rows.filter((r) => ['shortlisted', 'interview', 'offer', 'hired'].includes(r.status)).length,
    },
  };
});

/* ---------------------------------- AI ------------------------------------ */

route('POST', '/api/ai/match', async (ctx) => {
  const user = requireRole(ctx, 'student');
  const { jobId, jobDescription } = ctx.body;
  const profile = getProfile(user.id);
  if (jobId) {
    const job = loadJob(jobId);
    if (!job) throw new HttpError(404, 'Job not found.');
    return matchJob(profile, job);
  }
  if (!jobDescription) throw new HttpError(400, 'Provide a job or a job description.');
  const parsed = parseJobDescription(jobDescription);
  const job = { title: parsed.title || 'Target role', company: parsed.company || 'Company', type: parsed.type, description: jobDescription, skills: parsed.skills };
  return matchJob(profile, job);
});

route('POST', '/api/ai/cover-letter', async (ctx) => {
  const user = requireRole(ctx, 'student');
  const job = loadJob(ctx.body.jobId);
  if (!job) throw new HttpError(404, 'Job not found.');
  return coverLetter(user, getProfile(user.id), job);
});

route('POST', '/api/ai/resume-review', async (ctx) => {
  const user = requireRole(ctx, 'student');
  const job = ctx.body.jobId ? loadJob(ctx.body.jobId) : null;
  return reviewResume(user, getProfile(user.id), job);
});

route('POST', '/api/ai/interview', async (ctx) => {
  const user = requireRole(ctx, 'student');
  const job = loadJob(ctx.body.jobId);
  if (!job) throw new HttpError(404, 'Job not found.');
  return interviewQuestions(user, getProfile(user.id), job);
});

route('POST', '/api/ai/parse-job', async (ctx) => {
  requireRole(ctx, 'recruiter', 'admin');
  const text = String(ctx.body.text || '');
  if (text.trim().length < 40) throw new HttpError(400, 'Paste a longer job description to parse.');
  return parseJobDescription(text);
});

route('POST', '/api/ai/skills', async (ctx) => {
  const text = String(ctx.body.text || '');
  return { skills: extractSkills(text) };
});

/* -------------------------------- admin ----------------------------------- */

route('GET', '/api/admin/overview', async (ctx) => {
  requireRole(ctx, 'admin');
  const counts = {
    students: q.get(`SELECT COUNT(*) n FROM users WHERE role='student'`).n,
    recruiters: q.get(`SELECT COUNT(*) n FROM users WHERE role='recruiter'`).n,
    jobs: q.get('SELECT COUNT(*) n FROM jobs').n,
    pending: q.get(`SELECT COUNT(*) n FROM jobs WHERE status='pending'`).n,
    applications: q.get('SELECT COUNT(*) n FROM applications').n,
    hired: q.get(`SELECT COUNT(*) n FROM applications WHERE status='hired'`).n,
  };
  const funnel = q.all(
    `SELECT status, COUNT(*) as n FROM applications GROUP BY status ORDER BY n DESC`
  );
  const topJobs = q.all(
    `SELECT j.id, j.title, j.company, j.type, j.status,
            (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) as applications
     FROM jobs j ORDER BY applications DESC LIMIT 6`
  );
  const monthly = q.all(
    `SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as n
     FROM applications GROUP BY month ORDER BY month DESC LIMIT 6`
  ).reverse();
  const pendingJobs = q.all(
    `SELECT j.*, u.name as recruiter_name FROM jobs j JOIN users u ON u.id=j.recruiter_id
     WHERE j.status='pending' ORDER BY j.created_at ASC LIMIT 20`
  ).map(jobWithMeta);
  const recent = q.all(
    `SELECT a.status, a.created_at, u.name as student_name, j.title, j.company
     FROM applications a JOIN users u ON u.id=a.student_id JOIN jobs j ON j.id=a.job_id
     ORDER BY a.created_at DESC LIMIT 8`
  );

  return { counts, funnel, topJobs, monthly, pendingJobs, recent };
});

route('GET', '/api/admin/users', async (ctx) => {
  requireRole(ctx, 'admin');
  const role = ctx.url.searchParams.get('role');
  const rows = q.all(
    `SELECT u.id, u.name, u.email, u.role, u.company, u.created_at,
            (SELECT COUNT(*) FROM applications a WHERE a.student_id = u.id) as applications
     FROM users u ${role ? 'WHERE u.role = ?' : ''} ORDER BY u.created_at DESC LIMIT 200`,
    ...(role ? [role] : [])
  );
  return { users: rows };
});

route('PATCH', '/api/admin/jobs/:id', async (ctx) => {
  requireRole(ctx, 'admin');
  const job = loadJob(ctx.params.id);
  if (!job) throw new HttpError(404, 'Job not found.');
  const status = ctx.body.status;
  if (!['approved', 'rejected', 'closed', 'pending'].includes(status)) throw new HttpError(400, 'Invalid status.');
  q.run(
    `UPDATE jobs SET status = ?, rejection_reason = ?, updated_at = datetime('now') WHERE id = ?`,
    status,
    status === 'rejected' ? String(ctx.body.reason || 'Does not meet listing guidelines.').slice(0, 300) : null,
    job.id
  );
  return { job: loadJob(job.id) };
});

/* -------------------------------- public ---------------------------------- */

route('GET', '/api/stats', async () => {
  return {
    jobs: q.get(`SELECT COUNT(*) n FROM jobs WHERE status='approved'`).n,
    internships: q.get(`SELECT COUNT(*) n FROM jobs WHERE status='approved' AND type='internship'`).n,
    students: q.get(`SELECT COUNT(*) n FROM users WHERE role='student'`).n,
    companies: q.get(`SELECT COUNT(DISTINCT company) n FROM jobs WHERE status='approved'`).n,
    hires: q.get(`SELECT COUNT(*) n FROM applications WHERE status='hired'`).n,
  };
});

route('GET', '/api/health', async () => ({ ok: true, ai: aiProvider(), time: new Date().toISOString() }));

/* ------------------------------- dispatcher ------------------------------- */

function matchRoute(method, pathname) {
  const parts = pathname.split('/').filter(Boolean);
  for (const r of routes) {
    if (r.method !== method || r.parts.length !== parts.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < parts.length; i++) {
      const pat = r.parts[i];
      if (pat.startsWith(':')) params[pat.slice(1)] = decodeURIComponent(parts[i]);
      else if (pat !== parts[i]) {
        ok = false;
        break;
      }
    }
    if (ok) return { handler: r.handler, params };
  }
  return null;
}

function readBody(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new HttpError(413, 'Request body too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new HttpError(400, 'Invalid JSON body.'));
      }
    });
    req.on('error', reject);
  });
}

export function sendJSON(res, status, payload, headers = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(body);
}

export async function handleAPI(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith('/api/')) return false;

  const matched = matchRoute(req.method, url.pathname);
  if (!matched) {
    sendJSON(res, 404, { error: 'Unknown API route.' });
    return true;
  }

  try {
    let body = {};
    if (['POST', 'PUT', 'PATCH'].includes(req.method)) body = await readBody(req);
    const ctx = {
      req,
      res,
      url,
      body,
      params: matched.params,
      user: getSessionUser(req),
      ip: req.socket.remoteAddress || 'local',
    };
    const result = await matched.handler(ctx);
    sendJSON(res, 200, result ?? { ok: true });
  } catch (err) {
    if (err instanceof HttpError) {
      sendJSON(res, err.status, { error: err.message, details: err.details });
    } else {
      console.error('[api]', req.method, url.pathname, err);
      sendJSON(res, 500, { error: 'Something went wrong on the server.' });
    }
  }
  return true;
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const handled = await handleAPI(req, res);
    if (!handled) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
    }
  });
}

const isDirectRun = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (isDirectRun) {
  createServer().listen(PORT, () => {
    console.log(`HireLens API listening on http://localhost:${PORT} (AI: ${aiProvider()})`);
  });
}
