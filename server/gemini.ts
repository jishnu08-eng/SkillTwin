import { GoogleGenAI, Type } from '@google/genai';
import type {
  ExtractedResumeData,
  LearningRoadmapStage,
  ResumeAnalysis,
  UserSkill,
  VerificationStatus,
} from './types.ts';

const MODEL = 'gemini-4-hydrogen';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
    (err as Error & { code?: string }).code = 'KEY_MISSING';
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function classifyGeminiError(error: unknown): { status: number; code: string; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const code = (error as { code?: string })?.code;
  if (code === 'KEY_MISSING' || raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      code: 'KEY_MISSING',
      message: 'Gemini API key is not configured yet. Add GEMINI_API_KEY in AI Studio Settings > Secrets to enable AI analysis.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429') || raw.toLowerCase().includes('quota')) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message: 'Free-tier Gemini API quota has been temporarily reached. Please wait a moment and try again.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: 'Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    code: 'AI_ERROR',
    message: raw || 'Unable to complete AI analysis at this time.',
  };
}

export async function analyzeCertificateWithGemini(params: {
  fileName: string;
  mimeType: string;
  base64Data?: string;
  extractedText?: string;
  userTitleHint?: string;
  userIssuerHint?: string;
}): Promise<{
  title: string;
  issuer: string;
  issueDate: string;
  supportedSkills: string[];
  verificationStatus: VerificationStatus;
  analysisNotes: string;
  irregularities: string[];
}> {
  const ai = getClient();
  const prompt = `Analyze this uploaded certificate document for SkillTwin.
File name: ${params.fileName}
User-provided title hint: ${params.userTitleHint || 'None'}
User-provided issuer hint: ${params.userIssuerHint || 'None'}
${params.extractedText ? `Extracted document text:\n${params.extractedText.slice(0, 8000)}` : ''}

CRITICAL HONESTY RULES:
1. Extract the certificate title, issuing organization, and issue date if visible. If not visible, say "Not clearly stated".
2. Identify only skills genuinely supported by the certificate content.
3. Check for consistency and obvious irregularities (e.g., missing recipient/issuer, mismatched dates, unreadable text, blank file).
4. Set verificationStatus honestly:
   - NEVER return "Verified by available source" because AI alone has not contacted an external issuer verification registry.
   - Return "AI-reviewed, not independently verified" when the certificate appears readable and consistent.
   - Return "Insufficient evidence" if the document is too sparse or lacks course/issuer details.
   - Return "Needs user clarification" if details conflict or are unclear.
   - Return "Unable to verify" if unreadable.`;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (params.base64Data && (params.mimeType === 'application/pdf' || params.mimeType.startsWith('image/'))) {
    parts.push({ inlineData: { mimeType: params.mimeType, data: params.base64Data } });
  }
  parts.push({ text: prompt });

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: { parts },
    config: {
      systemInstruction:
        'You are an honest, supportive academic and professional credential reviewer. Never fabricate verification or skills.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          issuer: { type: Type.STRING },
          issueDate: { type: Type.STRING },
          supportedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          verificationStatus: {
            type: Type.STRING,
            enum: [
              'AI-reviewed, not independently verified',
              'Insufficient evidence',
              'Needs user clarification',
              'Unable to verify',
            ],
          },
          analysisNotes: { type: Type.STRING },
          irregularities: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['title', 'issuer', 'issueDate', 'supportedSkills', 'verificationStatus', 'analysisNotes', 'irregularities'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  return {
    title: parsed.title || params.userTitleHint || params.fileName,
    issuer: parsed.issuer || params.userIssuerHint || 'Unknown Issuer',
    issueDate: parsed.issueDate || 'Not specified',
    supportedSkills: Array.isArray(parsed.supportedSkills) ? parsed.supportedSkills.slice(0, 12) : [],
    verificationStatus: parsed.verificationStatus || 'AI-reviewed, not independently verified',
    analysisNotes: parsed.analysisNotes || 'Reviewed by SkillTwin AI.',
    irregularities: Array.isArray(parsed.irregularities) ? parsed.irregularities : [],
  };
}

export async function analyzeGitHubRepoWithGemini(params: {
  repoUrl: string;
  repoMeta: {
    fullName: string;
    description: string;
    stars: number;
    languages: Record<string, number>;
    readmeSnippet: string;
    rootFiles: string[];
  };
}): Promise<{
  detectedSkills: string[];
  analysisSummary: string;
  supportedExplanation: string;
  verificationStatus: VerificationStatus;
}> {
  const ai = getClient();
  const prompt = `Review this publicly accessible GitHub repository retrieved directly from the GitHub API:
Repository: ${params.repoMeta.fullName} (${params.repoUrl})
Description: ${params.repoMeta.description || 'None'}
Stars: ${params.repoMeta.stars}
Languages (bytes): ${JSON.stringify(params.repoMeta.languages)}
Root files/directories: ${params.repoMeta.rootFiles.join(', ')}
README excerpt:
${params.repoMeta.readmeSnippet.slice(0, 5000)}

Explain clearly:
1. Which technical skills are demonstrably supported by the actual languages, files, and README above.
2. Which skills cannot be verified from this repo alone.
3. A concise, encouraging evaluation of code organization and evidence of work.
Set verificationStatus to "Verified by available source" if languages/files/README clearly demonstrate working code, or "Insufficient evidence" if the repository is essentially empty.`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction:
        'You are a technical mentor reviewing real GitHub repository metadata. Only cite languages, files, and concepts present in the provided data.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          detectedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          analysisSummary: { type: Type.STRING },
          supportedExplanation: { type: Type.STRING },
          verificationStatus: {
            type: Type.STRING,
            enum: ['Verified by available source', 'Insufficient evidence', 'Needs user clarification'],
          },
        },
        required: ['detectedSkills', 'analysisSummary', 'supportedExplanation', 'verificationStatus'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  return {
    detectedSkills: Array.isArray(parsed.detectedSkills) ? parsed.detectedSkills.slice(0, 12) : Object.keys(params.repoMeta.languages),
    analysisSummary: parsed.analysisSummary || 'GitHub repository reviewed.',
    supportedExplanation: parsed.supportedExplanation || 'Skills inferred from repository languages and structure.',
    verificationStatus: parsed.verificationStatus || 'Verified by available source',
  };
}

export async function generateLearningRoadmapWithGemini(params: {
  accountType: 'student' | 'professional';
  targetGoal: string;
  currentSkills: UserSkill[];
  educationOrExperience: string;
}): Promise<LearningRoadmapStage[]> {
  const ai = getClient();
  const skillsList = params.currentSkills.map((s) => `${s.name} (${s.proficiency}%)`).join(', ') || 'None recorded yet';
  const prompt = `Create a personalized, realistic learning roadmap for a ${params.accountType === 'student' ? 'Student / Intern' : 'Working Professional'}.
Career Goal / Target Role: ${params.targetGoal}
Background: ${params.educationOrExperience}
Current Skills: ${skillsList}

Produce 5 to 7 sequential learning steps spanning Beginner, Intermediate, and Advanced stages (where applicable).
For every item provide:
- stage: "Beginner" | "Intermediate" | "Advanced"
- skillToLearn
- whyRequired (plain language explanation tied to the career goal)
- currentProficiency (0-100 number based on user's current skills)
- targetProficiency (0-100 number)
- priority: "High" | "Medium" | "Low"
- recommendedResourceTitle (real free course/tutorial/docs name)
- recommendedResourceUrl (real, legitimate free URL such as https://www.freecodecamp.org, https://developer.mozilla.org, https://react.dev/learn, https://www.youtube.com/results?search_query=..., https://www.kaggle.com/learn, https://cs50.harvard.edu, https://roadmap.sh)
- recommendedResourcePlatform (e.g., "YouTube", "freeCodeCamp", "MDN Web Docs", "Official Docs", "Kaggle Learn")
- practicalTask (a concrete hands-on project or exercise the user can submit evidence for)
- estimatedDuration (e.g., "6 hours", "1 week")`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction:
        'You are a supportive career mentor designing practical, 100% free-resource learning roadmaps. Never require paid courses.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            stage: { type: Type.STRING, enum: ['Beginner', 'Intermediate', 'Advanced'] },
            skillToLearn: { type: Type.STRING },
            whyRequired: { type: Type.STRING },
            currentProficiency: { type: Type.NUMBER },
            targetProficiency: { type: Type.NUMBER },
            priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
            recommendedResourceTitle: { type: Type.STRING },
            recommendedResourceUrl: { type: Type.STRING },
            recommendedResourcePlatform: { type: Type.STRING },
            practicalTask: { type: Type.STRING },
            estimatedDuration: { type: Type.STRING },
          },
          required: [
            'stage',
            'skillToLearn',
            'whyRequired',
            'currentProficiency',
            'targetProficiency',
            'priority',
            'recommendedResourceTitle',
            'recommendedResourceUrl',
            'recommendedResourcePlatform',
            'practicalTask',
            'estimatedDuration',
          ],
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '[]').trim());
  return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
}

