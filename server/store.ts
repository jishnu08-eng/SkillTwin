import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import type {
  CareerTwin,
  CertificateRecord,
  ChatMessage,
  EducationRecord,
  ExperienceRecord,
  GitHubRepoRecord,
  InternshipApplication,
  JobMatch,
  LearningProgress,
  LearningRoadmap,
  LearningTask,
  NotificationItem,
  OtpChallenge,
  ProfessionalProfile,
  ProjectRecord,
  ResumeAnalysis,
  ResumeRecord,
  StudentProfile,
  UserAccount,
  UserSkill,
} from './types.ts';

export interface DatabaseState {
  users: Record<string, UserAccount>;
  studentProfiles: Record<string, StudentProfile>;
  professionalProfiles: Record<string, ProfessionalProfile>;
  skills: Record<string, UserSkill[]>;
  education: Record<string, EducationRecord[]>;
  experience: Record<string, ExperienceRecord[]>;
  projects: Record<string, ProjectRecord[]>;
  careerTwins: Record<string, CareerTwin>;
  resumes: Record<string, ResumeRecord[]>;
  resumeAnalyses: Record<string, ResumeAnalysis[]>;
  certificates: Record<string, CertificateRecord[]>;
  githubRepositories: Record<string, GitHubRepoRecord[]>;
  learningRoadmaps: Record<string, LearningRoadmap[]>;
  learningTasks: Record<string, LearningTask[]>;
  learningProgress: Record<string, LearningProgress>;
  internshipApplications: Record<string, InternshipApplication[]>;
  jobMatches: Record<string, JobMatch[]>;
  conversations: Record<string, ChatMessage[]>;
  notifications: Record<string, NotificationItem[]>;
  otpChallenges: Record<string, OtpChallenge>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'skilltwin-db.json');

export const STUDENT_DEMO_UID = 'demo_student_01';
export const PRO_DEMO_UID = 'demo_pro_01';

export const DEMO_CREDENTIALS = {
  student: {
    username: 'student_demo',
    email: 'student.demo@skilltwin.app',
    password: 'SkillTwinStudent#2026',
  },
  professional: {
    username: 'pro_demo',
    email: 'pro.demo@skilltwin.app',
    password: 'SkillTwinPro#2026',
  },
};

function createEmptyState(): DatabaseState {
  return {
    users: {},
    studentProfiles: {},
    professionalProfiles: {},
    skills: {},
    education: {},
    experience: {},
    projects: {},
    careerTwins: {},
    resumes: {},
    resumeAnalyses: {},
    certificates: {},
    githubRepositories: {},
    learningRoadmaps: {},
    learningTasks: {},
    learningProgress: {},
    internshipApplications: {},
    jobMatches: {},
    conversations: {},
    notifications: {},
    otpChallenges: {},
  };
}

