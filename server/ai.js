import { q } from './db.js';

/* ============================================================
   Skill dictionary + aliases
   ============================================================ */

const SKILLS = [
  // languages
  'javascript', 'typescript', 'python', 'java', 'c++', 'c#', 'go', 'rust', 'ruby', 'php', 'kotlin', 'swift', 'dart', 'scala', 'r', 'matlab', 'sql', 'bash',
  // web
  'react', 'next.js', 'vue', 'angular', 'svelte', 'node.js', 'express', 'nestjs', 'django', 'flask', 'fastapi', 'spring boot', 'laravel', 'rails', 'graphql', 'rest api', 'html', 'css', 'tailwind css', 'sass', 'redux', 'react native', 'flutter', 'android', 'ios',
  // data / ai
  'machine learning', 'deep learning', 'nlp', 'computer vision', 'pytorch', 'tensorflow', 'scikit-learn', 'pandas', 'numpy', 'data analysis', 'data visualization', 'power bi', 'tableau', 'excel', 'statistics', 'llm', 'generative ai', 'prompt engineering', 'mlops', 'airflow', 'spark', 'hadoop', 'etl',
  // cloud / devops
  'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'terraform', 'jenkins', 'ci/cd', 'linux', 'git', 'github actions', 'nginx', 'redis', 'mongodb', 'postgresql', 'mysql', 'firebase', 'supabase', 'kafka', 'elasticsearch',
  // cs core
  'data structures', 'algorithms', 'operating systems', 'dbms', 'computer networks', 'system design', 'oop', 'microservices', 'testing', 'cybersecurity', 'blockchain', 'web3', 'solidity',
  // product / business
  'product management', 'project management', 'agile', 'scrum', 'jira', 'business analysis', 'market research', 'digital marketing', 'seo', 'content writing', 'copywriting', 'social media', 'branding', 'sales', 'crm', 'accounting', 'finance', 'financial modeling', 'hr', 'recruitment', 'operations', 'supply chain', 'customer success',
  // design
  'figma', 'ui design', 'ux design', 'user research', 'prototyping', 'photoshop', 'illustrator', 'after effects', 'motion design', 'graphic design', 'design systems',
  // soft
  'communication', 'leadership', 'teamwork', 'problem solving', 'critical thinking', 'time management', 'presentation', 'negotiation', 'mentoring',
];

const ALIASES = {
  js: 'javascript',
  ts: 'typescript',
  'nodejs': 'node.js',
  node: 'node.js',
  reactjs: 'react',
  'react.js': 'react',
  nextjs: 'next.js',
  'next': 'next.js',
  vuejs: 'vue',
  'vue.js': 'vue',
  angularjs: 'angular',
  postgres: 'postgresql',
  psql: 'postgresql',
  mongo: 'mongodb',
  k8s: 'kubernetes',
  ml: 'machine learning',
  ai: 'machine learning',
  dl: 'deep learning',
  'artificial intelligence': 'machine learning',
  sklearn: 'scikit-learn',
  'scikit learn': 'scikit-learn',
  tf: 'tensorflow',
  'powerbi': 'power bi',
  'springboot': 'spring boot',
  'rest': 'rest api',
  'restful api': 'rest api',
  'tailwind': 'tailwind css',
  tailwindcss: 'tailwind css',
  'ui/ux': 'ui design',
  ux: 'ux design',
  'c sharp': 'c#',
  'csharp': 'c#',
  'cpp': 'c++',
  'golang': 'go',
  'amazon web services': 'aws',
  'google cloud': 'gcp',
  'google cloud platform': 'gcp',
  cicd: 'ci/cd',
  'ci cd': 'ci/cd',
  'genai': 'generative ai',
  'gen ai': 'generative ai',
  'large language models': 'llm',
  'data structures and algorithms': 'data structures',
  dsa: 'data structures',
  figma: 'figma',
  'product manager': 'product management',
  pm: 'product management',
  'seo': 'seo',
  'digital marketing': 'digital marketing',
};

const STOPWORDS = new Set(`a an the and or but if then else for while of to in on at by with from as is are was were be been being this that these those it its we you your our their they he she them i me my will would can could should about into over under between within across per via not no nor so than too very just also more most such other some any each both few own same own very
job role work team company candidate candidates applicant applicants ideal looking seeking required requirements responsibilities skills experience years year month months ability able strong good excellent knowledge understanding familiarity plus preferred nice must have has had do does did done using use used build building develop developing developed create creating created help helping support supporting ensure ensuring including include includes etc`.split(/\s+/));