export async function generateLearningMonitorAdvice(params: {
  userName: string;
  careerGoal: string;
  completedCount: number;
  totalCount: number;
  incompleteTasks: string[];
  completedTasks: string[];
  skills: UserSkill[];
}): Promise<{
  encouragement: string;
  nextSuggestedActivity: string;
  skillsNeedingPractice: string[];
  roadmapAdjustmentTip: string;
  conceptExplanationTip: string;
}> {
  const ai = getClient();
  const prompt = `Act as SkillTwin's supportive AI Learning Monitor for ${params.userName}.
Career Goal: ${params.careerGoal}
Recorded progress: ${params.completedCount} of ${params.totalCount} roadmap tasks completed.
Completed tasks: ${params.completedTasks.join(', ') || 'None yet'}
Incomplete tasks: ${params.incompleteTasks.join(', ') || 'All current tasks completed'}
Current tracked skills: ${params.skills.map((s) => `${s.name} (${s.proficiency}%)`).join(', ') || 'None'}

Provide warm, practical mentorship grounded ONLY in the recorded activity above. Never claim you observed external websites.`;

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction:
        'You are a friendly, encouraging career mentor. Explain clearly, avoid false promises, and base advice strictly on recorded tasks.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          encouragement: { type: Type.STRING },
          nextSuggestedActivity: { type: Type.STRING },
          skillsNeedingPractice: { type: Type.ARRAY, items: { type: Type.STRING } },
          roadmapAdjustmentTip: { type: Type.STRING },
          conceptExplanationTip: { type: Type.STRING },
        },
        required: [
          'encouragement',
          'nextSuggestedActivity',
          'skillsNeedingPractice',
          'roadmapAdjustmentTip',
          'conceptExplanationTip',
        ],
      },
    },
  });

  return JSON.parse((response.text ?? '{}').trim());
}

