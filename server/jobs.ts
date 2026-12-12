import type { InternshipListing, JobListing, UserSkill } from './types.ts';

interface CachedJobs {
  fetchedAt: number;
  listings: JobListing[];
  sourcesStatus: Array<{ provider: string; status: 'live' | 'unavailable' | 'unconfigured'; count: number; message: string }>;
}

let jobCache: CachedJobs | null = null;
const CACHE_TTL_MS = 10 * 60 * 1000;

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

const KNOWN_SKILLS = [
  'React', 'TypeScript', 'JavaScript', 'Node.js', 'Python', 'Java', 'Go', 'Rust',
  'SQL', 'PostgreSQL', 'MongoDB', 'Firebase', 'AWS', 'GCP', 'Azure', 'Docker',
  'Kubernetes', 'Terraform', 'GraphQL', 'REST API', 'Tailwind CSS', 'Next.js',
  'Vue', 'Angular', 'Django', 'FastAPI', 'Spring Boot', 'Machine Learning',
  'PyTorch', 'TensorFlow', 'Data Analysis', 'Pandas', 'Figma', 'Product Management',
  'CI/CD', 'Git', 'Linux', 'Cybersecurity', 'Microservices', 'Redis', 'Express'
];

function extractSkillsFromText(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const skill of KNOWN_SKILLS) {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (regex.test(lower)) {
      found.push(skill);
    }
  }
  return found.slice(0, 10);
}

function estimateExperienceYears(title: string, description: string): { years: number; label: string } {
  const combined = `${title} ${description}`;
  const match = combined.match(/(\d+(?:\.\d+)?)\+?\s*(?:-\s*\d+\s*)?years?(?:\s+of)?\s+(?:experience|exp)/i);
  if (match) {
    const years = Math.min(20, parseFloat(match[1]));
    return { years, label: `${years}+ years` };
  }
  const lowerTitle = title.toLowerCase();
  if (lowerTitle.includes('senior') || lowerTitle.includes('sr.') || lowerTitle.includes('lead') || lowerTitle.includes('staff')) {
    return { years: 4, label: '4+ years (Senior level)' };
  }
  if (lowerTitle.includes('principal') || lowerTitle.includes('architect') || lowerTitle.includes('director')) {
    return { years: 7, label: '7+ years' };
  }
  if (lowerTitle.includes('junior') || lowerTitle.includes('entry') || lowerTitle.includes('associate')) {
    return { years: 0.5, label: '0–1.5 years' };
  }
  return { years: 2, label: '1.5–3 years' };
}

function computeFreshness(publishedIso: string): string {
  const publishedMs = Date.parse(publishedIso);
  if (Number.isNaN(publishedMs)) return 'Recently listed';
  const diffDays = Math.max(0, Math.floor((Date.now() - publishedMs) / (1000 * 60 * 60 * 24)));
  if (diffDays === 0) return 'Posted today';
  if (diffDays === 1) return 'Posted 1 day ago';
  if (diffDays <= 7) return `Posted ${diffDays} days ago`;
  return `Posted ${Math.floor(diffDays / 7)}w ago`;
}

