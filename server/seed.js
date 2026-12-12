import { db, q, parseJSON, profileToJSON, jobToJSON } from './db.js';
import { hashPassword } from './auth.js';
import { matchJob } from './ai.js';

const force = process.argv.includes('--force');
const existing = q.get('SELECT COUNT(*) as n FROM users').n;
if (existing > 0 && !force) {
  console.log(`Database already has ${existing} users. Use "pnpm seed -- --force" to reset.`);
  process.exit(0);
}

if (force) {
  db.exec('DELETE FROM ai_logs; DELETE FROM sessions; DELETE FROM applications; DELETE FROM jobs; DELETE FROM profiles; DELETE FROM users;');
  db.exec("DELETE FROM sqlite_sequence WHERE name IN ('users','jobs','applications','sessions','ai_logs');");
}

const PASSWORD = 'Demo@1234';
const hash = hashPassword(PASSWORD);

function addUser(name, email, role, company = null, createdDaysAgo = 120) {
  const r = q.run(
    `INSERT INTO users (email, password_hash, name, role, company, created_at) VALUES (?,?,?,?,?, datetime('now', ?))`,
    email,
    hash,
    name,
    role,
    company,
    `-${createdDaysAgo} days`
  );
  const id = Number(r.lastInsertRowid);
  q.run('INSERT INTO profiles (user_id, updated_at) VALUES (?, datetime(\'now\'))', id);
  return id;
}

function addProfile(userId, p) {
  q.run(
    `UPDATE profiles SET headline=?, bio=?, skills=?, education=?, experience=?, resume_text=?, location=?, phone=?, links=?, updated_at=datetime('now') WHERE user_id=?`,
    p.headline,
    p.bio,
    JSON.stringify(p.skills || []),
    p.education || '',
    p.experience || '',
    p.resume || '',
    p.location || '',
    p.phone || '',
    p.links || '',
    userId
  );
}

/* ------------------------------ users ------------------------------ */

const adminId = addUser('Placement Cell', 'admin@hirelens.dev', 'admin', 'Vertex Institute of Technology', 200);

const recruiters = {
  nimbus: addUser('Priya Nair', 'priya@nimbuslabs.dev', 'recruiter', 'Nimbus Labs', 150),
  payflow: addUser('Arjun Verma', 'arjun@payflow.dev', 'recruiter', 'PayFlow', 140),
  dataspring: addUser('Meera Krishnan', 'meera@dataspring.dev', 'recruiter', 'DataSpring', 130),
  pixelforge: addUser('Ishaan Roy', 'ishaan@pixelforge.dev', 'recruiter', 'PixelForge', 120),
  cloudkite: addUser('Tara Bose', 'tara@cloudkite.dev', 'recruiter', 'CloudKite', 110),
  orbit: addUser('Vikram Sethi', 'vikram@orbithealth.dev', 'recruiter', 'Orbit Health', 100),
};

const students = {
  aarav: addUser('Aarav Sharma', 'aarav@student.dev', 'student', null, 90),
  diya: addUser('Diya Patel', 'diya@student.dev', 'student', null, 85),
  rohan: addUser('Rohan Mehta', 'rohan@student.dev', 'student', null, 80),
  sneha: addUser('Sneha Iyer', 'sneha@student.dev', 'student', null, 75),
  kabir: addUser('Kabir Khan', 'kabir@student.dev', 'student', null, 70),
  ananya: addUser('Ananya Rao', 'ananya@student.dev', 'student', null, 60),
};

addProfile(students.aarav, {
  headline: 'Frontend Developer · React & TypeScript',
  bio: 'Final-year CSE student at VIT Vellore. I build fast, accessible web apps and care about the small details that make interfaces feel right. Currently exploring design systems and web performance.',
  skills: ['react', 'typescript', 'javascript', 'tailwind css', 'node.js', 'git', 'figma', 'rest api'],
  education: 'B.Tech Computer Science, VIT Vellore (2022–2026) · CGPA 8.9/10',
  experience: 'Frontend Intern at a local startup — rebuilt the customer dashboard in React + TypeScript, cut first load time by 38% and shipped 14 reusable components used across 3 products.',
  resume: `AARAV SHARMA
Frontend Developer · Vellore, India · aarav@student.dev · +91 98765 43210 · github.com/aarav

EDUCATION
B.Tech Computer Science, VIT Vellore, 2022-2026, CGPA 8.9/10

EXPERIENCE
Frontend Intern, Nexa Studio (May 2025 - Aug 2025)
- Rebuilt customer dashboard in React + TypeScript, reducing first load time by 38%
- Built 14 reusable components adopted across 3 products
- Improved Lighthouse accessibility score from 72 to 96

PROJECTS
CampusCart - marketplace for hostel students (React, Node.js, MongoDB), 1,200+ registered users
DevFolio - portfolio generator with 40+ templates, 3k monthly visitors

SKILLS
React, TypeScript, JavaScript, Tailwind CSS, Node.js, Git, Figma, REST APIs`,
  location: 'Vellore, Tamil Nadu',
  phone: '+91 98765 43210',
  links: 'github.com/aarav · linkedin.com/in/aaravsharma',
});