export async function extractAndAnalyzeResumeWithGemini(params: {
  fileName: string;
  mimeType: string;
  base64Data?: string;
  rawText?: string;
  targetRole: string;
}): Promise<{
  extracted: ExtractedResumeData;
  analysis: Omit<ResumeAnalysis, 'id' | 'userId' | 'resumeId' | 'createdAt' | 'updatedAt'>;
}> {
  const ai = getClient();
  const prompt = `Extract structured resume information and perform a transparent, non-fabricating resume & role compatibility evaluation.
Target Job Role: ${params.targetRole}
File Name: ${params.fileName}
${params.rawText ? `Resume Text:\n${params.rawText.slice(0, 20000)}` : ''}

CRITICAL INTEGRITY RULES:
1. NEVER fabricate employment, years of experience, projects, skills, certificates, or degrees that are not present in the resume.
2. Compute totalExperienceYears accurately (including fractional values like 1.5, 2.5, 3.5, 5.5).
3. Evaluate TWO SEPARATE criteria clearly:
   A. Completeness sections: Contact Info, Professional Summary, Work Experience, Education, Skills, Projects, Certifications, Achievements. Do not penalize missing optional sections if irrelevant to the user's career level.
   B. Job Role Compatibility against "${params.targetRole}": list requiredSkillsForRole, matchedSkills, missingMandatorySkills, missingOptionalSkills, experienceFitNote, and specific gaps (what is missing, why it matters, Mandatory vs Optional, how to improve, what evidence user can provide).
4. Provide resume improvement suggestions ONLY rewording or restructuring actual evidence present in the resume (never inventing achievements or metrics).`;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (params.base64Data && params.mimeType === 'application/pdf') {
    parts.push({ inlineData: { mimeType: 'application/pdf', data: params.base64Data } });
  }
  parts.push({ text: prompt });

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: { parts },
    config: {
      systemInstruction:
        'You are an expert executive career advisor. Extract exact facts from the resume without inventing credentials, and deliver clear, actionable guidance.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          extracted: {
            type: Type.OBJECT,
            properties: {
              fullName: { type: Type.STRING },
              email: { type: Type.STRING },
              phone: { type: Type.STRING },
              location: { type: Type.STRING },
              summary: { type: Type.STRING },
              education: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    degree: { type: Type.STRING },
                    institution: { type: Type.STRING },
                    year: { type: Type.STRING },
                  },
                },
              },
              employmentHistory: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    role: { type: Type.STRING },
                    company: { type: Type.STRING },
                    durationYears: { type: Type.NUMBER },
                    startDate: { type: Type.STRING },
                    endDate: { type: Type.STRING },
                    highlights: { type: Type.STRING },
                  },
                },
              },
              totalExperienceYears: { type: Type.NUMBER },
              skills: { type: Type.ARRAY, items: { type: Type.STRING } },
              projects: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    description: { type: Type.STRING },
                    technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
              },
              certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
              achievements: { type: Type.ARRAY, items: { type: Type.STRING } },
              technicalCompetencies: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['fullName', 'summary', 'totalExperienceYears', 'skills', 'employmentHistory', 'education'],
          },
          requiredSkillsForRole: { type: Type.ARRAY, items: { type: Type.STRING } },
          matchedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          missingMandatorySkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          missingOptionalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          gaps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                item: { type: Type.STRING },
                whyItMatters: { type: Type.STRING },
                priority: { type: Type.STRING, enum: ['Mandatory', 'Optional'] },
                howToImprove: { type: Type.STRING },
                suggestedEvidence: { type: Type.STRING },
              },
              required: ['item', 'whyItMatters', 'priority', 'howToImprove', 'suggestedEvidence'],
            },
          },
          improvements: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                section: { type: Type.STRING },
                currentText: { type: Type.STRING },
                suggestedText: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
              required: ['section', 'currentText', 'suggestedText', 'rationale'],
            },
          },
          keywordSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          formattingRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          reportSummary: { type: Type.STRING },
        },
        required: [
          'extracted',
          'requiredSkillsForRole',
          'matchedSkills',
          'missingMandatorySkills',
          'missingOptionalSkills',
          'gaps',
          'improvements',
          'keywordSuggestions',
          'formattingRecommendations',
          'reportSummary',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  const ext: ExtractedResumeData = {
    fullName: parsed.extracted?.fullName || '',
    email: parsed.extracted?.email || '',
    phone: parsed.extracted?.phone || '',
    location: parsed.extracted?.location || '',
    summary: parsed.extracted?.summary || '',
    education: Array.isArray(parsed.extracted?.education) ? parsed.extracted.education : [],
    employmentHistory: Array.isArray(parsed.extracted?.employmentHistory) ? parsed.extracted.employmentHistory : [],
    totalExperienceYears: typeof parsed.extracted?.totalExperienceYears === 'number' ? parsed.extracted.totalExperienceYears : 0,
    skills: Array.isArray(parsed.extracted?.skills) ? parsed.extracted.skills : [],
    projects: Array.isArray(parsed.extracted?.projects) ? parsed.extracted.projects : [],
    certifications: Array.isArray(parsed.extracted?.certifications) ? parsed.extracted.certifications : [],
    achievements: Array.isArray(parsed.extracted?.achievements) ? parsed.extracted.achievements : [],
    technicalCompetencies: Array.isArray(parsed.extracted?.technicalCompetencies) ? parsed.extracted.technicalCompetencies : [],
  };

  // Transparent deterministic scoring calculation (never arbitrary AI numbers!)
  const analysis = computeExplainableResumeScores({
    extracted: ext,
    targetRole: params.targetRole,
    matchedSkills: Array.isArray(parsed.matchedSkills) ? parsed.matchedSkills : [],
    missingMandatorySkills: Array.isArray(parsed.missingMandatorySkills) ? parsed.missingMandatorySkills : [],
    missingOptionalSkills: Array.isArray(parsed.missingOptionalSkills) ? parsed.missingOptionalSkills : [],
    gaps: Array.isArray(parsed.gaps) ? parsed.gaps : [],
    improvements: Array.isArray(parsed.improvements)
      ? parsed.improvements.map((imp: { section: string; currentText: string; suggestedText: string; rationale: string }, idx: number) => ({
          id: `imp-${Date.now()}-${idx}`,
          section: imp.section,
          currentText: imp.currentText,
          suggestedText: imp.suggestedText,
          rationale: imp.rationale,
          applied: false,
        }))
      : [],
    keywordSuggestions: Array.isArray(parsed.keywordSuggestions) ? parsed.keywordSuggestions : [],
    formattingRecommendations: Array.isArray(parsed.formattingRecommendations) ? parsed.formattingRecommendations : [],
    reportSummary: parsed.reportSummary || 'Resume analyzed against target role criteria.',
  });

  return { extracted: ext, analysis };
}

