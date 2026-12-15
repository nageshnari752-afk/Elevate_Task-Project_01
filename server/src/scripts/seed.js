import { pathToFileURL } from 'node:url';
import bcrypt from 'bcrypt';
import { connectDatabase, disconnectDatabase, initDatabaseIndexes } from '../config/db.js';
import { loadEnv } from '../config/env.js';
import { ALL_MODELS, Job, User } from '../models/index.js';
import { logger } from '../utils/logger.js';

const DEMO_USERS = [
  {
    demoKey: 'demo-client-1',
    name: 'Aarav Mehta',
    email: 'client@example.test',
    passwordPlain: 'DemoClient#123',
    role: 'client',
    bio: 'Product Manager at a B2B SaaS studio hiring specialist engineers and designers.',
    location: 'Bengaluru, India',
    skills: [],
    experienceLevel: '',
    portfolioLinks: [],
    displayHourlyRateMinor: null,
  },
  {
    demoKey: 'demo-freelancer-1',
    name: 'Priya Sharma',
    email: 'freelancer@example.test',
    passwordPlain: 'DemoTalent#123',
    role: 'freelancer',
    bio: 'Full-stack MERN & UI developer with 4+ years shipping responsive SaaS dashboards and REST APIs.',
    location: 'Pune, India',
    skills: ['React', 'Node.js', 'Express', 'MongoDB', 'Tailwind CSS', 'TypeScript'],
    experienceLevel: 'intermediate',
    portfolioLinks: ['https://github.com/priya-sharma-demo'],
    displayHourlyRateMinor: 120000,
  },
  {
    demoKey: 'demo-freelancer-2',
    name: 'Rohan Verma',
    email: 'freelancer2@example.test',
    passwordPlain: 'DemoTalent#456',
    role: 'freelancer',
    bio: 'Data engineer and AI/ML specialist building Python APIs, BI dashboards, and support chatbots.',
    location: 'Hyderabad, India',
    skills: ['Python', 'Flask', 'Power BI', 'SQL', 'OpenAI API', 'Figma'],
    experienceLevel: 'expert',
    portfolioLinks: ['https://github.com/rohan-verma-demo'],
    displayHourlyRateMinor: 150000,
  },
];

const DEMO_JOBS = [
  {
    demoKey: 'demo-job-portfolio',
    title: 'Responsive portfolio website',
    description:
      'Need a fast, accessible personal portfolio site built with React and Tailwind CSS, featuring project case studies, dark/light contrast compliance, and a clean contact form.',
    category: 'Web Development',
    skills: ['React', 'Tailwind CSS', 'Responsive Design', 'Accessibility'],
    budgetMinMinor: 500000,
    budgetMaxMinor: 1000000,
    durationDays: 10,
    experienceLevel: 'entry',
  },
  {
    demoKey: 'demo-job-ecommerce',
    title: 'E-commerce landing page',
    description:
      'Design and implement a high-converting D2C skincare product landing page with product showcase, FAQ accordion, mobile drawer navigation, and performance optimization.',
    category: 'Web Development',
    skills: ['React', 'Tailwind CSS', 'UI/UX', 'SEO'],
    budgetMinMinor: 800000,
    budgetMaxMinor: 1500000,
    durationDays: 14,
    experienceLevel: 'intermediate',
  },
  {
    demoKey: 'demo-job-powerbi',
    title: 'Power BI sales dashboard',
    description:
      'Build an interactive regional sales & cohort retention Power BI dashboard from cleaned CSV/SQL exports, including executive KPI cards and drill-down filters.',
    category: 'Data Science',
    skills: ['Power BI', 'DAX', 'SQL', 'Data Visualization'],
    budgetMinMinor: 400000,
    budgetMaxMinor: 800000,
    durationDays: 7,
    experienceLevel: 'intermediate',
  },
  {
    demoKey: 'demo-job-flask',
    title: 'Python Flask REST API',
    description:
      'Develop a documented REST API service in Python Flask with PostgreSQL/MongoDB persistence, JWT authentication, input validation, and Pytest unit coverage.',
    category: 'Web Development',
    skills: ['Python', 'Flask', 'REST API', 'Pytest'],
    budgetMinMinor: 700000,
    budgetMaxMinor: 1200000,
    durationDays: 12,
    experienceLevel: 'intermediate',
  },
  {
    demoKey: 'demo-job-mobile-ui',
    title: 'Mobile app UI design',
    description:
      'Create a complete Figma design system and 12 key screens for a personal expense tracking mobile app, covering onboarding, transactions, budgets, and analytics.',
    category: 'UI/UX Design',
    skills: ['Figma', 'Mobile UI', 'Design Systems', 'Prototyping'],
    budgetMinMinor: 600000,
    budgetMaxMinor: 1200000,
    durationDays: 10,
    experienceLevel: 'intermediate',
  },
  {
    demoKey: 'demo-job-ai-chatbot',
    title: 'AI customer support chatbot',
    description:
      'Build a retrieval-augmented customer support widget with fallback escalation to human tickets, prompt guardrails, and conversation logging.',
    category: 'AI & ML',
    skills: ['Python', 'RAG', 'Node.js', 'NLP'],
    budgetMinMinor: 1000000,
    budgetMaxMinor: 2000000,
    durationDays: 21,
    experienceLevel: 'expert',
  },
];