function seedStudentDemo(state: DatabaseState): void {
  const now = new Date().toISOString();
  const uid = STUDENT_DEMO_UID;
  const passHash = bcrypt.hashSync(DEMO_CREDENTIALS.student.password, 10);

  state.users[uid] = {
    uid,
    username: DEMO_CREDENTIALS.student.username,
    fullName: 'Aarav Sharma (Demo Student)',
    email: DEMO_CREDENTIALS.student.email,
    mobile: '+91-90000-11111',
    passwordHash: passHash,
    authProvider: 'demo',
    accountType: 'student',
    onboardingCompleted: true,
    avatarId: 'avatar-indigo',
    aiConsentAccepted: true,
    isDemo: true,
    notificationPreferences: { certificates: true, learning: true, opportunities: true, applications: true },
    createdAt: now,
    updatedAt: now,
  };

  state.studentProfiles[uid] = {
    userId: uid,
    educationType: 'B.Tech.',
    institution: 'National Institute of Engineering (Sample)',
    degree: 'B.Tech. Computer Science & Engineering',
    specialization: 'Full-Stack Web & Cloud Systems',
    currentYearOrSemester: '6th Semester (3rd Year)',
    graduationYear: '2027',
    location: 'Bengaluru, India',
    careerGoal: 'Full-Stack Software Engineering Intern',
    interests: ['React', 'TypeScript', 'Cloud APIs', 'Distributed Systems'],
    learningEnabled: true,
    createdAt: now,
    updatedAt: now,
  };

  state.education[uid] = [
    {
      id: 'edu-demo-1',
      userId: uid,
      educationType: 'B.Tech.',
      institution: 'National Institute of Engineering (Sample)',
      course: 'B.Tech. Computer Science & Engineering',
      specialization: 'Full-Stack Web & Cloud Systems',
      yearLabel: '2023 – 2027',
      createdAt: now,
      updatedAt: now,
    },
  ];

  state.skills[uid] = [
    { id: 'sk-s1', userId: uid, name: 'React', proficiency: 78, source: 'verified-evidence', category: 'Frontend', createdAt: now, updatedAt: now },
    { id: 'sk-s2', userId: uid, name: 'TypeScript', proficiency: 70, source: 'verified-evidence', category: 'Language', createdAt: now, updatedAt: now },
    { id: 'sk-s3', userId: uid, name: 'Git', proficiency: 82, source: 'verified-evidence', category: 'Tooling', createdAt: now, updatedAt: now },
    { id: 'sk-s4', userId: uid, name: 'Tailwind CSS', proficiency: 74, source: 'user-entered', category: 'Frontend', createdAt: now, updatedAt: now },
    { id: 'sk-s5', userId: uid, name: 'Node.js', proficiency: 58, source: 'ai-extracted', category: 'Backend', createdAt: now, updatedAt: now },
    { id: 'sk-s6', userId: uid, name: 'SQL', proficiency: 52, source: 'user-entered', category: 'Database', createdAt: now, updatedAt: now },
  ];

  state.projects[uid] = [
    {
      id: 'proj-s1',
      userId: uid,
      title: 'Campus Study Planner (Sample Project)',
      description: 'Built a React + TypeScript semester planner with local storage persistence and calendar deadlines.',
      technologies: ['React', 'TypeScript', 'Tailwind CSS'],
      repoUrl: 'https://github.com/facebook/react',
      source: 'user-entered',
      createdAt: now,
      updatedAt: now,
    },
  ];

  state.certificates[uid] = [
    {
      id: 'cert-s1',
      userId: uid,
      title: 'Responsive Web Design & Modern JavaScript (Sample)',
      issuer: 'freeCodeCamp',
      issueDate: '2026-04-12',
      fileName: 'sample_web_certificate.pdf',
      verificationStatus: 'AI-reviewed, not independently verified',
      supportedSkills: ['HTML/CSS', 'React', 'TypeScript'],
      analysisNotes: 'Sample certificate preloaded for hackathon demonstration. Upload your own PDF or image certificate to run live Gemini review.',
      irregularities: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  state.githubRepositories[uid] = [
    {
      id: 'gh-s1',
      userId: uid,
      repoUrl: 'https://github.com/vercel/next.js',
      repoName: 'campus-react-starter (Sample)',
      owner: 'demo-student',
      verificationStatus: 'Verified by available source',
      detectedSkills: ['React', 'TypeScript', 'Git'],
      languages: { TypeScript: 48200, CSS: 8400 },
      stars: 12,
      hasReadme: true,
      analysisSummary: 'Sample repository entry demonstrating GitHub code evidence tracking. Submit any public GitHub URL to run a live GitHub API + Gemini inspection.',
      supportedExplanation: 'TypeScript modules and structured React components support React and TypeScript skills.',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const roadmapId = 'rm-s1';
  state.learningRoadmaps[uid] = [
    {
      id: roadmapId,
      userId: uid,
      targetGoal: 'Full-Stack Software Engineering Intern',
      stages: [
        {
          stage: 'Beginner',
          skillToLearn: 'REST API Design with Express',
          whyRequired: 'Required by 80% of backend and full-stack internships.',
          currentProficiency: 50,
          targetProficiency: 80,
          priority: 'High',
          recommendedResourceTitle: 'Node.js & Express Full Course (freeCodeCamp YouTube)',
          recommendedResourceUrl: 'https://www.youtube.com/results?search_query=freecodecamp+nodejs+express+course',
          recommendedResourcePlatform: 'YouTube',
          practicalTask: 'Build a 3-endpoint CRUD API with input validation and test it locally.',
          estimatedDuration: '6 hours',
        },
        {
          stage: 'Intermediate',
          skillToLearn: 'SQL & Relational Modeling',
          whyRequired: 'Strengthens data modeling for backend internship interviews.',
          currentProficiency: 52,
          targetProficiency: 80,
          priority: 'High',
          recommendedResourceTitle: 'PostgreSQL & SQL Interactive Tutorial',
          recommendedResourceUrl: 'https://www.postgresqltutorial.com/',
          recommendedResourcePlatform: 'PostgreSQL Tutorial',
          practicalTask: 'Design a normalized schema for student courses and write 5 JOIN queries.',
          estimatedDuration: '8 hours',
        },
        {
          stage: 'Advanced',
          skillToLearn: 'Docker Containerization Basics',
          whyRequired: 'Unlocks cloud-ready backend internships such as StrataFlow Systems.',
          currentProficiency: 20,
          targetProficiency: 70,
          priority: 'Medium',
          recommendedResourceTitle: 'Docker Official Getting Started Guide',
          recommendedResourceUrl: 'https://docs.docker.com/get-started/',
          recommendedResourcePlatform: 'Official Docs',
          practicalTask: 'Write a Dockerfile for a Node.js API and verify local container build.',
          estimatedDuration: '5 hours',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  state.learningTasks[uid] = [
    {
      id: 'task-s1',
      userId: uid,
      roadmapId,
      skillName: 'REST API Design with Express',
      stage: 'Beginner',
      title: 'Build a 3-endpoint CRUD API with input validation',
      resourceTitle: 'Node.js & Express Full Course',
      resourceUrl: 'https://www.youtube.com/results?search_query=freecodecamp+nodejs+express+course',
      estimatedDuration: '6 hours',
      status: 'completed',
      notes: 'Completed basic Express router and status codes.',
      evidenceSummary: 'Submitted local project API routes.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task-s2',
      userId: uid,
      roadmapId,
      skillName: 'SQL & Relational Modeling',
      stage: 'Intermediate',
      title: 'Design a normalized schema and write 5 JOIN queries',
      resourceTitle: 'PostgreSQL & SQL Interactive Tutorial',
      resourceUrl: 'https://www.postgresqltutorial.com/',
      estimatedDuration: '8 hours',
      status: 'in_progress',
      notes: 'Working through inner vs left joins.',
      evidenceSummary: '',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task-s3',
      userId: uid,
      roadmapId,
      skillName: 'Docker Containerization Basics',
      stage: 'Advanced',
      title: 'Write a Dockerfile for a Node.js API',
      resourceTitle: 'Docker Official Getting Started Guide',
      resourceUrl: 'https://docs.docker.com/get-started/',
      estimatedDuration: '5 hours',
      status: 'not_started',
      notes: '',
      evidenceSummary: '',
      createdAt: now,
      updatedAt: now,
    },
  ];

  state.learningProgress[uid] = {
    userId: uid,
    completedTasksCount: 1,
    totalTasksCount: 3,
    completedHours: 6,
    lastActiveTopic: 'SQL & Relational Modeling',
    updatedAt: now,
  };

  state.internshipApplications[uid] = [
    {
      id: 'app-s1',
      userId: uid,
      internshipId: 'intern-1',
      title: 'Frontend Engineering Intern (React & TypeScript)',
      company: 'Veridian Labs',
      status: 'Applied',
      matchPercentage: 100,
      resumeVersion: 'Student_Frontend_Resume_v1.pdf',
      applicationLink: 'https://remotive.com/remote-jobs/software-dev',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'app-s2',
      userId: uid,
      internshipId: 'intern-7',
      title: 'Full-Stack Web Engineering Intern',
      company: 'Kinetix Digital',
      status: 'Saved',
      matchPercentage: 60,
      resumeVersion: 'Student_Frontend_Resume_v1.pdf',
      applicationLink: 'https://remotive.com/remote-jobs/software-dev',
      createdAt: now,
      updatedAt: now,
    },
  ];

  state.careerTwins[uid] = {
    userId: uid,
    accountType: 'student',
    readinessScore: 72,
    summary: 'Demo Student Career Twin: Strong frontend foundation in React, TypeScript, and Git. Completing SQL and Docker tasks unlocks backend & full-stack internships.',
    changeHistory: [
      {
        id: 'ev-s1',
        timestamp: now,
        action: 'Completed Learning Task',
        detail: 'Completed "REST API Design with Express" (+6 hours logged)',
        impactScoreDelta: 5,
        evidenceType: 'user-entered',
      },
      {
        id: 'ev-s2',
        timestamp: now,
        action: 'Repository Verified',
        detail: 'Linked sample GitHub repository supporting React & TypeScript',
        impactScoreDelta: 8,
        evidenceType: 'verified-evidence',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  state.notifications[uid] = [
    {
      id: 'notif-s1',
      userId: uid,
      title: 'Welcome to Student Demo Account',
      message: 'Sample student profile, certificates, roadmap, and internship applications are loaded for exploration.',
      category: 'profile',
      read: false,
      createdAt: now,
    },
    {
      id: 'notif-s2',
      userId: uid,
      title: 'New Eligible Internship',
      message: 'You match 100% of required skills for Frontend Engineering Intern at Veridian Labs.',
      category: 'opportunity',
      read: false,
      createdAt: now,
    },
  ];

  state.conversations[uid] = [
    {
      id: 'msg-s0',
      role: 'assistant',
      content: 'Hi Aarav! I am your SkillTwin AI Assistant. You are exploring the Student / Intern Demo workspace. Ask me how to upload certificates, analyze a GitHub repository, filter internships by fee/stipend, or update your Career Twin.',
      timestamp: now,
      suggestedFollowUps: [
        'How do I upload and analyze my certificate?',
        'Why am I partially eligible for Backend Internships?',
        'What is the difference between an application fee and a stipend?',
      ],
    },
  ];
}

function seedProfessionalDemo(state: DatabaseState): void {
  const now = new Date().toISOString();
  const uid = PRO_DEMO_UID;
  const passHash = bcrypt.hashSync(DEMO_CREDENTIALS.professional.password, 10);

  state.users[uid] = {
    uid,
    username: DEMO_CREDENTIALS.professional.username,
    fullName: 'Meera Nair (Demo Professional)',
    email: DEMO_CREDENTIALS.professional.email,
    mobile: '+91-90000-22222',
    passwordHash: passHash,
    authProvider: 'demo',
    accountType: 'professional',
    onboardingCompleted: true,
    avatarId: 'avatar-slate',
    aiConsentAccepted: true,
    isDemo: true,
    notificationPreferences: { certificates: true, learning: true, opportunities: true, applications: true },
    createdAt: now,
    updatedAt: now,
  };

  state.professionalProfiles[uid] = {
    userId: uid,
    fullName: 'Meera Nair (Demo Professional)',
    currentDesignation: 'Software Engineer II',
    industry: 'SaaS & Cloud FinTech',
    yearsExperience: 3.5,
    careerInterests: ['Distributed Systems', 'Cloud Architecture', 'TypeScript Platform Engineering'],
    desiredJobRole: 'Senior Full-Stack Engineer',
    preferredLocation: 'Bengaluru / Remote',
    workModePreference: 'Hybrid',
    expectedSalary: '₹24L – ₹32L',
    createdAt: now,
    updatedAt: now,
  };

  state.experience[uid] = [
    {
      id: 'exp-p1',
      userId: uid,
      role: 'Software Engineer II',
      company: 'FinLedger Technologies (Sample)',
      durationYears: 2.0,
      startDate: '2024-06',
      endDate: 'Present',
      highlights: 'Led migration of React + TypeScript billing console; reduced API latency by 34% across Node.js & PostgreSQL services.',
      source: 'user-entered',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'exp-p2',
      userId: uid,
      role: 'Associate Software Engineer',
      company: 'CloudBridge India (Sample)',
      durationYears: 1.5,
      startDate: '2022-12',
      endDate: '2024-05',
      highlights: 'Built REST APIs, automated CI pipelines, and maintained Docker-based staging deployments.',
      source: 'user-entered',
      createdAt: now,
      updatedAt: now,
    },
  ];

  state.skills[uid] = [
    { id: 'sk-p1', userId: uid, name: 'TypeScript', proficiency: 88, source: 'verified-evidence', category: 'Language', createdAt: now, updatedAt: now },
    { id: 'sk-p2', userId: uid, name: 'React', proficiency: 86, source: 'verified-evidence', category: 'Frontend', createdAt: now, updatedAt: now },
    { id: 'sk-p3', userId: uid, name: 'Node.js', proficiency: 82, source: 'user-entered', category: 'Backend', createdAt: now, updatedAt: now },
    { id: 'sk-p4', userId: uid, name: 'PostgreSQL', proficiency: 76, source: 'user-entered', category: 'Database', createdAt: now, updatedAt: now },
    { id: 'sk-p5', userId: uid, name: 'REST API', proficiency: 85, source: 'user-entered', category: 'Architecture', createdAt: now, updatedAt: now },
    { id: 'sk-p6', userId: uid, name: 'Docker', proficiency: 65, source: 'ai-extracted', category: 'DevOps', createdAt: now, updatedAt: now },
  ];

  state.projects[uid] = [
    {
      id: 'proj-p1',
      userId: uid,
      title: 'Multi-Tenant Invoice Ledger Engine (Sample)',
      description: 'Event-driven billing reconciliation service with idempotent webhook processing.',
      technologies: ['TypeScript', 'Node.js', 'PostgreSQL', 'Docker'],
      source: 'user-entered',
      createdAt: now,
      updatedAt: now,
    },
  ];

  state.certificates[uid] = [
    {
      id: 'cert-p1',
      userId: uid,
      title: 'AWS Cloud Practitioner Essentials (Sample)',
      issuer: 'Amazon Web Services Training',
      issueDate: '2025-11-10',
      fileName: 'sample_aws_cp.pdf',
      verificationStatus: 'AI-reviewed, not independently verified',
      supportedSkills: ['AWS', 'Cloud Architecture'],
      analysisNotes: 'Sample credential preloaded for hackathon demonstration.',
      irregularities: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const sampleResumeId = 'res-p1';
  state.resumes[uid] = [
    {
      id: sampleResumeId,
      userId: uid,
      versionName: 'Senior_FullStack_2026_Sample',
      fileName: 'Meera_Nair_Sample_Resume.pdf',
      rawText: 'MEERA NAIR | Software Engineer II | 3.5 Years Experience | TypeScript, React, Node.js, PostgreSQL, REST API, Docker. Led billing dashboard migration at FinLedger Technologies.',
      targetRole: 'Senior Full-Stack Engineer',
      extractedData: {
        fullName: 'Meera Nair',
        email: 'pro.demo@skilltwin.app',
        phone: '+91-90000-22222',
        location: 'Bengaluru, India',
        summary: 'Full-stack engineer with 3.5 years of experience building TypeScript, React, and Node.js SaaS platforms.',
        education: [{ degree: 'B.E. Information Science', institution: 'RV College of Engineering (Sample)', year: '2022' }],
        employmentHistory: [
          {
            role: 'Software Engineer II',
            company: 'FinLedger Technologies (Sample)',
            durationYears: 2.0,
            startDate: '2024-06',
            endDate: 'Present',
            highlights: 'Led migration of React + TypeScript billing console; reduced API latency by 34%.',
          },
          {
            role: 'Associate Software Engineer',
            company: 'CloudBridge India (Sample)',
            durationYears: 1.5,
            startDate: '2022-12',
            endDate: '2024-05',
            highlights: 'Built REST APIs, automated CI pipelines, and maintained Docker staging deployments.',
          },
        ],
        totalExperienceYears: 3.5,
        skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'REST API', 'Docker'],
        projects: [{ name: 'Multi-Tenant Invoice Ledger Engine', description: 'Event-driven billing service', technologies: ['TypeScript', 'Node.js', 'PostgreSQL'] }],
        certifications: ['AWS Cloud Practitioner Essentials (Sample)'],
        achievements: ['Reduced billing API P95 latency by 34%'],
        technicalCompetencies: ['System Design', 'API Security', 'Frontend Performance'],
      },
      createdAt: now,
      updatedAt: now,
    },
  ];

  state.resumeAnalyses[uid] = [
    {
      id: 'ra-p1',
      userId: uid,
      resumeId: sampleResumeId,
      targetRole: 'Senior Full-Stack Engineer',
      completenessScore: 95,
      completenessBreakdown: [
        { section: 'Contact Information', present: true, weight: 15, note: 'Name and contact details present' },
        { section: 'Professional Summary', present: true, weight: 15, note: 'Clear 3.5-year summary provided' },
        { section: 'Work Experience', present: true, weight: 25, note: '2 roles totaling 3.5 years listed' },
        { section: 'Education', present: true, weight: 15, note: 'B.E. Information Science listed' },
        { section: 'Relevant Skills', present: true, weight: 15, note: '6 core skills listed' },
        { section: 'Projects / Evidence', present: true, weight: 10, note: '1 project & quantified achievements' },
        { section: 'Certifications / Achievements', present: false, weight: 5, note: 'Optional section can be expanded' },
      ],
      compatibilityScore: 76,
      compatibilityBreakdown: [
        { criterion: 'Required Skills Alignment', score: 34, maxScore: 45, detail: '4 matched, 2 mandatory missing (Kubernetes, AWS Production)' },
        { criterion: 'Preferred & Adjacent Skills', score: 11, maxScore: 15, detail: '1 optional gap (GraphQL)' },
        { criterion: 'Relevant Experience Duration', score: 16, maxScore: 20, detail: '3.5 years documented (Senior roles typically ask 4+)' },
        { criterion: 'Education Baseline', score: 10, maxScore: 10, detail: 'Engineering degree verified in resume' },
        { criterion: 'Projects & Credentials Evidence', score: 5, maxScore: 10, detail: 'Strong product delivery; add cloud architecture evidence' },
      ],
      matchedSkills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'REST API', 'Docker'],
      missingMandatorySkills: ['Kubernetes', 'AWS'],
      missingOptionalSkills: ['GraphQL', 'Terraform'],
      gaps: [
        {
          item: 'Kubernetes Orchestration',
          whyItMatters: 'Senior Full-Stack roles frequently expect container orchestration awareness for production scaling.',
          priority: 'Mandatory',
          howToImprove: 'Complete a hands-on Kubernetes deployment lab and document the manifest setup.',
          suggestedEvidence: 'Deploy a sample Node.js microservice to local Minikube/Kind and link the config.',
        },
        {
          item: 'AWS Production Architecture',
          whyItMatters: 'Bridges your Docker experience with cloud-hosted SaaS reliability.',
          priority: 'Mandatory',
          howToImprove: 'Build and document a serverless or ECS deployment architecture.',
          suggestedEvidence: 'Upload an AWS Solutions Architect study project or certificate.',
        },
      ],
      improvements: [
        {
          id: 'imp-demo-1',
          section: 'Professional Summary',
          currentText: 'Full-stack engineer with 3.5 years of experience building TypeScript, React, and Node.js SaaS platforms.',
          suggestedText: 'Full-Stack Software Engineer with 3.5 years of experience delivering high-throughput TypeScript, React, and Node.js FinTech platforms, including a 34% API latency reduction across PostgreSQL services.',
          rationale: 'Highlights your existing quantified 34% latency improvement directly in the summary without adding any unverified claims.',
          applied: false,
        },
      ],
      keywordSuggestions: ['CI/CD', 'Distributed Tracing', 'PostgreSQL Indexing', 'Kubernetes'],
      formattingRecommendations: ['Group skills by Frontend, Backend, and Infrastructure for faster recruiter scanning.'],
      reportSummary: 'Your resume structure is 95% complete. For Senior Full-Stack Engineer roles, your role compatibility is 76%—closing Kubernetes and AWS gaps will significantly expand eligible senior roles.',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const roadmapId = 'rm-p1';
  state.learningRoadmaps[uid] = [
    {
      id: roadmapId,
      userId: uid,
      targetGoal: 'Senior Full-Stack Engineer',
      stages: [
        {
          stage: 'Beginner',
          skillToLearn: 'AWS Core Compute & IAM',
          whyRequired: 'Mandatory cloud baseline for Senior Full-Stack roles.',
          currentProficiency: 40,
          targetProficiency: 80,
          priority: 'High',
          recommendedResourceTitle: 'AWS Cloud Practitioner & ECS Architecture (freeCodeCamp)',
          recommendedResourceUrl: 'https://www.youtube.com/results?search_query=freecodecamp+aws+certified+cloud+practitioner',
          recommendedResourcePlatform: 'YouTube',
          practicalTask: 'Document an IAM least-privilege policy + containerized API deployment diagram.',
          estimatedDuration: '6 hours',
        },
        {
          stage: 'Intermediate',
          skillToLearn: 'Kubernetes Deployments & Services',
          whyRequired: 'Closes the primary orchestration gap in your Senior compatibility report.',
          currentProficiency: 25,
          targetProficiency: 75,
          priority: 'High',
          recommendedResourceTitle: 'Kubernetes Official Interactive Tutorials',
          recommendedResourceUrl: 'https://kubernetes.io/docs/tutorials/kubernetes-basics/',
          recommendedResourcePlatform: 'Official Docs',
          practicalTask: 'Create Deployment + Service YAML manifests for a Node.js container.',
          estimatedDuration: '8 hours',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  state.learningTasks[uid] = [
    {
      id: 'task-p1',
      userId: uid,
      roadmapId,
      skillName: 'AWS Core Compute & IAM',
      stage: 'Beginner',
      title: 'Document IAM least-privilege & ECS deployment diagram',
      resourceTitle: 'AWS Cloud Practitioner & ECS Architecture',
      resourceUrl: 'https://www.youtube.com/results?search_query=freecodecamp+aws+certified+cloud+practitioner',
      estimatedDuration: '6 hours',
      status: 'completed',
      notes: 'Reviewed VPC + ECS task roles.',
      evidenceSummary: 'Added architecture notes.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task-p2',
      userId: uid,
      roadmapId,
      skillName: 'Kubernetes Deployments & Services',
      stage: 'Intermediate',
      title: 'Create Deployment + Service YAML manifests',
      resourceTitle: 'Kubernetes Official Interactive Tutorials',
      resourceUrl: 'https://kubernetes.io/docs/tutorials/kubernetes-basics/',
      estimatedDuration: '8 hours',
      status: 'in_progress',
      notes: 'Practicing readiness probes.',
      evidenceSummary: '',
      createdAt: now,
      updatedAt: now,
    },
  ];

  state.learningProgress[uid] = {
    userId: uid,
    completedTasksCount: 1,
    totalTasksCount: 2,
    completedHours: 6,
    lastActiveTopic: 'Kubernetes Deployments & Services',
    updatedAt: now,
  };

  state.careerTwins[uid] = {
    userId: uid,
    accountType: 'professional',
    readinessScore: 81,
    summary: 'Demo Professional Career Twin: 3.5 years in TypeScript, React, Node.js, and PostgreSQL. Resume completeness is 95%, Senior Full-Stack compatibility is 76%. Adding Kubernetes & AWS elevates senior role matches.',
    changeHistory: [
      {
        id: 'ev-p1',
        timestamp: now,
        action: 'Resume Analyzed',
        detail: 'Evaluated "Senior_FullStack_2026_Sample" (95% completeness, 76% Senior role match)',
        impactScoreDelta: 6,
        evidenceType: 'ai-extracted',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  state.notifications[uid] = [
    {
      id: 'notif-p1',
      userId: uid,
      title: 'Welcome to Professional Demo Account',
      message: 'Sample 3.5-year profile, resume intelligence report, skill gaps, and Career Twin are ready.',
      category: 'profile',
      read: false,
      createdAt: now,
    },
  ];

  state.conversations[uid] = [
    {
      id: 'msg-p0',
      role: 'assistant',
      content: 'Welcome Meera! You are in the Working Professional Demo workspace. I can explain your separate Resume Completeness (95%) and Job Compatibility (76%) scores, help you review missing skills, or guide you through live job matching.',
      timestamp: now,
      suggestedFollowUps: [
        'What does my resume completeness score mean?',
        'Why is my job compatibility score 76%?',
        'How can I improve my resume without fabricating anything?',
      ],
    },
  ];
}

class Store {
  private state: DatabaseState;

  constructor() {
    this.state = this.load();
    let changed = false;
    if (!this.state.users[STUDENT_DEMO_UID]) {
      seedStudentDemo(this.state);
      changed = true;
    }
    if (!this.state.users[PRO_DEMO_UID]) {
      seedProfessionalDemo(this.state);
      changed = true;
    }
    if (changed) {
      this.save();
    }
  }

  private load(): DatabaseState {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<DatabaseState>;
        return { ...createEmptyState(), ...parsed };
      }
    } catch (err) {
      console.error('Failed to read SkillTwin data store, initializing fresh state:', err);
    }
    return createEmptyState();
  }

  public save(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf-8');
      fs.renameSync(tmp, DB_FILE);
    } catch (err) {
      console.error('Failed to persist SkillTwin store:', err);
    }
  }

  public getState(): DatabaseState {
    return this.state;
  }

  public resetDemoAccount(kind: 'student' | 'professional'): void {
    const uid = kind === 'student' ? STUDENT_DEMO_UID : PRO_DEMO_UID;
    delete this.state.users[uid];
    delete this.state.studentProfiles[uid];
    delete this.state.professionalProfiles[uid];
    delete this.state.skills[uid];
    delete this.state.education[uid];
    delete this.state.experience[uid];
    delete this.state.projects[uid];
    delete this.state.careerTwins[uid];
    delete this.state.resumes[uid];
    delete this.state.resumeAnalyses[uid];
    delete this.state.certificates[uid];
    delete this.state.githubRepositories[uid];
    delete this.state.learningRoadmaps[uid];
    delete this.state.learningTasks[uid];
    delete this.state.learningProgress[uid];
    delete this.state.internshipApplications[uid];
    delete this.state.jobMatches[uid];
    delete this.state.conversations[uid];
    delete this.state.notifications[uid];
    if (kind === 'student') seedStudentDemo(this.state);
    else seedProfessionalDemo(this.state);
    this.save();
  }

  public findUserByIdentifier(identifier: string): UserAccount | undefined {
    const norm = identifier.trim().toLowerCase();
    return Object.values(this.state.users).find(
      (u) =>
        u.email.toLowerCase() === norm ||
        u.username.toLowerCase() === norm ||
        u.mobile.replace(/[^0-9]/g, '') === norm.replace(/[^0-9]/g, '') && norm.replace(/[^0-9]/g, '').length >= 7
    );
  }

  public getFullWorkspace(uid: string) {
    const user = this.state.users[uid];
    if (!user) return null;
    const { passwordHash: _ph, ...safeUser } = user;
    return {
      user: safeUser,
      studentProfile: this.state.studentProfiles[uid] || null,
      professionalProfile: this.state.professionalProfiles[uid] || null,
      skills: this.state.skills[uid] || [],
      education: this.state.education[uid] || [],
      experience: this.state.experience[uid] || [],
      projects: this.state.projects[uid] || [],
      careerTwin: this.state.careerTwins[uid] || null,
      resumes: this.state.resumes[uid] || [],
      resumeAnalyses: this.state.resumeAnalyses[uid] || [],
      certificates: this.state.certificates[uid] || [],
      githubRepositories: this.state.githubRepositories[uid] || [],
      learningRoadmaps: this.state.learningRoadmaps[uid] || [],
      learningTasks: this.state.learningTasks[uid] || [],
      learningProgress: this.state.learningProgress[uid] || {
        userId: uid,
        completedTasksCount: 0,
        totalTasksCount: 0,
        completedHours: 0,
        lastActiveTopic: '',
        updatedAt: new Date().toISOString(),
      },
      internshipApplications: this.state.internshipApplications[uid] || [],
      jobMatches: this.state.jobMatches[uid] || [],
      conversation: this.state.conversations[uid] || [],
      notifications: this.state.notifications[uid] || [],
    };
  }
}

export const dbStore = new Store();