addProfile(students.diya, {
  headline: 'Data Analyst · Python, SQL & ML',
  bio: 'IT senior at NIT Surat who likes turning messy data into decisions. Built churn models, dashboards and a small recommendation engine for the college library.',
  skills: ['python', 'pandas', 'sql', 'scikit-learn', 'machine learning', 'data visualization', 'statistics', 'excel'],
  education: 'B.Tech Information Technology, NIT Surat (2022–2026) · CGPA 8.6/10',
  experience: 'Data Analyst Intern at a fintech — analysed 2 years of transaction data in SQL and Python, built a churn model that flagged 23% of at-risk users with 81% precision.',
  resume: `DIYA PATEL
Data Analyst · Surat, India · diya@student.dev

EDUCATION
B.Tech Information Technology, NIT Surat, 2022-2026, CGPA 8.6/10

EXPERIENCE
Data Analyst Intern, FinEdge (Jun 2025 - Sep 2025)
- Analysed 2 years of transactions with SQL and pandas
- Built churn prediction model (scikit-learn) with 81% precision
- Automated weekly reporting, saving 6 hours per week

PROJECTS
Library Recommender - collaborative filtering, 4,500 borrow records
COVID Dashboard - Plotly dashboard with 12 interactive charts

SKILLS
Python, Pandas, SQL, scikit-learn, Machine Learning, Data Visualization, Statistics, Excel`,
  location: 'Surat, Gujarat',
  phone: '+91 91234 56780',
  links: 'github.com/diyapatel',
});

addProfile(students.rohan, {
  headline: 'Backend Developer · Java & Spring Boot',
  bio: 'BCA final year at Christ University. I enjoy designing APIs, writing tests, and figuring out why production breaks at 2am.',
  skills: ['java', 'spring boot', 'mysql', 'docker', 'rest api', 'git', 'linux', 'sql'],
  education: 'Bachelor of Computer Applications, Christ University (2023–2026) · CGPA 8.2/10',
  experience: 'Backend Intern at a logistics startup — built 9 REST endpoints for driver allocation in Spring Boot, wrote integration tests covering 84% of the module.',
  resume: `ROHAN MEHTA
Backend Developer · Bengaluru, India · rohan@student.dev

EDUCATION
BCA, Christ University, 2023-2026, CGPA 8.2/10

EXPERIENCE
Backend Intern, LoadRun (May 2025 - Jul 2025)
- Built 9 REST endpoints for driver allocation with Spring Boot and MySQL
- Raised module test coverage to 84% with JUnit integration tests
- Containerised the service with Docker for staging deploys

PROJECTS
CampusBus - bus tracking API handling 300 requests/min
ShortLink - URL shortener with Redis caching

SKILLS
Java, Spring Boot, MySQL, Docker, REST APIs, Git, Linux, SQL`,
  location: 'Bengaluru, Karnataka',
  phone: '+91 99887 76655',
  links: 'github.com/rohanmehta',
});