async function fetchRemotiveJobs(queryTerm?: string): Promise<{ jobs: JobListing[]; status: 'live' | 'unavailable'; message: string }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const url = queryTerm
      ? `https://remotive.com/api/remote-jobs?limit=35&search=${encodeURIComponent(queryTerm)}`
      : 'https://remotive.com/api/remote-jobs?limit=35';
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json', 'User-Agent': 'SkillTwin-Career-Platform/1.0' }
    });
    clearTimeout(timeout);
    if (!res.ok) {
      return { jobs: [], status: 'unavailable', message: `Remotive returned HTTP ${res.status}` };
    }
    const payload = await res.json() as { jobs?: Array<Record<string, unknown>> };
    const nowIso = new Date().toISOString();
    const jobs: JobListing[] = (payload.jobs || []).slice(0, 35).map((raw) => {
      const title = String(raw.title || 'Software Role');
      const company = String(raw.company_name || 'Hiring Company');
      const rawDesc = stripHtml(String(raw.description || ''));
      const tags = Array.isArray(raw.tags) ? raw.tags.map(String) : [];
      const extracted = extractSkillsFromText(`${title} ${rawDesc} ${tags.join(' ')}`);
      const exp = estimateExperienceYears(title, rawDesc);
      const publishedAt = String(raw.publication_date || nowIso);
      return {
        id: `remotive-${String(raw.id || Math.random().toString(36).slice(2))}`,
        title,
        company,
        location: String(raw.candidate_required_location || 'Remote (Worldwide)'),
        workMode: 'Remote',
        salary: raw.salary ? String(raw.salary) : 'Not disclosed by employer',
        requiredSkills: extracted.length > 0 ? extracted : tags.slice(0, 6),
        experienceRequiredYears: exp.years,
        experienceLabel: exp.label,
        description: rawDesc.slice(0, 480) + (rawDesc.length > 480 ? '...' : ''),
        source: 'Remotive Public API',
        applicationLink: String(raw.url || ''),
        publishedAt,
        retrievedAt: nowIso,
        freshnessLabel: computeFreshness(publishedAt),
        isDemoData: false,
      };
    });
    return { jobs, status: 'live', message: `Retrieved ${jobs.length} live remote listings from Remotive` };
  } catch (err) {
    return { jobs: [], status: 'unavailable', message: err instanceof Error ? err.message : 'Remotive API unreachable' };
  }
}

async function fetchArbeitnowJobs(): Promise<{ jobs: JobListing[]; status: 'live' | 'unavailable'; message: string }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const res = await fetch('https://www.arbeitnow.com/api/job-board-api', {
      signal: controller.signal,
      headers: { 'Accept': 'application/json', 'User-Agent': 'SkillTwin-Career-Platform/1.0' }
    });
    clearTimeout(timeout);
    if (!res.ok) {
      return { jobs: [], status: 'unavailable', message: `Arbeitnow returned HTTP ${res.status}` };
    }
    const payload = await res.json() as { data?: Array<Record<string, unknown>> };
    const nowIso = new Date().toISOString();
    const jobs: JobListing[] = (payload.data || []).slice(0, 25).map((raw) => {
      const title = String(raw.title || 'Technology Role');
      const company = String(raw.company_name || 'Employer');
      const rawDesc = stripHtml(String(raw.description || ''));
      const tags = Array.isArray(raw.tags) ? raw.tags.map(String) : [];
      const extracted = extractSkillsFromText(`${title} ${rawDesc} ${tags.join(' ')}`);
      const exp = estimateExperienceYears(title, rawDesc);
      const createdAtSec = typeof raw.created_at === 'number' ? raw.created_at * 1000 : Date.now();
      const publishedAt = new Date(createdAtSec).toISOString();
      const isRemote = Boolean(raw.remote);
      return {
        id: `arbeitnow-${String(raw.slug || Math.random().toString(36).slice(2))}`,
        title,
        company,
        location: String(raw.location || (isRemote ? 'Remote' : 'Europe / Hybrid')),
        workMode: isRemote ? 'Remote' : 'Hybrid',
        salary: 'Not disclosed by employer',
        requiredSkills: extracted.length > 0 ? extracted : tags.slice(0, 6),
        experienceRequiredYears: exp.years,
        experienceLabel: exp.label,
        description: rawDesc.slice(0, 480) + (rawDesc.length > 480 ? '...' : ''),
        source: 'Arbeitnow Public API',
        applicationLink: String(raw.url || ''),
        publishedAt,
        retrievedAt: nowIso,
        freshnessLabel: computeFreshness(publishedAt),
        isDemoData: false,
      };
    });
    return { jobs, status: 'live', message: `Retrieved ${jobs.length} live listings from Arbeitnow` };
  } catch (err) {
    return { jobs: [], status: 'unavailable', message: err instanceof Error ? err.message : 'Arbeitnow API unreachable' };
  }
}

