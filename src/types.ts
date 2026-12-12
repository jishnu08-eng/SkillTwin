export type AccountType = 'pending' | 'student' | 'professional';
export type SkillSource = 'user-entered' | 'ai-extracted' | 'verified-evidence';
export type VerificationStatus =
  | 'Verified by available source'
  | 'AI-reviewed, not independently verified'
  | 'Verification pending'
  | 'Insufficient evidence'
  | 'Needs user clarification'
  | 'Unable to verify';

export type ApplicationStatus =
  | 'Saved'
  | 'Ready to Apply'
  | 'Applied'
  | 'In Review'
  | 'Interview'
  | 'Selected'
  | 'Rejected'
  | 'Withdrawn';

export interface UserAccount {
  uid: string;
  username: string;
  fullName: string;
  email: string;
  mobile: string;
  authProvider: 'password' | 'google' | 'demo';
  accountType: AccountType;
  onboardingCompleted: boolean;
  avatarId: string;
  avatarDataUrl?: string;
  aiConsentAccepted: boolean;
  isDemo: boolean;
  notificationPreferences: {
    certificates: boolean;
    learning: boolean;
    opportunities: boolean;
    applications: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface StudentProfile {
  userId: string;
  educationType: string;
  institution: string;
  degree: string;
  specialization: string;
  currentYearOrSemester: string;
  graduationYear: string;
  location: string;
  careerGoal: string;
  interests: string[];
  learningEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProfessionalProfile {
  userId: string;
  fullName: string;
  currentDesignation: string;
  industry: string;
  yearsExperience: number;
  careerInterests: string[];
  desiredJobRole: string;
  preferredLocation: string;
  workModePreference: 'Remote' | 'Hybrid' | 'On-site' | 'Flexible';
  expectedSalary: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserSkill {
  id: string;
  userId: string;
  name: string;
  proficiency: number;
  source: SkillSource;
  category: string;
  createdAt: string;
  updatedAt: string;
}

export interface EducationRecord {
  id: string;
  userId: string;
  educationType: string;
  institution: string;
  course: string;
  specialization: string;
  yearLabel: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExperienceRecord {
  id: string;
  userId: string;
  role: string;
  company: string;
  durationYears: number;
  startDate: string;
  endDate: string;
  highlights: string;
  source: SkillSource;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRecord {
  id: string;
  userId: string;
  title: string;
  description: string;
  technologies: string[];
  repoUrl?: string;
  source: SkillSource;
  createdAt: string;
  updatedAt: string;
}

export interface CareerTwinEvent {
  id: string;
  timestamp: string;
  action: string;
  detail: string;
  impactScoreDelta: number;
  evidenceType: SkillSource;
}

export interface CareerTwin {
  userId: string;
  accountType: 'student' | 'professional';
  readinessScore: number;
  summary: string;
  changeHistory: CareerTwinEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface ExtractedResumeData {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  education: Array<{ degree: string; institution: string; year: string }>;
  employmentHistory: Array<{ role: string; company: string; durationYears: number; startDate: string; endDate: string; highlights: string }>;
  totalExperienceYears: number;
  skills: string[];
  projects: Array<{ name: string; description: string; technologies: string[] }>;
  certifications: string[];
  achievements: string[];
  technicalCompetencies: string[];
}

export interface ResumeRecord {
  id: string;
  userId: string;
  versionName: string;
  fileName: string;
  rawText: string;
  extractedData: ExtractedResumeData;
  targetRole: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeGapItem {
  item: string;
  whyItMatters: string;
  priority: 'Mandatory' | 'Optional';
  howToImprove: string;
  suggestedEvidence: string;
}

export interface ResumeImprovementSuggestion {
  id: string;
  section: string;
  currentText: string;
  suggestedText: string;
  rationale: string;
  applied: boolean;
}

export interface ResumeAnalysis {
  id: string;
  userId: string;
  resumeId: string;
  targetRole: string;
  completenessScore: number;
  completenessBreakdown: Array<{ section: string; present: boolean; weight: number; note: string }>;
  compatibilityScore: number;
  compatibilityBreakdown: Array<{ criterion: string; score: number; maxScore: number; detail: string }>;
  matchedSkills: string[];
  missingMandatorySkills: string[];
  missingOptionalSkills: string[];
  gaps: ResumeGapItem[];
  improvements: ResumeImprovementSuggestion[];
  keywordSuggestions: string[];
  formattingRecommendations: string[];
  reportSummary: string;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateRecord {
  id: string;
  userId: string;
  title: string;
  issuer: string;
  issueDate: string;
  fileName: string;
  verificationStatus: VerificationStatus;
  supportedSkills: string[];
  analysisNotes: string;
  irregularities: string[];
  createdAt: string;
  updatedAt: string;
}

export interface GitHubRepoRecord {
  id: string;
  userId: string;
  repoUrl: string;
  repoName: string;
  owner: string;
  verificationStatus: VerificationStatus;
  detectedSkills: string[];
  languages: Record<string, number>;
  stars: number;
  hasReadme: boolean;
  analysisSummary: string;
  supportedExplanation: string;
  createdAt: string;
  updatedAt: string;
}

export interface LearningRoadmapStage {
  stage: 'Beginner' | 'Intermediate' | 'Advanced';
  skillToLearn: string;
  whyRequired: string;
  currentProficiency: number;
  targetProficiency: number;
  priority: 'High' | 'Medium' | 'Low';
  recommendedResourceTitle: string;
  recommendedResourceUrl: string;
  recommendedResourcePlatform: string;
  practicalTask: string;
  estimatedDuration: string;
}

export interface LearningRoadmap {
  id: string;
  userId: string;
  targetGoal: string;
  stages: LearningRoadmapStage[];
  createdAt: string;
  updatedAt: string;
}

export interface LearningTask {
  id: string;
  userId: string;
  roadmapId: string;
  skillName: string;
  stage: 'Beginner' | 'Intermediate' | 'Advanced';
  title: string;
  resourceTitle: string;
  resourceUrl: string;
  estimatedDuration: string;
  status: 'not_started' | 'in_progress' | 'completed';
  notes: string;
  evidenceSummary: string;
  createdAt: string;
  updatedAt: string;
}

export interface LearningProgress {
  userId: string;
  completedTasksCount: number;
  totalTasksCount: number;
  completedHours: number;
  lastActiveTopic: string;
  updatedAt: string;
}

export interface EvaluatedInternship {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: 'Remote' | 'Hybrid' | 'On-site';
  duration: string;
  requiredSkills: string[];
  eligibility: string;
  deadline: string;
  applicationLink: string;
  hasApplicationFee: boolean;
  applicationFeeAmount: string;
  hasStipend: boolean;
  stipendAmount: string;
  description: string;
  source: string;
  isDemoData: boolean;
  skillMatchPercentage: number;
  matchedSkills: string[];
  missingSkills: string[];
  eligibilityStatus: 'Eligible now' | 'Potentially eligible after learning' | 'Not currently eligible';
}

export interface InternshipApplication {
  id: string;
  userId: string;
  internshipId: string;
  title: string;
  company: string;
  status: ApplicationStatus;
  matchPercentage: number;
  resumeVersion: string;
  applicationLink: string;
  createdAt: string;
  updatedAt: string;
}

export interface EvaluatedJob {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: 'Remote' | 'Hybrid' | 'On-site';
  salary: string;
  requiredSkills: string[];
  experienceRequiredYears: number;
  experienceLabel: string;
  description: string;
  source: string;
  applicationLink: string;
  publishedAt: string;
  retrievedAt: string;
  freshnessLabel: string;
  isDemoData: boolean;
  compatibilityScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  reasons: string[];
  supportingProfileParts: string[];
  gapExplanation?: string;
  recommendedResources?: Array<{ skill: string; courseTitle: string; url: string }>;
}

export interface JobMatch {
  id: string;
  userId: string;
  externalJobId: string;
  title: string;
  company: string;
  source: string;
  compatibilityScore: number;
  status: 'Saved' | 'Ready' | 'Applied';
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  suggestedFollowUps?: string[];
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: 'certificate' | 'learning' | 'roadmap' | 'opportunity' | 'application' | 'profile';
  read: boolean;
  createdAt: string;
}

export interface WorkspaceData {
  user: UserAccount;
  studentProfile: StudentProfile | null;
  professionalProfile: ProfessionalProfile | null;
  skills: UserSkill[];
  education: EducationRecord[];
  experience: ExperienceRecord[];
  projects: ProjectRecord[];
  careerTwin: CareerTwin | null;
  resumes: ResumeRecord[];
  resumeAnalyses: ResumeAnalysis[];
  certificates: CertificateRecord[];
  githubRepositories: GitHubRepoRecord[];
  learningRoadmaps: LearningRoadmap[];
  learningTasks: LearningTask[];
  learningProgress: LearningProgress;
  internshipApplications: InternshipApplication[];
  jobMatches: JobMatch[];
  conversation: ChatMessage[];
  notifications: NotificationItem[];
}