addProfile(students.sneha, {
  headline: 'Product Designer · UI/UX & Prototyping',
  bio: 'Design student at NID, focused on product design for early-stage teams. I run quick usability tests, sketch flows, and ship polished Figma prototypes.',
  skills: ['figma', 'ui design', 'ux design', 'user research', 'prototyping', 'design systems', 'graphic design'],
  education: 'B.Des Interaction Design, National Institute of Design (2022–2026)',
  experience: 'Design Intern at a health app — redesigned the onboarding flow, lifting completion from 54% to 79% across 2 usability rounds with 18 participants.',
  resume: `SNEHA IYER
Product Designer · Ahmedabad, India · sneha@student.dev

EDUCATION
B.Des Interaction Design, National Institute of Design, 2022-2026

EXPERIENCE
Design Intern, CareLoop Health (Jun 2025 - Sep 2025)
- Redesigned onboarding; completion rose from 54% to 79%
- Ran 2 usability rounds with 18 participants
- Built a 60-component design system in Figma

PROJECTS
Transit App - end-to-end case study, 3 user personas, hi-fi prototype
NID Fest Website - 12k visits in 5 days

SKILLS
Figma, UI Design, UX Design, User Research, Prototyping, Design Systems, Graphic Design`,
  location: 'Ahmedabad, Gujarat',
  phone: '+91 97890 12345',
  links: 'sneha.design · linkedin.com/in/snehaiyer',
});

addProfile(students.kabir, {
  headline: 'ML Engineer · NLP & LLMs',
  bio: 'ECE senior at IIIT Hyderabad. Trained small language models, built retrieval pipelines, and spent too many nights tuning learning rates.',
  skills: ['python', 'pytorch', 'nlp', 'llm', 'machine learning', 'deep learning', 'pandas', 'docker', 'git'],
  education: 'B.Tech Electronics & Communication, IIIT Hyderabad (2022–2026) · CGPA 9.1/10',
  experience: 'Research Intern at an AI lab — fine-tuned a 7B parameter model for legal document summarisation, improving ROUGE-L by 6.4 points on an internal benchmark.',
  resume: `KABIR KHAN
ML Engineer · Hyderabad, India · kabir@student.dev

EDUCATION
B.Tech ECE, IIIT Hyderabad, 2022-2026, CGPA 9.1/10

EXPERIENCE
Research Intern, Lumen AI Lab (May 2025 - Aug 2025)
- Fine-tuned a 7B model for legal summarisation, +6.4 ROUGE-L
- Built a retrieval pipeline over 40k documents using embeddings
- Reduced inference latency 2.1x with quantisation

PROJECTS
IndicRAG - multilingual document QA over Hindi and Telugu corpora
TinyGPT - character-level transformer trained from scratch

SKILLS
Python, PyTorch, NLP, LLMs, Machine Learning, Deep Learning, Pandas, Docker, Git`,
  location: 'Hyderabad, Telangana',
  phone: '+91 90909 80808',
  links: 'github.com/kabirkhan · kabir.ml',
});

addProfile(students.ananya, {
  headline: 'Marketing & Growth · Content, SEO',
  bio: 'BBA final year at NMIMS Mumbai. I have run social campaigns for two campus brands and like numbers as much as words.',
  skills: ['digital marketing', 'seo', 'content writing', 'social media', 'copywriting', 'excel', 'market research', 'communication'],
  education: 'BBA Marketing, NMIMS Mumbai (2023–2026) · CGPA 8.4/10',
  experience: 'Marketing Intern at a D2C brand — grew Instagram from 4k to 21k followers in 5 months and wrote 40+ SEO articles driving 18k monthly organic sessions.',
  resume: `ANANYA RAO
Marketing & Growth · Mumbai, India · ananya@student.dev

EDUCATION
BBA Marketing, NMIMS Mumbai, 2023-2026, CGPA 8.4/10

EXPERIENCE
Marketing Intern, Bloom & Co (Apr 2025 - Sep 2025)
- Grew Instagram from 4k to 21k followers in 5 months
- Wrote 40+ SEO articles, 18k monthly organic sessions
- Ran 12 influencer collaborations with 3.4% avg conversion

PROJECTS
Campus Brand Study - survey of 300 students on purchase intent
Newsletter - 2,800 subscribers, 41% open rate

SKILLS
Digital Marketing, SEO, Content Writing, Social Media, Copywriting, Excel, Market Research, Communication`,
  location: 'Mumbai, Maharashtra',
  phone: '+91 88990 11223',
  links: 'linkedin.com/in/ananyarao',
});

/* ------------------------------ jobs ------------------------------ */