async function fetchAdzunaJobs(queryTerm?: string): Promise<{ jobs: JobListing[]; status: 'live' | 'unavailable' | 'unconfigured'; message: string }> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) {
    return {
      jobs: [],
      status: 'unconfigured',
      message: 'Adzuna free API credentials (ADZUNA_APP_ID, ADZUNA_APP_KEY) not configured in server environment.'
    };
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const what = encodeURIComponent(queryTerm || 'software engineer');
    const url = `https://api.adzuna.com/v1/api/jobs/in/search/1?app_id=${encodeURIComponent(appId)}&app_key=${encodeURIComponent(appKey)}&results_per_page=20&what=${what}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) {
      return { jobs: [], status: 'unavailable', message: `Adzuna returned HTTP ${res.status}` };
    }
    const payload = await res.json() as { results?: Array<Record<string, unknown>> };
    const nowIso = new Date().toISOString();
    const jobs: JobListing[] = (payload.results || []).map((raw) => {
      const title = String(raw.title || 'Software Engineer');
      const companyObj = raw.company as { display_name?: string } | undefined;
      const locObj = raw.location as { display_name?: string } | undefined;
      const rawDesc = stripHtml(String(raw.description || ''));
      const extracted = extractSkillsFromText(`${title} ${rawDesc}`);
      const exp = estimateExperienceYears(title, rawDesc);
      const publishedAt = String(raw.created || nowIso);
      const minSal = typeof raw.salary_min === 'number' ? Math.round(raw.salary_min) : null;
      const maxSal = typeof raw.salary_max === 'number' ? Math.round(raw.salary_max) : null;
      const salary = minSal && maxSal ? `${minSal.toLocaleString()} - ${maxSal.toLocaleString()}` : minSal ? `From ${minSal.toLocaleString()}` : 'Not disclosed';
      return {
        id: `adzuna-${String(raw.id || Math.random().toString(36).slice(2))}`,
        title,
        company: companyObj?.display_name || 'Employer',
        location: locObj?.display_name || 'India / Remote',
        workMode: title.toLowerCase().includes('remote') ? 'Remote' : 'Hybrid',
        salary,
        requiredSkills: extracted,
        experienceRequiredYears: exp.years,
        experienceLabel: exp.label,
        description: rawDesc.slice(0, 480),
        source: 'Adzuna API',
        applicationLink: String(raw.redirect_url || ''),
        publishedAt,
        retrievedAt: nowIso,
        freshnessLabel: computeFreshness(publishedAt),
        isDemoData: false,
      };
    });
    return { jobs, status: 'live', message: `Retrieved ${jobs.length} live listings from Adzuna` };
  } catch (err) {
    return { jobs: [], status: 'unavailable', message: err instanceof Error ? err.message : 'Adzuna API error' };
  }
}

export const DEMO_FALLBACK_JOBS: JobListing[] = [
  {
    id: 'demo-job-1',
    title: 'Full-Stack TypeScript Engineer',
    company: 'Sample Demo Tech Corp',
    location: 'Bengaluru / Hybrid',
    workMode: 'Hybrid',
    salary: '₹14L – ₹20L / year (Demo)',
    requiredSkills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'REST API'],
    experienceRequiredYears: 2.5,
    experienceLabel: '2.5+ years',
    description: 'Sample demo listing shown only when live job feeds are unavailable. Build resilient React and Node.js customer platforms.',
    source: 'DEMO DATA (Offline Fallback)',
    applicationLink: '',
    publishedAt: new Date().toISOString(),
    retrievedAt: new Date().toISOString(),
    freshnessLabel: 'Sample Demo Listing',
    isDemoData: true,
  },
  {
    id: 'demo-job-2',
    title: 'Senior Cloud Platform Engineer',
    company: 'Sample Demo Cloud Systems',
    location: 'Remote',
    workMode: 'Remote',
    salary: '₹22L – ₹30L / year (Demo)',
    requiredSkills: ['AWS', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'Python'],
    experienceRequiredYears: 4,
    experienceLabel: '4+ years',
    description: 'Sample demo listing illustrating skill-gap matching for senior cloud roles.',
    source: 'DEMO DATA (Offline Fallback)',
    applicationLink: '',
    publishedAt: new Date().toISOString(),
    retrievedAt: new Date().toISOString(),
    freshnessLabel: 'Sample Demo Listing',
    isDemoData: true,
  },
];

export async function getRealTimeJobs(queryTerm?: string): Promise<{
  liveAvailable: boolean;
  listings: JobListing[];
  demoListings: JobListing[];
  sourcesStatus: CachedJobs['sourcesStatus'];
}> {
  if (!queryTerm && jobCache && Date.now() - jobCache.fetchedAt < CACHE_TTL_MS) {
    return {
      liveAvailable: jobCache.listings.length > 0,
      listings: jobCache.listings,
      demoListings: jobCache.listings.length === 0 ? DEMO_FALLBACK_JOBS : [],
      sourcesStatus: jobCache.sourcesStatus,
    };
  }

  const [remotive, arbeitnow, adzuna] = await Promise.all([
    fetchRemotiveJobs(queryTerm),
    fetchArbeitnowJobs(),
    fetchAdzunaJobs(queryTerm),
  ]);

  const combined = [...remotive.jobs, ...arbeitnow.jobs, ...adzuna.jobs];
  // Deduplicate by normalized title + company
  const seen = new Set<string>();
  const deduped: JobListing[] = [];
  for (const job of combined) {
    const key = `${job.title.toLowerCase().trim()}::${job.company.toLowerCase().trim()}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(job);
    }
  }

  const sourcesStatus: CachedJobs['sourcesStatus'] = [
    { provider: 'Remotive Public API', status: remotive.status, count: remotive.jobs.length, message: remotive.message },
    { provider: 'Arbeitnow Public API', status: arbeitnow.status, count: arbeitnow.jobs.length, message: arbeitnow.message },
    { provider: 'Adzuna API', status: adzuna.status, count: adzuna.jobs.length, message: adzuna.message },
  ];

  if (!queryTerm && deduped.length > 0) {
    jobCache = { fetchedAt: Date.now(), listings: deduped, sourcesStatus };
  }

  return {
    liveAvailable: deduped.length > 0,
    listings: deduped,
    demoListings: deduped.length === 0 ? DEMO_FALLBACK_JOBS : [],
    sourcesStatus,
  };
}