/* ============================================================
   Text utilities
   ============================================================ */

function stem(word) {
  if (word.length <= 3) return word;
  for (const suffix of ['ingly', 'edly', 'ing', 'ers', 'ies', 'ied', 'ed', 'ly', 'es', 's']) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 3) {
      let w = word.slice(0, -suffix.length);
      if (suffix === 'ies' || suffix === 'ied') w += 'y';
      return w;
    }
  }
  return word;
}

export function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#./\s-]/g, ' ')
    .split(/[\s/]+/)
    .map((t) => t.replace(/^[.-]+|[.-]+$/g, ''))
    .filter((t) => t.length > 1 && !STOPWORDS.has(t))
    .map(stem)
    .filter(Boolean);
}

export function normalizeSkill(raw) {
  const s = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!s) return '';
  return ALIASES[s] || s;
}

export function extractSkills(text) {
  const hay = ` ${String(text || '').toLowerCase().replace(/[^a-z0-9+#./\s-]/g, ' ').replace(/\s+/g, ' ')} `;
  const found = new Set();
  for (const skill of SKILLS) {
    const needle = ` ${skill} `;
    if (hay.includes(needle)) found.add(skill);
  }
  for (const [alias, target] of Object.entries(ALIASES)) {
    if (hay.includes(` ${alias} `)) found.add(target);
  }
  return [...found];
}

/* ============================================================
   Matching engine (local, deterministic)
   ============================================================ */

export function buildCorpus() {
  const rows = q.all(
    `SELECT skills, description FROM jobs WHERE status IN ('approved','pending') ORDER BY id DESC LIMIT 400`
  );
  return rows.map((r) => `${r.skills} ${r.description}`);
}

function idfMap(docs) {
  const df = new Map();
  const tokenized = docs.map((d) => tokenize(d));
  for (const tokens of tokenized) {
    for (const t of new Set(tokens)) df.set(t, (df.get(t) || 0) + 1);
  }
  const N = Math.max(docs.length, 1);
  const idf = new Map();
  for (const [term, count] of df) idf.set(term, Math.log((N + 2) / (count + 1)) + 1);
  return { idf, tokenized };
}

function vectorize(tokens, idf) {
  const tf = new Map();
  for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
  const vec = new Map();
  let norm = 0;
  for (const [term, count] of tf) {
    const w = (1 + Math.log(count)) * (idf.get(term) || 1);
    vec.set(term, w);
    norm += w * w;
  }
  return { vec, norm: Math.sqrt(norm) || 1 };
}

function cosine(a, b) {
  let dot = 0;
  const [small, large] = a.vec.size < b.vec.size ? [a, b] : [b, a];
  for (const [term, w] of small.vec) {
    const other = large.vec.get(term);
    if (other) dot += w * other;
  }
  return dot / (a.norm * b.norm);
}

export function jobText(job) {
  return [
    job.title,
    job.company,
    job.type === 'internship' ? 'internship intern' : 'full time job',
    (job.skills || []).join(' '),
    job.description,
  ].join('\n');
}

export function profileText(profile) {
  if (!profile) return '';
  return [
    profile.headline,
    profile.bio,
    (profile.skills || []).join(' '),
    profile.education,
    profile.experience,
    profile.resume_text,
  ].join('\n');
}

/**
 * Score a student profile against a job.
 * Returns { score, breakdown, matchedSkills, missingSkills, keywords, summary }
 */