const jobs = [
  {
    recruiter: recruiters.nimbus, title: 'Frontend Engineer (React)', company: 'Nimbus Labs', type: 'job', mode: 'hybrid',
    location: 'Bengaluru, Karnataka', salary_min: 800000, salary_max: 1400000, daysAgo: 2, status: 'approved',
    skills: ['react', 'typescript', 'javascript', 'tailwind css', 'rest api', 'git'],
    description: `We're building the next generation of collaborative workspaces at Nimbus Labs.

As a Frontend Engineer, you'll own user-facing features end to end — from Figma handoff to production. You'll work closely with design and backend in a small team that ships weekly.

What you'll do
- Build accessible, responsive interfaces in React + TypeScript
- Turn design systems into reusable components
- Profile and improve performance on low-end devices
- Pair with designers on interaction details

What we're looking for
- Strong JavaScript/TypeScript fundamentals
- Production experience with React and component architecture
- Comfort with REST APIs and Git-based workflows
- Bonus: Tailwind CSS, testing, design systems

We hire for curiosity and craft. If you have shipped something real — a project, an internship, an open-source PR — show us.`,
  },
  {
    recruiter: recruiters.payflow, title: 'Backend Developer (Node.js)', company: 'PayFlow', type: 'job', mode: 'remote',
    location: 'Remote (India)', salary_min: 1000000, salary_max: 1800000, daysAgo: 4, status: 'approved',
    skills: ['node.js', 'javascript', 'postgresql', 'rest api', 'docker', 'redis', 'aws'],
    description: `PayFlow processes payments for 4,000+ small businesses. We are looking for a backend developer who sweats idempotency, retries and clear API contracts.

Responsibilities
- Design and ship REST APIs in Node.js (Express/Nest)
- Model data in PostgreSQL and keep queries fast
- Build reliable workers with Redis queues
- Own services in production on AWS

Requirements
- 0-2 years experience with Node.js and SQL
- Understanding of HTTP, auth and error handling
- Docker familiarity
- Bonus: payments or fintech exposure

You will review code daily, ship to production in week one, and learn why correctness beats cleverness in money systems.`,
  },
  {
    recruiter: recruiters.dataspring, title: 'Machine Learning Engineer', company: 'DataSpring', type: 'job', mode: 'hybrid',
    location: 'Hyderabad, Telangana', salary_min: 1200000, salary_max: 2200000, daysAgo: 3, status: 'approved',
    skills: ['python', 'pytorch', 'machine learning', 'nlp', 'llm', 'docker', 'pandas'],
    description: `DataSpring helps enterprises make sense of unstructured documents. Our ML team ships models that run on real customer data, not toy benchmarks.

You will
- Fine-tune and evaluate language models for extraction and summarisation
- Build evaluation sets that actually reflect production
- Take models from notebook to containerised service
- Work with product on failure modes and guardrails

You have
- Solid Python and PyTorch
- Practical NLP or LLM experience (coursework or projects count)
- Comfort with pandas and data cleaning
- Bonus: RAG pipelines, embeddings, MLOps

We care about honest evaluation and reproducible experiments.`,
  },
  {
    recruiter: recruiters.dataspring, title: 'Data Analyst Intern', company: 'DataSpring', type: 'internship', mode: 'remote',
    location: 'Remote (India)', stipend: 25000, salary_min: null, salary_max: null, daysAgo: 1, status: 'approved',
    skills: ['python', 'sql', 'pandas', 'data visualization', 'statistics', 'excel'],
    description: `Six-month paid internship with the analytics team at DataSpring.

What you'll do
- Write SQL to answer product questions
- Build dashboards the team actually uses
- Clean and document messy datasets
- Present findings in a weekly review

What we look for
- SQL and Python/pandas basics
- Curiosity about why numbers move
- Clear written communication
- Any dashboard project you can walk us through

Stipend ₹25,000/month, fully remote, with a path to a full-time offer.`,
  },
  {
    recruiter: recruiters.pixelforge, title: 'Product Design Intern', company: 'PixelForge', type: 'internship', mode: 'hybrid',
    location: 'Mumbai, Maharashtra', stipend: 20000, daysAgo: 5, status: 'approved',
    skills: ['figma', 'ui design', 'ux design', 'user research', 'prototyping'],
    description: `PixelForge is a 20-person studio designing fintech and health products.

As a design intern you'll
- Sketch flows and build hi-fi prototypes in Figma
- Sit in on client calls and turn feedback into iterations
- Run small usability tests and synthesise findings
- Contribute to our design system

We're looking for
- A portfolio with at least 2 end-to-end case studies
- Strong visual craft and typography
- Curiosity about research, not just screens

Stipend ₹20,000/month for 6 months, 3 days a week in our Bandra studio.`,
  },
  {
    recruiter: recruiters.orbit, title: 'Android Developer', company: 'Orbit Health', type: 'job', mode: 'onsite',
    location: 'Pune, Maharashtra', salary_min: 700000, salary_max: 1200000, daysAgo: 7, status: 'approved',
    skills: ['kotlin', 'android', 'rest api', 'git', 'firebase', 'testing'],
    description: `Orbit Health builds patient-facing apps used in 300+ clinics.

Role
- Build and maintain Android features in Kotlin
- Integrate REST APIs and offline-first sync
- Improve crash-free rate and startup time
- Work with QA and clinical teams on edge cases

You bring
- Kotlin and Android fundamentals (Jetpack Compose is a plus)
- Understanding of lifecycle, background work and storage
- Empathy for users who are not tech-savvy

Healthcare experience is not required. Reliability is.`,
  },
  {
    recruiter: recruiters.cloudkite, title: 'Full Stack Developer', company: 'CloudKite', type: 'job', mode: 'remote',
    location: 'Remote (India)', salary_min: 900000, salary_max: 1600000, daysAgo: 6, status: 'approved',
    skills: ['react', 'node.js', 'typescript', 'postgresql', 'docker', 'aws', 'rest api'],
    description: `CloudKite is a developer tooling startup. Small team, wide surface area.

You'll
- Ship features across React frontend and Node.js backend
- Design schemas and APIs that other developers use
- Improve developer experience: docs, SDKs, examples
- Own features from spec to on-call

We want
- TypeScript across the stack
- Comfort with SQL and API design
- Bias for shipping small and iterating
- Bonus: open-source contributions

Fully remote, async-first, quarterly team offsites.`,
  },
  {
    recruiter: recruiters.nimbus, title: 'Digital Marketing Intern', company: 'Nimbus Labs', type: 'internship', mode: 'onsite',
    location: 'New Delhi, Delhi', stipend: 15000, daysAgo: 9, status: 'approved',
    skills: ['digital marketing', 'seo', 'content writing', 'social media', 'copywriting', 'excel'],
    description: `Join Nimbus Labs' growth team for a 3-month internship.

You'll
- Write and schedule social content
- Research keywords and draft SEO briefs
- Track campaign performance in spreadsheets
- Help run webinars and community events

You have
- Clear writing and a feel for what makes people click
- Basic SEO understanding
- Comfort with numbers and Excel

Stipend ₹15,000/month. Great writers with no marketing background are welcome.`,
  },
  {
    recruiter: recruiters.cloudkite, title: 'DevOps Engineer', company: 'CloudKite', type: 'job', mode: 'remote',
    location: 'Remote (India)', salary_min: 1000000, salary_max: 2000000, daysAgo: 11, status: 'approved',
    skills: ['docker', 'kubernetes', 'aws', 'terraform', 'ci/cd', 'linux', 'bash'],
    description: `Own the infrastructure that ships CloudKite to thousands of developers.

Responsibilities
- Maintain Kubernetes clusters and CI/CD pipelines
- Codify infrastructure with Terraform
- Improve observability: metrics, logs, alerts
- Reduce deploy time and blast radius

Requirements
- Linux fundamentals and scripting
- Docker and at least one cloud provider
- Understanding of networking and TLS
- Bonus: Terraform, GitHub Actions, cost optimisation

You'll have real ownership and a pager rotation with a human on-call policy.`,
  },
  {
    recruiter: recruiters.payflow, title: 'Business Analyst', company: 'PayFlow', type: 'job', mode: 'hybrid',
    location: 'Gurugram, Haryana', salary_min: 800000, salary_max: 1300000, daysAgo: 13, status: 'approved',
    skills: ['business analysis', 'sql', 'excel', 'communication', 'agile', 'jira', 'market research'],
    description: `PayFlow's merchant team needs an analyst who can translate messy operations into clear requirements.

You'll
- Map merchant onboarding journeys and find drop-offs
- Write crisp specs and acceptance criteria
- Query data in SQL to validate assumptions
- Run sprint rituals with engineering and design

We're looking for
- Structured thinking and strong writing
- SQL and spreadsheet fluency
- Comfort pushing back with evidence
- Bonus: fintech or consulting internship

This is a bridge role — you'll be in rooms with product, sales and engineering every week.`,
  },
  {
    recruiter: recruiters.pixelforge, title: 'UI/UX Designer', company: 'PixelForge', type: 'job', mode: 'hybrid',
    location: 'Bengaluru, Karnataka', salary_min: 600000, salary_max: 1100000, daysAgo: 15, status: 'approved',
    skills: ['figma', 'ui design', 'ux design', 'design systems', 'prototyping', 'user research'],
    description: `We're hiring a UI/UX designer to work across two product teams at PixelForge.

What the role looks like
- Own flows from problem framing to polished UI
- Maintain and extend our design system in Figma
- Partner with engineers on feasibility and handoff
- Run lightweight research to de-risk decisions

What we value
- Craft: spacing, type, states, edge cases
- Clarity in writing and presentation
- Comfort with ambiguity and fast iteration
- A portfolio that shows your thinking, not just screens

Hybrid: 2 days in our Indiranagar studio.`,
  },
  {
    recruiter: recruiters.orbit, title: 'Cybersecurity Intern', company: 'Orbit Health', type: 'internship', mode: 'onsite',
    location: 'Chennai, Tamil Nadu', stipend: 18000, daysAgo: 18, status: 'approved',
    skills: ['cybersecurity', 'linux', 'computer networks', 'python', 'bash'],
    description: `Orbit Health is looking for a security intern to help keep patient data safe.

You'll
- Assist with vulnerability scans and triage
- Review access logs and write up findings
- Help maintain security documentation
- Shadow incident response drills

You have
- Networking and Linux basics
- Curiosity about how systems break
- Scripting ability in Python or Bash
- Bonus: CTF experience, security coursework

Stipend ₹18,000/month for 6 months, based in Chennai.`,
  },
  {
    recruiter: recruiters.nimbus, title: 'Junior React Developer', company: 'Nimbus Labs', type: 'job', mode: 'onsite',
    location: 'Bengaluru, Karnataka', salary_min: 600000, salary_max: 900000, daysAgo: 21, status: 'approved',
    skills: ['react', 'javascript', 'css', 'git'],
    description: `Nimbus Labs is expanding its web team and hiring a junior React developer to work on customer-facing surfaces.

You will build components, fix bugs, and learn our design system. This is a great first role for someone with strong fundamentals and a portfolio of small projects.

Requirements: React basics, JavaScript, CSS, Git.`,
  },
  {
    recruiter: recruiters.nimbus, title: 'Growth Marketing Intern', company: 'Nimbus Labs', type: 'internship', mode: 'remote',
    location: 'Remote (India)', stipend: 12000, daysAgo: 0, status: 'pending',
    skills: ['digital marketing', 'social media', 'content writing', 'seo'],
    description: `Nimbus Labs is looking for a growth marketing intern to help us launch our community program.

You'll write launch content, run experiments across LinkedIn and Instagram, and report on what actually moves signups. This is a hands-on role for someone who likes shipping ideas weekly and reading the numbers afterwards.

Requirements: strong writing, basic analytics, curiosity. 3-month remote internship, ₹12,000/month stipend.`,
  },
  {
    recruiter: recruiters.dataspring, title: 'Data Science Intern', company: 'DataSpring', type: 'internship', mode: 'remote',
    location: 'Remote (India)', stipend: 30000, daysAgo: 2, status: 'approved',
    skills: ['python', 'machine learning', 'sql', 'statistics', 'pandas', 'scikit-learn'],
    description: `Work with the applied ML team at DataSpring for six months.

You will
- Build and evaluate models on real customer datasets
- Write reproducible notebooks and clean training scripts
- Present results to non-technical stakeholders
- Help maintain our internal evaluation suite

You have
- Python, pandas and scikit-learn experience
- Solid statistics fundamentals
- At least one ML project you can explain end to end

Stipend ₹30,000/month, fully remote, with mentorship from senior ML engineers.`,
  },
  {
    recruiter: recruiters.payflow, title: 'Business Intelligence Analyst', company: 'PayFlow', type: 'job', mode: 'hybrid',
    location: 'Gurugram, Haryana', salary_min: 900000, salary_max: 1400000, daysAgo: 5, status: 'approved',
    skills: ['sql', 'power bi', 'excel', 'data visualization', 'business analysis', 'communication'],
    description: `PayFlow's revenue team is hiring a BI analyst to own the dashboards leadership actually opens.

Responsibilities
- Model revenue and merchant data in SQL
- Build and maintain dashboards in Power BI
- Partner with sales and finance on weekly reporting
- Turn ambiguous questions into clear metrics

Requirements
- Strong SQL and spreadsheet skills
- Experience with a BI tool (Power BI preferred)
- Clear communication with non-technical stakeholders

Hybrid role, 3 days a week in Gurugram.`,
  },
  {
    recruiter: recruiters.cloudkite, title: 'QA Engineer (Intern)', company: 'CloudKite', type: 'internship', mode: 'remote',
    location: 'Remote (India)', stipend: 20000, daysAgo: 8, status: 'approved',
    skills: ['testing', 'javascript', 'git', 'problem solving', 'ci/cd'],
    description: `CloudKite is looking for a QA intern who likes breaking things carefully.

You'll
- Write and maintain end-to-end tests for our web app
- Triage bug reports and reproduce edge cases
- Add regression checks to our CI pipeline
- Work with engineers on release readiness

You have
- Basic JavaScript and Git
- Attention to detail and clear bug write-ups
- Curiosity about how systems fail

Stipend ₹20,000/month for 6 months. Remote-first team.`,
  },
  {
    recruiter: recruiters.pixelforge, title: 'Content & Community Intern', company: 'PixelForge', type: 'internship', mode: 'onsite',
    location: 'Mumbai, Maharashtra', stipend: 16000, daysAgo: 10, status: 'approved',
    skills: ['content writing', 'social media', 'copywriting', 'communication', 'seo'],
    description: `PixelForge is hiring a content and community intern for our studio brand.

You'll
- Write case studies and design breakdowns
- Run our Instagram and LinkedIn presence
- Help organise studio critiques and community events
- Track what content actually brings in leads

You have
- Strong writing and a portfolio of posts or articles
- Interest in design and technology
- Comfort posting publicly and taking feedback

Stipend ₹16,000/month, 4 days a week in Bandra.`,
  },
  {
    recruiter: recruiters.cloudkite, title: 'React Developer Intern', company: 'CloudKite', type: 'internship', mode: 'remote',
    location: 'Remote (India)', stipend: 22000, daysAgo: 1, status: 'approved',
    skills: ['react', 'javascript', 'typescript', 'css', 'git', 'rest api'],
    description: `Join CloudKite's product team as a React intern for six months.

You'll
- Build UI features from design specs in React + TypeScript
- Fix accessibility and responsive layout issues
- Write tests for the components you ship
- Review code with senior engineers twice a week

You have
- Solid JavaScript and React basics
- A portfolio project you can demo
- Curiosity about developer tooling

Stipend ₹22,000/month, fully remote. Strong performers convert to full-time.`,
  },
  {
    recruiter: recruiters.payflow, title: 'Junior Data Analyst', company: 'PayFlow', type: 'job', mode: 'onsite',
    location: 'Bengaluru, Karnataka', salary_min: 700000, salary_max: 1000000, daysAgo: 3, status: 'approved',
    skills: ['sql', 'python', 'excel', 'data visualization', 'statistics', 'communication'],
    description: `PayFlow is hiring a junior data analyst for the merchant success team.

You will
- Pull and clean data with SQL and Python
- Build weekly reports on merchant churn and activation
- Investigate anomalies and write short, clear findings
- Present to the merchant success leads every fortnight

You have
- SQL fundamentals and comfort with spreadsheets
- Python or R for analysis
- Curiosity and clear writing

Bengaluru office, 4 days a week. Great first role for a recent graduate.`,
  },
  {
    recruiter: recruiters.orbit, title: 'Android Intern', company: 'Orbit Health', type: 'internship', mode: 'onsite',
    location: 'Chennai, Tamil Nadu', stipend: 15000, daysAgo: 6, status: 'approved',
    skills: ['kotlin', 'android', 'git', 'rest api', 'problem solving'],
    description: `Orbit Health is hiring an Android intern to work on our patient app.

You'll
- Build screens in Kotlin and Jetpack Compose
- Connect features to REST APIs
- Fix crashes reported by clinics
- Write tests for critical flows

You have
- Kotlin or Java basics
- One Android project, coursework or personal
- Willingness to learn from code review

Stipend ₹15,000/month for 6 months in Chennai.`,
  },
  {
    recruiter: recruiters.nimbus, title: 'Growth Associate', company: 'Nimbus Labs', type: 'job', mode: 'hybrid',
    location: 'New Delhi, Delhi', salary_min: 600000, salary_max: 850000, daysAgo: 12, status: 'approved',
    skills: ['digital marketing', 'seo', 'content writing', 'social media', 'excel', 'communication'],
    description: `Nimbus Labs is hiring a growth associate to own our top-of-funnel experiments.

You will
- Run content, SEO and social experiments end to end
- Write landing page copy and briefs
- Report on signups, activation and cost per lead
- Work with design on campaign assets

You have
- 0-1 years in marketing, or a strong personal portfolio
- Sharp writing and comfort with numbers
- Bias for testing over debating

Hybrid role based in Delhi.`,
  },
];