export function computeExplainableResumeScores(params: {
  extracted: ExtractedResumeData;
  targetRole: string;
  matchedSkills: string[];
  missingMandatorySkills: string[];
  missingOptionalSkills: string[];
  gaps: ResumeAnalysis['gaps'];
  improvements: ResumeAnalysis['improvements'];
  keywordSuggestions: string[];
  formattingRecommendations: string[];
  reportSummary: string;
}): Omit<ResumeAnalysis, 'id' | 'userId' | 'resumeId' | 'createdAt' | 'updatedAt'> {
  const { extracted } = params;
  // A. Resume Completeness Score (weighted 100 pts)
  const sections: Array<{ section: string; present: boolean; weight: number; note: string }> = [
    {
      section: 'Contact Information',
      present: Boolean(extracted.fullName && (extracted.email || extracted.phone)),
      weight: 15,
      note: extracted.email || extracted.phone ? 'Name and contact details present' : 'Missing email or phone contact',
    },
    {
      section: 'Professional Summary',
      present: Boolean(extracted.summary && extracted.summary.trim().length >= 30),
      weight: 15,
      note: extracted.summary ? 'Summary statement provided' : 'Add a concise 2–3 sentence summary',
    },
    {
      section: 'Work Experience',
      present: extracted.employmentHistory.length > 0 || extracted.totalExperienceYears > 0,
      weight: 25,
      note: extracted.employmentHistory.length > 0 ? `${extracted.employmentHistory.length} role(s) listed` : 'Add role history & measurable impact',
    },
    {
      section: 'Education',
      present: extracted.education.length > 0,
      weight: 15,
      note: extracted.education.length > 0 ? `${extracted.education.length} education entry/entries` : 'Add degree or qualification',
    },
    {
      section: 'Relevant Skills',
      present: extracted.skills.length >= 3,
      weight: 15,
      note: `${extracted.skills.length} skill(s) listed`,
    },
    {
      section: 'Projects / Evidence',
      present: extracted.projects.length > 0 || extracted.employmentHistory.some((e) => e.highlights.length > 40),
      weight: 10,
      note: extracted.projects.length > 0 ? `${extracted.projects.length} project(s) included` : 'Covered via role highlights or add projects',
    },
    {
      section: 'Certifications / Achievements',
      present: extracted.certifications.length > 0 || extracted.achievements.length > 0,
      weight: 5,
      note: extracted.certifications.length + extracted.achievements.length > 0 ? 'Credentials or achievements included' : 'Optional unless required by role',
    },
  ];
  const completenessScore = sections.reduce((sum, s) => sum + (s.present ? s.weight : 0), 0);

  // B. Job Role Compatibility Score (separate 100-pt calculation)
  const totalReqSkills = params.matchedSkills.length + params.missingMandatorySkills.length;
  const reqSkillScore =
    totalReqSkills > 0 ? Math.round((params.matchedSkills.length / totalReqSkills) * 45) : 25;
  const preferredSkillScore = params.missingOptionalSkills.length <= 1 ? 15 : Math.max(5, 15 - params.missingOptionalSkills.length * 3);
  const expScore = extracted.totalExperienceYears >= 2 ? 20 : Math.round((extracted.totalExperienceYears / 2) * 20);
  const eduScore = extracted.education.length > 0 ? 10 : 4;
  const evidenceScore = extracted.projects.length > 0 || extracted.certifications.length > 0 ? 10 : 5;

  const compatibilityBreakdown = [
    {
      criterion: 'Required Skills Alignment',
      score: reqSkillScore,
      maxScore: 45,
      detail: `${params.matchedSkills.length} matched, ${params.missingMandatorySkills.length} mandatory missing`,
    },
    {
      criterion: 'Preferred & Adjacent Skills',
      score: preferredSkillScore,
      maxScore: 15,
      detail: `${params.missingOptionalSkills.length} optional skill gap(s)`,
    },
    {
      criterion: 'Relevant Experience Duration',
      score: expScore,
      maxScore: 20,
      detail: `${extracted.totalExperienceYears} years documented`,
    },
    {
      criterion: 'Education Baseline',
      score: eduScore,
      maxScore: 10,
      detail: extracted.education.length > 0 ? 'Education section verified in resume' : 'No education entry parsed',
    },
    {
      criterion: 'Projects & Credentials Evidence',
      score: evidenceScore,
      maxScore: 10,
      detail: `${extracted.projects.length} project(s), ${extracted.certifications.length} certification(s)`,
    },
  ];

  const compatibilityScore = Math.min(
    100,
    compatibilityBreakdown.reduce((acc, item) => acc + item.score, 0)
  );

  return {
    targetRole: params.targetRole,
    completenessScore,
    completenessBreakdown: sections,
    compatibilityScore,
    compatibilityBreakdown,
    matchedSkills: params.matchedSkills,
    missingMandatorySkills: params.missingMandatorySkills,
    missingOptionalSkills: params.missingOptionalSkills,
    gaps: params.gaps,
    improvements: params.improvements,
    keywordSuggestions: params.keywordSuggestions,
    formattingRecommendations: params.formattingRecommendations,
    reportSummary: params.reportSummary,
  };
}