export function scoreJobAgainstProfile(
  job: JobListing,
  userSkills: UserSkill[],
  yearsExperience: number,
  preferredWorkMode?: string
): {
  compatibilityScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  reasons: string[];
  supportingProfileParts: string[];
} {
  const normalizedUserSkills = userSkills.map((s) => s.name.toLowerCase().trim());
  const reqSkills = job.requiredSkills.length > 0 ? job.requiredSkills : ['Software Engineering'];

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  for (const req of reqSkills) {
    const lowerReq = req.toLowerCase().trim();
    const isMatched = normalizedUserSkills.some(
      (us) => us === lowerReq || us.includes(lowerReq) || lowerReq.includes(us)
    );
    if (isMatched) matchedSkills.push(req);
    else missingSkills.push(req);
  }

  // Transparent deterministic scoring:
  // 65% skill match, 25% experience alignment, 10% work mode match
  const skillRatio = reqSkills.length > 0 ? matchedSkills.length / reqSkills.length : 0.5;
  const skillPoints = skillRatio * 65;

  let expPoints = 25;
  if (job.experienceRequiredYears > 0 && yearsExperience < job.experienceRequiredYears) {
    expPoints = Math.max(5, Math.round((yearsExperience / job.experienceRequiredYears) * 25));
  }

  const modeMatches =
    !preferredWorkMode ||
    preferredWorkMode === 'Flexible' ||
    preferredWorkMode.toLowerCase() === job.workMode.toLowerCase();
  const modePoints = modeMatches ? 10 : 4;

  const compatibilityScore = Math.min(99, Math.max(12, Math.round(skillPoints + expPoints + modePoints)));

  const reasons: string[] = [];
  const supportingProfileParts: string[] = [];

  if (matchedSkills.length > 0) {
    reasons.push(`Matches ${matchedSkills.length} of ${reqSkills.length} listed skills (${matchedSkills.slice(0, 4).join(', ')}).`);
    supportingProfileParts.push(`Verified/Tracked Skills: ${matchedSkills.join(', ')}`);
  } else {
    reasons.push(`Requires ${reqSkills.slice(0, 3).join(', ')}, which you can build via a tailored roadmap.`);
  }

  if (yearsExperience >= job.experienceRequiredYears) {
    reasons.push(`Your ${yearsExperience} years of experience meets the ${job.experienceLabel} requirement.`);
    supportingProfileParts.push(`Experience: ${yearsExperience} years`);
  } else {
    reasons.push(`Role asks for ${job.experienceLabel}; you currently have ${yearsExperience} years recorded.`);
  }

  if (modeMatches) {
    supportingProfileParts.push(`Work mode alignment: ${job.workMode}`);
  }

  return { compatibilityScore, matchedSkills, missingSkills, reasons, supportingProfileParts };
}