const jobIds = {};
for (const j of jobs) {
  const r = q.run(
    `INSERT INTO jobs (recruiter_id, title, company, type, work_mode, location, salary_min, salary_max, stipend, description, skills, min_experience, status, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, datetime('now', ?))`,
    j.recruiter,
    j.title,
    j.company,
    j.type,
    j.mode,
    j.location,
    j.salary_min ?? null,
    j.salary_max ?? null,
    j.stipend ?? null,
    j.description,
    JSON.stringify(j.skills),
    0,
    j.status,
    `-${j.daysAgo} days`
  );
  jobIds[j.title] = Number(r.lastInsertRowid);
}

/* --------------------------- applications --------------------------- */

const apps = [
  [students.aarav, 'Frontend Engineer (React)', 'shortlisted', 25],
  [students.aarav, 'Full Stack Developer', 'interview', 18],
  [students.aarav, 'Junior React Developer', 'reviewing', 9],
  [students.diya, 'Data Analyst Intern', 'hired', 34],
  [students.diya, 'Machine Learning Engineer', 'reviewing', 12],
  [students.diya, 'Business Analyst', 'applied', 6],
  [students.rohan, 'Backend Developer (Node.js)', 'interview', 20],
  [students.rohan, 'DevOps Engineer', 'applied', 8],
  [students.rohan, 'Full Stack Developer', 'rejected', 30],
  [students.sneha, 'Product Design Intern', 'offer', 16],
  [students.sneha, 'UI/UX Designer', 'shortlisted', 10],
  [students.kabir, 'Machine Learning Engineer', 'reviewing', 7],
  [students.kabir, 'Data Analyst Intern', 'applied', 3],
  [students.ananya, 'Digital Marketing Intern', 'shortlisted', 11],
  [students.ananya, 'Business Analyst', 'applied', 4],
  [students.diya, 'Data Science Intern', 'reviewing', 2],
  [students.ananya, 'Content & Community Intern', 'shortlisted', 5],
  [students.rohan, 'QA Engineer (Intern)', 'applied', 2],
  [students.aarav, 'UI/UX Designer', 'withdrawn', 28],
];