export async function seedDemoData({ skipConnection = false } = {}) {
  const env = loadEnv();
  if (env.NODE_ENV === 'production') {
    throw new Error('Demo seed script refuses to run when NODE_ENV=production.');
  }
  if (!env.DEMO_SEED_ENABLED && process.env.SEED_ON_BOOT !== 'true') {
    throw new Error('Set DEMO_SEED_ENABLED=true in .env before running npm run seed.');
  }

  if (!skipConnection) {
    await connectDatabase(env.MONGODB_URI);
    await initDatabaseIndexes(ALL_MODELS);
  }

  const userByKey = {};
  for (const spec of DEMO_USERS) {
    let user = await User.findOne({
      $or: [{ demoKey: spec.demoKey }, { email: spec.email }],
    });

    if (!user) {
      const passwordHash = await bcrypt.hash(spec.passwordPlain, 12);
      user = await User.create({
        demoKey: spec.demoKey,
        name: spec.name,
        email: spec.email,
        passwordHash,
        role: spec.role,
        bio: spec.bio,
        location: spec.location,
        skills: spec.skills,
        experienceLevel: spec.experienceLevel,
        portfolioLinks: spec.portfolioLinks,
        displayHourlyRateMinor: spec.displayHourlyRateMinor,
      });
    }
    userByKey[spec.demoKey] = user;
  }

  const clientUser = userByKey['demo-client-1'];
  let seededJobs = 0;

  for (const jobSpec of DEMO_JOBS) {
    const existing = await Job.findOne({ demoKey: jobSpec.demoKey });
    if (!existing) {
      await Job.create({
        demoKey: jobSpec.demoKey,
        clientId: clientUser._id,
        title: jobSpec.title,
        description: jobSpec.description,
        category: jobSpec.category,
        skills: jobSpec.skills,
        budgetMinMinor: jobSpec.budgetMinMinor,
        budgetMaxMinor: jobSpec.budgetMaxMinor,
        currency: 'INR',
        durationDays: jobSpec.durationDays,
        experienceLevel: jobSpec.experienceLevel,
        status: 'OPEN',
        revision: 0,
      });
      seededJobs += 1;
    }
  }

  logger.info('Demo seed completed idempotently', {
    usersEnsured: Object.keys(userByKey).length,
    newJobsCreated: seededJobs,
  });

  if (!skipConnection) {
    await disconnectDatabase();
  }
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  seedDemoData()
    .then(() => {
      console.log('Seed completed successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exit(1);
    });
}