export async function chatWithSkillTwinAssistant(params: {
  accountType: 'student' | 'professional';
  userName: string;
  currentPage: string;
  profileContextSummary: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  userMessage: string;
}): Promise<{ reply: string; suggestedFollowUps: string[] }> {
  const ai = getClient();

  const platformDocs = `
SKILLTWIN WEBSITE-BOUND DOCUMENTATION:
- SkillTwin has two completely separate workspaces:
  1. Student / Intern Workspace (Overview, My Student Profile, Learn / Improve Skills, Get Internship, My Learning Roadmap, My Certificates, My Projects and GitHub, My Applications, My Progress, Career Twin, SkillTwin AI Assistant, Settings).
  2. Working Professional Workspace (Overview, My Professional Profile, Resume Intelligence, Discover Jobs, Personalized Job Marketplace, Skill Gap Analysis, Learning and Development, My Experience, My Certificates, Career Twin, SkillTwin AI Assistant, Settings).
- Key Workflows:
  * Certificates: Upload PDF/Image/DOCX under "My Certificates" or "Learn / Improve Skills". AI reads issuer, course, date, and skills, and marks honest status ("AI-reviewed, not independently verified", "Insufficient evidence", etc. — never falsely claiming issuer registry verification).
  * GitHub Analysis: Submit a public GitHub URL in "My Projects and GitHub". SkillTwin fetches real public repo metadata/README via GitHub API and analyzes evidence with Gemini ("Verified by available source" when repo code is confirmed).
  * Learning Roadmap & Learning Monitor: Generates Beginner/Intermediate/Advanced stages using free resources (YouTube, freeCodeCamp, MDN, Official Docs). Progress is tracked only from recorded task completions and submitted evidence.
  * Internships (Student): Filter by all 4 independent combinations of Application Fee (Yes/No) and Stipend (Yes/No). Application Fee is money charged to the student (shows legitimacy warning); Stipend is money paid to the student. Eligibility tiers: Eligible now, Potentially eligible after learning, Not currently eligible (students are never permanently blocked).
  * Resume Intelligence (Professional): Upload PDF/DOCX/TXT, edit AI-extracted fields freely (never overwritten without permission). Shows TWO SEPARATE scores: Resume Completeness Score (sections present) and Job Role Compatibility Score (fit for target role). AI suggests wording improvements without fabricating experience.
  * Discover Jobs vs Personalized Job Marketplace: "Discover Jobs" shows current-fit roles from live public feeds (Remotive, Arbeitnow, optional Adzuna). "Personalized Job Marketplace" separates "Jobs matching current skills" and "Potential future opportunities" with gap roadmaps.
  * Career Twin: Automatically updates and logs change history whenever skills, certificates, GitHub repos, learning tasks, experience, or resumes are updated. Distinguishes user-entered, AI-extracted, and verified evidence.
`;

  const systemInstruction = `You are the SkillTwin AI Assistant — a polite, supportive, website-bound personal assistant.
Logged-in User: ${params.userName} (${params.accountType === 'student' ? 'Student / Intern account' : 'Working Professional account'})
Current Page: ${params.currentPage}
User's Current SkillTwin Data:
${params.profileContextSummary}

${platformDocs}

STRICT BOUNDARIES:
1. You are strictly a website-bound SkillTwin assistant, NOT a general internet search engine.
2. If the user asks something completely unrelated to SkillTwin, career development on SkillTwin, or their SkillTwin profile/features (e.g., general trivia, cooking recipes, weather, random internet searches), politely explain that it is outside SkillTwin's supported platform assistance and guide them back to how you can help inside SkillTwin.
3. Never invent features, fake scores, or unverified facts about the user. Ground every answer in the user's actual data above and SkillTwin's real navigation/features.
4. Give clear, step-by-step instructions in simple, encouraging language.`;

  const contents = [
    ...params.history.slice(-8).map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }],
    })),
    { role: 'user', parts: [{ text: params.userMessage }] },
  ];

  const response = await ai.models.generateContent({
    model: MODEL,
    contents,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: { type: Type.STRING },
          suggestedFollowUps: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['reply', 'suggestedFollowUps'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  return {
    reply: parsed.reply || 'I am here to help you navigate SkillTwin. Could you rephrase your question?',
    suggestedFollowUps: Array.isArray(parsed.suggestedFollowUps) ? parsed.suggestedFollowUps.slice(0, 3) : [],
  };
}