for (const [studentId, title, status, daysAgo] of apps) {
  const jobId = jobIds[title];
  if (!jobId) continue;
  const job = jobToJSON(q.get('SELECT * FROM jobs WHERE id = ?', jobId));
  const profile = profileToJSON(q.get('SELECT * FROM profiles WHERE user_id = ?', studentId));
  const match = matchJob(profile, job);
  q.run(
    `INSERT INTO applications (job_id, student_id, cover_letter, status, match_score, match_reason, created_at, updated_at)
     VALUES (?,?,?,?,?,?, datetime('now', ?), datetime('now', ?))`,
    jobId,
    studentId,
    '',
    status,
    match.score,
    match.summary,
    `-${daysAgo} days`,
    `-${Math.max(1, daysAgo - 3)} days`
  );
}

console.log('Seeded HireLens demo data.');
console.log(`  users: ${q.get('SELECT COUNT(*) n FROM users').n}`);
console.log(`  jobs: ${q.get('SELECT COUNT(*) n FROM jobs').n}`);
console.log(`  applications: ${q.get('SELECT COUNT(*) n FROM applications').n}`);
console.log(`\nDemo logins (password: ${PASSWORD})`);
console.log('  student   aarav@student.dev');
console.log('  student   diya@student.dev');
console.log('  recruiter priya@nimbuslabs.dev');
console.log('  admin     admin@hirelens.dev');