export function matchJob(profile, job, corpusDocs = null) {
  const ptext = profileText(profile);
  const jtext = jobText(job);
  const pSkills = new Set((profile?.skills || []).map(normalizeSkill).filter(Boolean));
  for (const s of extractSkills(ptext)) pSkills.add(normalizeSkill(s));

  const jobSkills = [...new Set((job.skills || []).map(normalizeSkill).filter(Boolean))];
  const matched = [];
  const missing = [];
  for (const skill of jobSkills) {
    const hit = pSkills.has(skill) || ptext.toLowerCase().includes(skill);
    if (hit) matched.push(skill);
    else missing.push(skill);
  }

  const skillCoverage = jobSkills.length ? matched.length / jobSkills.length : 0;

  // Weighted coverage of the job's distinctive terms (rarer terms count more).
  const corpus = corpusDocs || buildCorpus();
  const { idf } = idfMap([...corpus, jtext, ptext]);
  // Focus on the job's most distinctive terms instead of every word in a long JD.
  const keyTerms = [...new Set(tokenize(jtext))]
    .map((term) => ({ term, weight: idf.get(term) || 1 }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 45);
  const pTokens = new Set(tokenize(ptext));
  let total = 0;
  let present = 0;
  for (const { term, weight } of keyTerms) {
    total += weight;
    if (pTokens.has(term)) present += weight;
  }
  const textCoverage = total ? present / total : 0;

  let completeness = 0;
  if (profile?.headline) completeness += 0.15;
  if ((profile?.bio || '').length > 60) completeness += 0.2;
  if ((profile?.education || '').length > 10) completeness += 0.2;
  if ((profile?.experience || '').length > 10) completeness += 0.2;
  if ((profile?.resume_text || '').length > 200) completeness += 0.25;

  // Skills dominate, description overlap refines, completeness adds a small nudge.
  // A strong profile rarely covers more than half of a long JD's terms, so scale against 0.5.
  const textFit = Math.min(textCoverage / 0.5, 1);
  const weighted = 0.7 * skillCoverage + 0.25 * textFit + 0.05 * completeness;
  const score = Math.max(4, Math.min(98, Math.round(100 * weighted)));

  // raw keywords from the job that the profile does not mention (for gap advice)
  const rawProfile = new Set(
    String(ptext).toLowerCase().replace(/[^a-z0-9+#./\s-]/g, ' ').split(/\s+/).filter(Boolean)
  );
  const freq = new Map();
  for (const w of String(job.description || '').toLowerCase().replace(/[^a-z0-9+#./\s-]/g, ' ').split(/\s+/)) {
    const word = w.replace(/^[.-]+|[.-]+$/g, '');
    if (word.length < 5 || STOPWORDS.has(word) || rawProfile.has(word) || /^\d+$/.test(word)) continue;
    freq.set(word, (freq.get(word) || 0) + 1);
  }
  const keywords = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w]) => w);

  let summary;
  if (!ptext.trim()) {
    summary = 'Add your skills and resume to unlock an accurate match score.';
  } else if (score >= 80) {
    summary = `Strong match — you cover ${matched.length} of ${jobSkills.length || 'the listed'} skills this role asks for.`;
  } else if (score >= 60) {
    summary = `Good match — ${matched.length} of ${jobSkills.length} key skills covered, with a few gaps worth closing.`;
  } else if (score >= 40) {
    summary = `Partial match — your background overlaps, but ${missing.length} listed skill${missing.length === 1 ? ' is' : 's are'} missing.`;
  } else {
    summary = 'Stretch role — the requirements are mostly outside your current profile. Consider upskilling first.';
  }

  return {
    score,
    breakdown: {
      skillCoverage: Math.round(skillCoverage * 100),
      textSimilarity: Math.round(textFit * 100),
      profileCompleteness: Math.round(completeness * 100),
    },
    matchedSkills: matched.slice(0, 12),
    missingSkills: missing.slice(0, 12),
    keywords,
    summary,
  };
}

/* ============================================================
   Local generators (fallbacks when no LLM key is configured)
   ============================================================ */

function firstName(profile, user) {
  return (user?.name || profile?.headline || 'there').split(' ')[0];
}

function topSkills(profile, limit = 3) {
  const skills = [...(profile?.skills || [])];
  if (!skills.length) return ['problem solving', 'communication', 'quick learning'];
  return skills.slice(0, limit);
}

export function localCoverLetter(user, profile, job) {
  const name = firstName(profile, user);
  const skills = topSkills(profile, 3);
  const matched = matchJob(profile, job).matchedSkills.slice(0, 3);
  const focus = matched.length ? matched : skills;
  const education = (profile?.education || '').split('\n')[0] || 'my coursework';
  const typeWord = job.type === 'internship' ? 'internship' : 'role';

  const firstSentence = (job.description.split(/(?<=[.!?])\s|\n/)[0] || '').trim().replace(/[.!?]$/, '');
  const focusLine = firstSentence
    ? `${firstSentence.charAt(0).toLowerCase()}${firstSentence.slice(1)}`
    : 'building products that people actually use';

  return `Dear ${job.company} Hiring Team,

I'm applying for the ${job.title} ${typeWord} because it lines up closely with what I've been building toward. The team's focus — ${focusLine} — is exactly the kind of environment where I do my best work.

Through ${education} and hands-on projects, I've developed practical strength in ${focus.join(', ')}. ${profile?.experience ? `Most recently, ${profile.experience.split(/[.\n]/)[0]?.trim()}.` : 'I learn fast, ship working prototypes, and ask for feedback early.'} I care about clean execution — not just finishing a task, but making sure it actually solves the user's problem.

What draws me to this ${typeWord} is the chance to contribute from day one while learning from a team that takes quality seriously. I'd bring ${skills[0] || 'a strong work ethic'}, curiosity, and a bias for measurable results.

Thank you for considering my application — I'd welcome the chance to talk about how I can help ${job.company}.

Best regards,
${user?.name || 'Applicant'}`;
}

export function localResumeReview(profile, job) {
  const text = profileText(profile);
  const words = text.split(/\s+/).filter(Boolean).length;
  const lower = text.toLowerCase();
  const metricHits = (text.match(/(\d+(\.\d+)?\s?%|\b\d{2,}\+?\s?(users|customers|students|projects|hours|people|downloads|clients)|\b(₹|rs\.?|\$)\s?\d+)/gi) || []).length;
  const actionVerbs = ['built', 'led', 'designed', 'developed', 'shipped', 'launched', 'improved', 'reduced', 'increased', 'automated', 'migrated', 'mentored', 'implemented', 'created', 'optimized'];
  const verbHits = actionVerbs.filter((v) => new RegExp(`\\b${v}`, 'i').test(text)).length;
  const sections = ['education', 'experience', 'project', 'skill'].filter((s) => lower.includes(s)).length;

  const checks = [];
  const tips = [];

  checks.push({
    label: 'Resume length',
    pass: words >= 180 && words <= 750,
    detail: `${words} words. Aim for 250–650 for a one-page student resume.`,
  });
  if (words < 180) tips.push('Add 2–3 project bullets with what you built, the stack, and the outcome.');
  if (words > 750) tips.push('Trim older or unrelated items — recruiters skim for relevance.');

  checks.push({
    label: 'Quantified impact',
    pass: metricHits >= 2,
    detail: metricHits ? `${metricHits} measurable result${metricHits > 1 ? 's' : ''} found.` : 'No numbers found.',
  });
  if (metricHits < 2) tips.push('Add numbers: "% faster", "12k users", "₹40k budget", "top 5 of 120 teams".');

  checks.push({
    label: 'Action verbs',
    pass: verbHits >= 3,
    detail: `${verbHits} strong action verb${verbHits === 1 ? '' : 's'} detected.`,
  });
  if (verbHits < 3) tips.push('Start bullets with verbs: Built, Led, Automated, Reduced — not "Responsible for".');

  checks.push({
    label: 'Core sections',
    pass: sections >= 3,
    detail: `${sections}/4 of Education, Experience, Projects, Skills found.`,
  });
  if (sections < 3) tips.push('Use clear section headings so ATS parsers and skimmers find your details.');

  const hasContact = /@/.test(text) || /\d{10}/.test(text);
  checks.push({
    label: 'Contact details',
    pass: hasContact,
    detail: hasContact ? 'Email or phone present.' : 'No email/phone found in the resume text.',
  });
  if (!hasContact) tips.push('Put email, phone and LinkedIn/GitHub at the top.');

  let missingKeywords = [];
  if (job) {
    const review = matchJob(profile, job);
    missingKeywords = review.missingSkills;
    checks.push({
      label: 'Role keyword match',
      pass: review.breakdown.skillCoverage >= 60,
      detail: `${review.breakdown.skillCoverage}% of "${job.title}" skills covered.`,
    });
    if (missingKeywords.length) {
      tips.push(`Weave in these job keywords where you genuinely have them: ${missingKeywords.slice(0, 5).join(', ')}.`);
    }
  }

  const passed = checks.filter((c) => c.pass).length;
  const score = Math.round((passed / checks.length) * 100);
  return { score, checks, tips, missingKeywords };
}

export function localInterviewQuestions(profile, job) {
  const skills = (job.skills?.length ? job.skills : topSkills(profile, 5)).slice(0, 6);
  const questions = [
    {
      category: 'Behavioural',
      question: `Tell me about yourself and why this ${job.type === 'internship' ? 'internship' : 'role'} at ${job.company} fits where you're heading.`,
      hint: '90 seconds: current stage → strongest proof → why this company.',
    },
    {
      category: 'Behavioural',
      question: 'Describe a project that failed or slipped. What did you own, and what changed afterwards?',
      hint: 'Pick a real setback, show ownership and a concrete fix — not a humblebrag.',
    },
  ];

  for (const skill of skills.slice(0, 4)) {
    questions.push({
      category: 'Technical',
      question: `Walk me through a project where you used ${skill}. What decisions did you make and what would you improve now?`,
      hint: 'Structure: context → constraint → your decision → result → what you learned.',
    });
  }

  questions.push({
    category: 'Role fit',
    question: `What part of this job description — "${(job.description || '').split(/[.\n]/)[0]?.slice(0, 80)}" — do you feel least ready for, and how would you close that gap?`,
    hint: 'Honest gap + a specific plan beats pretending you know everything.',
  });

  return { questions };
}

/* ============================================================
   Optional LLM (OpenAI-compatible) with local fallback
   ============================================================ */

export function aiProvider() {
  if (process.env.AI_DISABLED === '1') return 'local';
  return process.env.OPENAI_API_KEY ? 'llm' : 'local';
}

export function llmConfig() {
  return {
    base: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
    key: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  };
}

async function callLLM(system, user, { json = true, maxTokens = 900 } = {}) {
  const { base, key, model } = llmConfig();
  if (!key || process.env.AI_DISABLED === '1') return null;
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        temperature: 0.6,
        max_tokens: maxTokens,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) return null;
    if (!json) return text.trim();
    const cleaned = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

function logAI(userId, kind, provider) {
  try {
    q.run('INSERT INTO ai_logs (user_id, kind, provider) VALUES (?, ?, ?)', userId || null, kind, provider);
  } catch {
    /* logging must never break the request */
  }
}

export async function coverLetter(user, profile, job) {
  const local = localCoverLetter(user, profile, job);
  if (aiProvider() === 'local') {
    logAI(user?.id, 'cover-letter', 'local');
    return { text: local, provider: 'local' };
  }
  const result = await callLLM(
    'You are an expert career coach. Write a warm, specific, non-generic cover letter. No clichés, no "I am writing to apply". 4 short paragraphs, under 320 words. Return JSON {"text": "..."}',
    JSON.stringify({
      candidate: { name: user?.name, headline: profile?.headline, skills: profile?.skills, education: profile?.education, experience: profile?.experience, resume: (profile?.resume_text || '').slice(0, 3000) },
      job: { title: job.title, company: job.company, type: job.type, description: (job.description || '').slice(0, 3000), skills: job.skills },
    })
  );
  logAI(user?.id, 'cover-letter', result ? 'llm' : 'local');
  return { text: result?.text || local, provider: result ? 'llm' : 'local' };
}

export async function reviewResume(user, profile, job) {
  const local = localResumeReview(profile, job);
  if (aiProvider() === 'local') {
    logAI(user?.id, 'resume-review', 'local');
    return { ...local, provider: 'local' };
  }
  const result = await callLLM(
    'You are an ATS-aware resume reviewer for students. Be specific and blunt but kind. Return JSON {"score":0-100,"tips":["..."],"missingKeywords":["..."],"checks":[{"label":"","pass":true,"detail":""}]}',
    JSON.stringify({
      resume: profileText(profile).slice(0, 6000),
      targetJob: job ? { title: job.title, description: (job.description || '').slice(0, 2500), skills: job.skills } : null,
    })
  );
  logAI(user?.id, 'resume-review', result ? 'llm' : 'local');
  return result?.tips ? { ...result, provider: 'llm' } : { ...local, provider: 'local' };
}

export async function interviewQuestions(user, profile, job) {
  const local = localInterviewQuestions(profile, job);
  if (aiProvider() === 'local') {
    logAI(user?.id, 'interview', 'local');
    return { ...local, provider: 'local' };
  }
  const result = await callLLM(
    'You are a hiring manager. Create 6 interview questions mixing behavioural and technical, tailored to the candidate and job. Return JSON {"questions":[{"category":"","question":"","hint":""}]}',
    JSON.stringify({
      candidate: { skills: profile?.skills, resume: (profile?.resume_text || '').slice(0, 2500) },
      job: { title: job.title, company: job.company, description: (job.description || '').slice(0, 2500), skills: job.skills },
    })
  );
  logAI(user?.id, 'interview', result ? 'llm' : 'local');
  return result?.questions?.length ? { ...result, provider: 'llm' } : { ...local, provider: 'local' };
}

/* Parse a pasted job description into structured fields */
function annualise(value, unit) {
  if (!Number.isFinite(value)) return null;
  const u = String(unit || '').toLowerCase().replace(/^per\s+/, '');
  if (u === 'lpa' || u === 'lakh' || u === 'lakhs') return Math.round(value * 100000);
  if (u === 'k') return Math.round(value * 1000);
  if (u === 'month' || u === 'mo') return Math.round(value * 12);
  return Math.round(value);
}

export function parseJobDescription(text) {
  const raw = String(text || '');
  const lower = raw.toLowerCase();
  const skills = extractSkills(raw);
  const type = /intern|trainee|co-op|apprentice/.test(lower) ? 'internship' : 'job';
  const workMode = /fully remote|remote[- ]first|work from home|wfh|remote\b/.test(lower)
    ? 'remote'
    : /hybrid/.test(lower)
      ? 'hybrid'
      : 'onsite';

  let salaryMin = null;
  let salaryMax = null;
  const range = raw.match(/(?:₹|rs\.?|inr|\$)\s?([\d,.]+)\s*(?:-|–|to)\s*([\d,.]+)?\s*(k|lpa|lakhs?|per annum|pa|per month|monthly|month|mo)?/i);
  const single = raw.match(/(?:₹|rs\.?|inr|\$)\s?([\d,.]+)\s*(k|lpa|lakhs?|per annum|pa|per month|monthly|month|mo)?/i);
  if (range) {
    const unit = range[3] || single?.[2];
    salaryMin = annualise(Number(range[1].replace(/,/g, '')), unit);
    salaryMax = range[2] ? annualise(Number(range[2].replace(/,/g, '')), unit) : null;
  } else if (single) {
    const unit = single[2];
    salaryMin = annualise(Number(single[1].replace(/,/g, '')), unit);
  }
  if (salaryMin && salaryMax && salaryMax < salaryMin) [salaryMin, salaryMax] = [salaryMax, salaryMin];
  if (salaryMin && !salaryMax) salaryMax = Math.round(salaryMin * 1.25);

  const expMatch = lower.match(/(\d+)\s*\+?\s*(?:-\s*\d+\s*)?(?:years?|yrs?)/);
  const minExperience = expMatch ? Number(expMatch[1]) : 0;

  let title = '';
  const explicit = raw.match(/(?:job title|role|position|title)\s*[:\-]\s*([^\n]{2,80})/i);
  if (explicit) title = explicit[1].trim();
  if (!title) {
    const hiring = raw.match(/hiring\s+(?:an?\s+)?([A-Za-z0-9/&+.\- ]{2,60}?)(?=\s*(?:\(|,|\.|\bat\b|\bto\b|\bfor\b|$))/i);
    if (hiring) title = hiring[1].trim();
  }
  if (!title) {
    const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
    const first = lines.find((l) => l.length <= 90) || lines[0] || '';
    title = first.split(/(?<=\w)[.|·]\s/)[0].replace(/^[#*\-\s]+/, '').slice(0, 70);
  }
  title = title.replace(/\s+/g, ' ').replace(/[.,;:]$/, '');

  const companyMatch = raw.match(/(?:at|@|company[:\s]+)\s*([A-Z][A-Za-z0-9&.\- ]{2,40})/);
  const locationMatch = raw.match(/(?:location|based in|city|office)[:\s]+([A-Za-z ,\-]{2,40})/i);

  const stipend = type === 'internship' && salaryMin ? Math.round(salaryMin / 12) : null;

  return {
    title,
    stipend,
    company: companyMatch?.[1]?.trim() || '',
    type,
    work_mode: workMode,
    location: locationMatch?.[1]?.trim().replace(/[.,].*$/, '') || '',
    skills,
    salary_min: salaryMin,
    salary_max: salaryMax,
    min_experience: minExperience,
    inferred: {
      skills: skills.length,
      remote: workMode !== 'onsite',
      salary: !!salaryMin,
    },
  };
}