export const CURATED_INTERNSHIPS: InternshipListing[] = [
  {
    id: 'intern-1',
    title: 'Frontend Engineering Intern (React & TypeScript)',
    company: 'Veridian Labs',
    location: 'Bengaluru / Remote',
    workMode: 'Remote',
    duration: '3 Months',
    requiredSkills: ['React', 'TypeScript', 'Tailwind CSS', 'Git'],
    eligibility: 'B.Tech / B.E. / BCA / B.Sc. (2nd year or above)',
    deadline: '2027-01-30',
    applicationLink: 'https://remotive.com/remote-jobs/software-dev',
    hasApplicationFee: false,
    applicationFeeAmount: 'None',
    hasStipend: true,
    stipendAmount: '₹18,000 / month',
    description: 'Build accessible web dashboards, interactive data visualizations, and responsive React components alongside senior frontend engineers.',
    source: 'SkillTwin Partner Catalog (Sample)',
    isDemoData: true,
  },
  {
    id: 'intern-2',
    title: 'Backend & Cloud API Intern',
    company: 'StrataFlow Systems',
    location: 'Hyderabad',
    workMode: 'Hybrid',
    duration: '6 Months',
    requiredSkills: ['Node.js', 'REST API', 'SQL', 'Docker', 'Git'],
    eligibility: 'B.Tech / M.Tech / MCA students graduating 2026–2028',
    deadline: '2027-02-15',
    applicationLink: 'https://www.arbeitnow.com/',
    hasApplicationFee: false,
    applicationFeeAmount: 'None',
    hasStipend: true,
    stipendAmount: '₹22,000 / month',
    description: 'Design RESTful microservices, write integration tests, and optimize PostgreSQL queries for high-throughput SaaS pipelines.',
    source: 'SkillTwin Partner Catalog (Sample)',
    isDemoData: true,
  },
  {
    id: 'intern-3',
    title: 'Community & Open-Source Documentation Intern',
    company: 'CivicCode Commons',
    location: 'Remote',
    workMode: 'Remote',
    duration: '8 Weeks',
    requiredSkills: ['Git', 'HTML/CSS', 'Technical Writing'],
    eligibility: 'Open to all undergraduate & diploma students',
    deadline: '2027-02-01',
    applicationLink: 'https://github.com/explore',
    hasApplicationFee: false,
    applicationFeeAmount: 'None',
    hasStipend: false,
    stipendAmount: 'Unpaid (Academic Credit / Mentorship)',
    description: 'Collaborate with open-source maintainers to improve onboarding guides, starter repositories, and interactive examples.',
    source: 'SkillTwin Partner Catalog (Sample)',
    isDemoData: true,
  },
  {
    id: 'intern-4',
    title: 'Applied AI & Python Data Intern',
    company: 'Aether Analytics',
    location: 'Pune',
    workMode: 'On-site',
    duration: '4 Months',
    requiredSkills: ['Python', 'Data Analysis', 'Pandas', 'SQL', 'Machine Learning'],
    eligibility: 'B.Tech / B.Sc. / M.Sc. / MCA in CS or Data Science',
    deadline: '2027-02-28',
    applicationLink: 'https://www.kaggle.com/jobs',
    hasApplicationFee: true,
    applicationFeeAmount: '₹499 assessment processing fee',
    hasStipend: true,
    stipendAmount: '₹15,000 / month',
    description: 'Assist data scientists with exploratory analysis, ETL validation, and model evaluation benchmarks.',
    source: 'External Assessment Track (Sample)',
    isDemoData: true,
  },
  {
    id: 'intern-5',
    title: 'Cloud Infrastructure & Linux Training Internship',
    company: 'Vertex Academy Program',
    location: 'Chennai / Hybrid',
    workMode: 'Hybrid',
    duration: '12 Weeks',
    requiredSkills: ['Linux', 'Git', 'Docker', 'AWS'],
    eligibility: 'Diploma / B.E. / B.Tech / BCA students',
    deadline: '2027-03-10',
    applicationLink: 'https://aws.amazon.com/training/',
    hasApplicationFee: true,
    applicationFeeAmount: '₹999 lab & exam registration fee',
    hasStipend: false,
    stipendAmount: 'No Stipend',
    description: 'Structured industrial training track covering Linux server hardening, container orchestration, and cloud deployment labs.',
    source: 'External Training Track (Sample)',
    isDemoData: true,
  },
  {
    id: 'intern-6',
    title: 'UI/UX Design & Prototyping Intern',
    company: 'Northstar Studio',
    location: 'Remote',
    workMode: 'Remote',
    duration: '3 Months',
    requiredSkills: ['Figma', 'HTML/CSS', 'React'],
    eligibility: 'B.Des / B.Arch / B.Tech / B.A. students with portfolio',
    deadline: '2027-02-20',
    applicationLink: 'https://remotive.com/remote-jobs/design',
    hasApplicationFee: false,
    applicationFeeAmount: 'None',
    hasStipend: true,
    stipendAmount: '₹14,000 / month',
    description: 'Create design system tokens, interactive wireframes, and accessible web layouts with engineering teams.',
    source: 'SkillTwin Partner Catalog (Sample)',
    isDemoData: true,
  },
  {
    id: 'intern-7',
    title: 'Full-Stack Web Engineering Intern',
    company: 'Kinetix Digital',
    location: 'Noida / Hybrid',
    workMode: 'Hybrid',
    duration: '4 Months',
    requiredSkills: ['React', 'Node.js', 'TypeScript', 'Firebase', 'REST API'],
    eligibility: 'Final or pre-final year students across B.Tech / MCA / BCA',
    deadline: '2027-03-01',
    applicationLink: 'https://remotive.com/remote-jobs/software-dev',
    hasApplicationFee: false,
    applicationFeeAmount: 'None',
    hasStipend: true,
    stipendAmount: '₹20,000 / month',
    description: 'Ship end-to-end features across React frontends, Express APIs, and Firestore data models.',
    source: 'SkillTwin Partner Catalog (Sample)',
    isDemoData: true,
  },
  {
    id: 'intern-8',
    title: 'Campus Research & Financial Modeling Intern',
    company: 'EquiMetric Advisory',
    location: 'Mumbai',
    workMode: 'On-site',
    duration: '2 Months',
    requiredSkills: ['Excel', 'Data Analysis', 'SQL'],
    eligibility: 'B.Com / B.A. Economics / BBA / MBA students',
    deadline: '2027-02-12',
    applicationLink: 'https://www.arbeitnow.com/',
    hasApplicationFee: false,
    applicationFeeAmount: 'None',
    hasStipend: false,
    stipendAmount: 'No Stipend',
    description: 'Analyze industry benchmarks, clean financial datasets, and prepare structured research briefs.',
    source: 'SkillTwin Partner Catalog (Sample)',
    isDemoData: true,
  },
];

export function evaluateInternshipEligibility(
  internship: InternshipListing,
  userSkills: UserSkill[]
): {
  skillMatchPercentage: number;
  matchedSkills: string[];
  missingSkills: string[];
  eligibilityStatus: 'Eligible now' | 'Potentially eligible after learning' | 'Not currently eligible';
} {
  const normalizedUserSkills = userSkills.map((s) => s.name.toLowerCase().trim());
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const req of internship.requiredSkills) {
    const lowerReq = req.toLowerCase().trim();
    const isMatched = normalizedUserSkills.some(
      (us) => us === lowerReq || us.includes(lowerReq) || lowerReq.includes(us)
    );
    if (isMatched) matchedSkills.push(req);
    else missingSkills.push(req);
  }

  const skillMatchPercentage =
    internship.requiredSkills.length > 0
      ? Math.round((matchedSkills.length / internship.requiredSkills.length) * 100)
      : 100;

  let eligibilityStatus: 'Eligible now' | 'Potentially eligible after learning' | 'Not currently eligible';
  if (skillMatchPercentage >= 75 || missingSkills.length === 0) {
    eligibilityStatus = 'Eligible now';
  } else if (skillMatchPercentage >= 25) {
    eligibilityStatus = 'Potentially eligible after learning';
  } else {
    eligibilityStatus = 'Not currently eligible';
  }

  return { skillMatchPercentage, matchedSkills, missingSkills, eligibilityStatus };
}
