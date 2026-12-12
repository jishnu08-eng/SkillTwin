import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  CheckCircle2,
  Compass,
  Download,
  ExternalLink,
  FileText,
  Layers,
  LayoutDashboard,
  Map,
  Menu,
  Plus,
  Printer,
  Settings,
  ShieldAlert,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  User,
  X,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '../api';
import type { EvaluatedJob, ExtractedResumeData, WorkspaceData } from '../types';
import { AVATAR_OPTIONS, AvatarBadge } from './AvatarBadge';
import { CareerTwinView } from './CareerTwinView';
import { ChatbotWidget } from './ChatbotWidget';
import { SettingsView } from './SettingsView';
import { useToast } from './Toast';

type ProSection =
  | 'overview'
  | 'profile'
  | 'resume'
  | 'discover-jobs'
  | 'marketplace'
  | 'skill-gap'
  | 'learning'
  | 'experience'
  | 'certificates'
  | 'career-twin'
  | 'assistant'
  | 'settings';

const PRO_NAV_ITEMS: Array<{ id: ProSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'My Professional Profile', icon: User },
  { id: 'resume', label: 'Resume Intelligence', icon: FileText },
  { id: 'discover-jobs', label: 'Discover Jobs', icon: Compass },
  { id: 'marketplace', label: 'Personalized Job Marketplace', icon: Layers },
  { id: 'skill-gap', label: 'Skill Gap Analysis', icon: Target },
  { id: 'learning', label: 'Learning and Development', icon: BookOpen },
  { id: 'experience', label: 'My Experience', icon: Briefcase },
  { id: 'certificates', label: 'My Certificates', icon: Award },
  { id: 'career-twin', label: 'Career Twin', icon: TrendingUp },
  { id: 'assistant', label: 'SkillTwin AI Assistant', icon: Bot },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface ProfessionalWorkspaceProps {
  workspace: WorkspaceData;
  onWorkspaceUpdate: (ws: WorkspaceData) => void;
  onLogout: () => void;
  onAccountDeleted: () => void;
}

export function ProfessionalWorkspace({
  workspace,
  onWorkspaceUpdate,
  onLogout,
  onAccountDeleted,
}: ProfessionalWorkspaceProps) {
  const { notify } = useToast();
  const [section, setSection] = useState<ProSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const pp = workspace.professionalProfile;
  const latestResume = workspace.resumes[0] || null;
  const latestAnalysis =
    (latestResume && workspace.resumeAnalyses.find((a) => a.resumeId === latestResume.id)) ||
    workspace.resumeAnalyses[0] ||
    null;

  // Profile Editor State
  const [editFullName, setEditFullName] = useState(workspace.user.fullName);
  const [editDesignation, setEditDesignation] = useState(pp?.currentDesignation || '');
  const [editIndustry, setEditIndustry] = useState(pp?.industry || '');
  const [editYearsExp, setEditYearsExp] = useState(String(pp?.yearsExperience ?? 2.5));
  const [editDesiredRole, setEditDesiredRole] = useState(pp?.desiredJobRole || '');
  const [editLocation, setEditLocation] = useState(pp?.preferredLocation || '');
  const [editWorkMode, setEditWorkMode] = useState<'Remote' | 'Hybrid' | 'On-site' | 'Flexible'>(
    pp?.workModePreference || 'Hybrid'
  );
  const [editSalary, setEditSalary] = useState(pp?.expectedSalary || '');
  const [editInterests, setEditInterests] = useState((pp?.careerInterests || []).join(', '));
  const [savingProfile, setSavingProfile] = useState(false);

  // Skill Manager State
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillProf, setNewSkillProf] = useState('75');

  // Resume Upload & Manual Extraction Edit State
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeTextInput, setResumeTextInput] = useState('');
  const [resumeTargetRole, setResumeTargetRole] = useState(pp?.desiredJobRole || 'Senior Software Engineer');
  const [resumeVersionName, setResumeVersionName] = useState('');
  const [resumeConsent, setResumeConsent] = useState(workspace.user.aiConsentAccepted);
  const [analyzingResume, setAnalyzingResume] = useState(false);
  const [draftResume, setDraftResume] = useState<ExtractedResumeData | null>(latestResume?.extractedData || null);
  const [draftSkillsText, setDraftSkillsText] = useState((latestResume?.extractedData.skills || []).join(', '));
  const [syncToProfileOnSave, setSyncToProfileOnSave] = useState(false);
  const [savingResumeEdits, setSavingResumeEdits] = useState(false);

  // Discover Jobs State
  const [jobQuery, setJobQuery] = useState('');
  const [jobLocationFilter, setJobLocationFilter] = useState('');
  const [jobWorkModeFilter, setJobWorkModeFilter] = useState<'all' | 'remote' | 'hybrid' | 'on-site'>('all');
  const [jobMaxExp, setJobMaxExp] = useState('');
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [liveJobsAvailable, setLiveJobsAvailable] = useState(true);
  const [liveJobs, setLiveJobs] = useState<EvaluatedJob[]>([]);
  const [demoJobs, setDemoJobs] = useState<EvaluatedJob[]>([]);
  const [sourcesStatus, setSourcesStatus] = useState<Array<{ provider: string; ok: boolean; count: number; note?: string }>>([]);

  // Personalized Job Marketplace State
  const [loadingMarketplace, setLoadingMarketplace] = useState(false);
  const [marketplaceLiveAvailable, setMarketplaceLiveAvailable] = useState(true);
  const [currentMatchJobs, setCurrentMatchJobs] = useState<EvaluatedJob[]>([]);
  const [futureOpportunityJobs, setFutureOpportunityJobs] = useState<EvaluatedJob[]>([]);

  // Learning & Development State
  const [roadmapGoalInput, setRoadmapGoalInput] = useState(pp?.desiredJobRole || 'Staff Software Engineer');
  const [generatingRoadmap, setGeneratingRoadmap] = useState(false);
  const [taskDrafts, setTaskDrafts] = useState<Record<string, { notes: string; evidence: string }>>({});
  const [loadingMonitor, setLoadingMonitor] = useState(false);
  const [monitorAdvice, setMonitorAdvice] = useState<{
    encouragement: string;
    nextSuggestedActivity: string;
    skillsNeedingPractice: string[];
    roadmapAdjustmentTip: string;
    conceptExplanationTip: string;
  } | null>(null);

  // Experience Editor State
  const [expRole, setExpRole] = useState('');
  const [expCompany, setExpCompany] = useState('');
  const [expDuration, setExpDuration] = useState('1.5');
  const [expStartDate, setExpStartDate] = useState('');
  const [expEndDate, setExpEndDate] = useState('Present');
  const [expHighlights, setExpHighlights] = useState('');
  const [savingExp, setSavingExp] = useState(false);

  // Certificates State
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certTitleHint, setCertTitleHint] = useState('');
  const [certIssuerHint, setCertIssuerHint] = useState('');
  const [certConsent, setCertConsent] = useState(workspace.user.aiConsentAccepted);
  const [analyzingCert, setAnalyzingCert] = useState(false);

  // Sync local profile and resume draft state when workspace resets or switches
  useEffect(() => {
    setEditFullName(workspace.user.fullName);
    setEditDesignation(pp?.currentDesignation || '');
    setEditIndustry(pp?.industry || '');
    setEditYearsExp(String(pp?.yearsExperience ?? 0));
    setEditDesiredRole(pp?.desiredJobRole || '');
    setEditLocation(pp?.preferredLocation || '');
    setEditWorkMode(pp?.workModePreference || 'Hybrid');
    setEditSalary(pp?.expectedSalary || '');
    setEditInterests((pp?.careerInterests || []).join(', '));
    setResumeConsent(workspace.user.aiConsentAccepted);
    setCertConsent(workspace.user.aiConsentAccepted);
    if (pp?.desiredJobRole) {
      setResumeTargetRole(pp.desiredJobRole);
      setRoadmapGoalInput(pp.desiredJobRole);
    }
  }, [workspace.user.uid, workspace.user.updatedAt, pp]);

  useEffect(() => {
    if (latestResume) {
      setDraftResume(structuredClone(latestResume.extractedData));
      setDraftSkillsText(latestResume.extractedData.skills.join(', '));
    } else {
      setDraftResume(null);
      setDraftSkillsText('');
    }
  }, [latestResume?.id, latestResume?.updatedAt]);

  const unreadNotifications = workspace.notifications.filter((n) => !n.read).length;

  const profileCompleteness = useMemo(() => {
    const checks = [
      { label: 'Full name & designation', ok: Boolean(workspace.user.fullName && pp?.currentDesignation) },
      { label: 'Industry & fractional experience', ok: Boolean(pp?.industry && (pp?.yearsExperience ?? 0) >= 0) },
      { label: 'Desired role & location', ok: Boolean(pp?.desiredJobRole && pp?.preferredLocation) },
      { label: 'At least 4 tracked skills', ok: workspace.skills.length >= 4 },
      { label: 'Uploaded resume analyzed', ok: workspace.resumes.length > 0 },
      { label: 'Employment experience entry', ok: workspace.experience.length > 0 },
    ];
    const done = checks.filter((c) => c.ok).length;
    return {
      percent: Math.round((done / checks.length) * 100),
      missing: checks.filter((c) => !c.ok).map((c) => c.label),
    };
  }, [workspace, pp]);

  const fetchDiscoverJobs = async () => {
    setLoadingJobs(true);
    try {
      const params = new URLSearchParams();
      if (jobQuery.trim()) params.set('q', jobQuery.trim());
      if (jobLocationFilter.trim()) params.set('location', jobLocationFilter.trim());
      if (jobWorkModeFilter !== 'all') params.set('workMode', jobWorkModeFilter);
      if (jobMaxExp.trim()) params.set('maxExp', jobMaxExp.trim());

      const res = await apiRequest<{
        liveAvailable: boolean;
        listings: EvaluatedJob[];
        demoListings: EvaluatedJob[];
        sourcesStatus: Array<{ provider: string; ok: boolean; count: number; note?: string }>;
      }>(`/api/jobs/discover?${params.toString()}`);

      setLiveJobsAvailable(res.liveAvailable);
      setLiveJobs(res.listings);
      setDemoJobs(res.demoListings);
      setSourcesStatus(res.sourcesStatus);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to fetch job listings.', 'error');
    } finally {
      setLoadingJobs(false);
    }
  };

  const fetchMarketplace = async () => {
    setLoadingMarketplace(true);
    try {
      const res = await apiRequest<{
        liveAvailable: boolean;
        matchingCurrentSkills: EvaluatedJob[];
        potentialFutureOpportunities: EvaluatedJob[];
        sourcesStatus: Array<{ provider: string; ok: boolean; count: number; note?: string }>;
      }>('/api/jobs/marketplace');
      setMarketplaceLiveAvailable(res.liveAvailable);
      setCurrentMatchJobs(res.matchingCurrentSkills);
      setFutureOpportunityJobs(res.potentialFutureOpportunities);
      setSourcesStatus(res.sourcesStatus);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load Personalized Job Marketplace.', 'error');
    } finally {
      setLoadingMarketplace(false);
    }
  };

  useEffect(() => {
    if (section === 'discover-jobs' || section === 'overview') {
      fetchDiscoverJobs();
    }
    if (section === 'marketplace') {
      fetchMarketplace();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, workspace.skills.length, pp?.yearsExperience]);

  const handleSaveProProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedExp = parseFloat(editYearsExp);
    if (Number.isNaN(parsedExp) || parsedExp < 0) {
      notify('Enter a valid non-negative years of experience value (e.g. 3.5).', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/professional/profile', {
        method: 'POST',
        body: JSON.stringify({
          fullName: editFullName,
          currentDesignation: editDesignation,
          industry: editIndustry,
          yearsExperience: parsedExp,
          desiredJobRole: editDesiredRole,
          preferredLocation: editLocation,
          workModePreference: editWorkMode,
          expectedSalary: editSalary,
          careerInterests: editInterests.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      onWorkspaceUpdate(res.workspace);
      notify('Professional profile updated and synced with Career Twin.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 100 * 1024) {
      notify('Profile photo must be under 100 KB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        try {
          const res = await apiRequest<{ workspace: WorkspaceData }>('/api/professional/profile', {
            method: 'POST',
            body: JSON.stringify({ avatarDataUrl: reader.result }),
          });
          onWorkspaceUpdate(res.workspace);
          notify('Profile photo updated.', 'success');
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Photo upload failed.', 'error');
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAvatarPreset = async (avatarId: string) => {
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/account/settings', {
        method: 'PUT',
        body: JSON.stringify({ avatarId, avatarDataUrl: '' }),
      });
      onWorkspaceUpdate(res.workspace);
      notify('Avatar updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update avatar.', 'error');
    }
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/skills', {
        method: 'POST',
        body: JSON.stringify({ name: newSkillName.trim(), proficiency: Number(newSkillProf) || 75 }),
      });
      onWorkspaceUpdate(res.workspace);
      setNewSkillName('');
      notify('Skill added to Career Twin.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to add skill.', 'error');
    }
  };

  const handleRemoveSkill = async (skillId: string) => {
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>(`/api/skills/${skillId}`, { method: 'DELETE' });
      onWorkspaceUpdate(res.workspace);
      notify('Skill removed.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to remove skill.', 'error');
    }
  };

  const handleAnalyzeResume = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resumeConsent) {
      notify('Please check the consent box before sending your resume for AI analysis.', 'error');
      return;
    }
    if (!resumeFile && !resumeTextInput.trim()) {
      notify('Upload a PDF/DOCX/TXT resume file or paste your resume content.', 'error');
      return;
    }
    setAnalyzingResume(true);
    try {
      const form = new FormData();
      if (resumeFile) form.append('file', resumeFile);
      if (resumeTextInput.trim()) form.append('resumeText', resumeTextInput.trim());
      form.append('targetRole', resumeTargetRole.trim() || 'Senior Software Engineer');
      form.append('versionName', resumeVersionName.trim() || `${resumeTargetRole.trim() || 'Resume'}_v1`);
      form.append('consentConfirmed', 'true');

      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/resumes/analyze', {
        method: 'POST',
        body: form,
      });
      onWorkspaceUpdate(res.workspace);
      setResumeFile(null);
      setResumeTextInput('');
      notify('Resume analyzed: Completeness & Job Compatibility scores updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Resume analysis failed.', 'error');
    } finally {
      setAnalyzingResume(false);
    }
  };

  const handleSaveManualResumeEdits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!latestResume || !draftResume) return;
    setSavingResumeEdits(true);
    try {
      const updatedPayload: ExtractedResumeData = {
        ...draftResume,
        skills: draftSkillsText.split(',').map((s) => s.trim()).filter(Boolean),
      };
      const res = await apiRequest<{ workspace: WorkspaceData }>(`/api/resumes/${latestResume.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          extractedData: updatedPayload,
          syncToProfile: syncToProfileOnSave,
        }),
      });
      onWorkspaceUpdate(res.workspace);
      notify('Manual resume corrections saved and scores recalculated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save resume edits.', 'error');
    } finally {
      setSavingResumeEdits(false);
    }
  };

  const handleApplyImprovement = async (improvementId: string) => {
    if (!latestResume) return;
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>(`/api/resumes/${latestResume.id}/apply-improvement`, {
        method: 'POST',
        body: JSON.stringify({ improvementId }),
      });
      onWorkspaceUpdate(res.workspace);
      notify('Confirmed wording improvement applied to your resume version.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to apply suggestion.', 'error');
    }
  };

  const handleExportResumeTxt = () => {
    if (!draftResume) return;
    const lines = [
      draftResume.fullName.toUpperCase(),
      `${draftResume.email} | ${draftResume.phone} | ${draftResume.location}`,
      `Total Experience: ${draftResume.totalExperienceYears} years`,
      '',
      'PROFESSIONAL SUMMARY',
      draftResume.summary,
      '',
      'EMPLOYMENT HISTORY',
      ...draftResume.employmentHistory.map(
        (e) => `- ${e.role} at ${e.company} (${e.startDate} – ${e.endDate}, ${e.durationYears} yrs)\n  ${e.highlights}`
      ),
      '',
      'EDUCATION',
      ...draftResume.education.map((ed) => `- ${ed.degree} — ${ed.institution} (${ed.year})`),
      '',
      'SKILLS',
      draftResume.skills.join(', '),
      '',
      'PROJECTS',
      ...draftResume.projects.map((p) => `- ${p.name}: ${p.description} [${p.technologies.join(', ')}]`),
      '',
      'CERTIFICATIONS',
      ...draftResume.certifications.map((c) => `- ${c}`),
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(latestResume?.versionName || 'SkillTwin_Resume').replace(/\s+/g, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Resume exported as clean text (.txt). Use Print / Save PDF for formatted PDF export.', 'info');
  };

  const handleSaveJobMatch = async (job: EvaluatedJob, status: 'Saved' | 'Ready' | 'Applied') => {
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/jobs/matches', {
        method: 'POST',
        body: JSON.stringify({
          externalJobId: job.id,
          title: job.title,
          company: job.company,
          source: job.source,
          compatibilityScore: job.compatibilityScore,
          status,
        }),
      });
      onWorkspaceUpdate(res.workspace);
      notify(`"${job.title}" marked as ${status}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save job status.', 'error');
    }
  };

  const handleGenerateRoadmap = async (goalOverride?: string) => {
    const goal = (goalOverride || roadmapGoalInput).trim();
    if (!goal) {
      notify('Enter a target role or skill goal for your roadmap.', 'error');
      return;
    }
    setGeneratingRoadmap(true);
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/roadmap/generate', {
        method: 'POST',
        body: JSON.stringify({ targetGoal: goal }),
      });
      onWorkspaceUpdate(res.workspace);
      setRoadmapGoalInput(goal);
      setSection('learning');
      notify(`Generated personalized upskilling roadmap for "${goal}".`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to generate roadmap.', 'error');
    } finally {
      setGeneratingRoadmap(false);
    }
  };

  const handleTaskUpdate = async (taskId: string, status: 'not_started' | 'in_progress' | 'completed') => {
    const draft = taskDrafts[taskId];
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>(`/api/learning/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          ...(draft ? { notes: draft.notes, evidenceSummary: draft.evidence } : {}),
        }),
      });
      onWorkspaceUpdate(res.workspace);
      notify(
        status === 'completed' ? 'Milestone completed! Career Twin updated.' : 'Learning task updated.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update task.', 'error');
    }
  };

  const handleAskMonitor = async () => {
    setLoadingMonitor(true);
    try {
      const res = await apiRequest<{ advice: typeof monitorAdvice }>('/api/learning/monitor', { method: 'POST' });
      setMonitorAdvice(res.advice);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'AI Learning Monitor unavailable.', 'error');
    } finally {
      setLoadingMonitor(false);
    }
  };

  const handleAddExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    const dur = parseFloat(expDuration);
    if (!expRole.trim() || !expCompany.trim() || Number.isNaN(dur) || dur <= 0) {
      notify('Provide role, company, and valid fractional duration (e.g. 1.5 years).', 'error');
      return;
    }
    setSavingExp(true);
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/professional/profile', {
        method: 'POST',
        body: JSON.stringify({
          newExperience: {
            role: expRole.trim(),
            company: expCompany.trim(),
            durationYears: dur,
            startDate: expStartDate.trim(),
            endDate: expEndDate.trim() || 'Present',
            highlights: expHighlights.trim(),
          },
        }),
      });
      onWorkspaceUpdate(res.workspace);
      setExpRole('');
      setExpCompany('');
      setExpHighlights('');
      notify('Experience entry added to Career Twin.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to add experience.', 'error');
    } finally {
      setSavingExp(false);
    }
  };

  const handleUploadCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certFile) {
      notify('Select a certificate file first.', 'error');
      return;
    }
    if (!certConsent) {
      notify('Confirm AI document analysis consent first.', 'error');
      return;
    }
    setAnalyzingCert(true);
    try {
      const form = new FormData();
      form.append('file', certFile);
      form.append('title', certTitleHint);
      form.append('issuer', certIssuerHint);
      form.append('consentConfirmed', 'true');

      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/certificates/analyze', {
        method: 'POST',
        body: form,
      });
      onWorkspaceUpdate(res.workspace);
      setCertFile(null);
      setCertTitleHint('');
      setCertIssuerHint('');
      notify('Certificate analyzed with honest verification status.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Certificate analysis failed.', 'error');
    } finally {
      setAnalyzingCert(false);
    }
  };

  const handleDeleteCertificate = async (certId: string) => {
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>(`/api/certificates/${certId}`, { method: 'DELETE' });
      onWorkspaceUpdate(res.workspace);
      notify('Certificate removed.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/notifications/read-all', { method: 'POST' });
      onWorkspaceUpdate(res.workspace);
    } catch {}
  };

  const currentNavLabel = PRO_NAV_ITEMS.find((n) => n.id === section)?.label || 'Overview';

  const scoreChartData = latestAnalysis
    ? latestAnalysis.compatibilityBreakdown.map((b) => ({
        name: b.criterion.length > 16 ? b.criterion.slice(0, 15) + '…' : b.criterion,
        score: Math.round((b.score / Math.max(1, b.maxScore)) * 100),
      }))
    : workspace.skills.slice(0, 6).map((s) => ({
        name: s.name.length > 14 ? s.name.slice(0, 13) + '…' : s.name,
        score: s.proficiency,
      }));

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-slate-900 flex">
      {/* Executive Dark Obsidian Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-68 bg-[#0F172A] text-slate-200 border-r border-slate-800 shrink-0 no-print">
        <div className="px-5 h-16 flex items-center justify-between border-b border-slate-800">
          <div>
            <span className="text-lg font-bold text-white font-display tracking-tight">SkillTwin</span>
            <p className="text-[11px] font-medium text-amber-400">Executive Career Suite</p>
          </div>
          {workspace.user.isDemo && (
            <span className="text-[10px] font-mono uppercase tracking-wider text-amber-300 border border-amber-500/40 px-1.5 py-0.5 rounded">
              Demo
            </span>
          )}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {PRO_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer text-left ${
                  active ? 'bg-amber-600 text-white' : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 bg-slate-900/60 flex items-center gap-3">
          <AvatarBadge
            fullName={workspace.user.fullName}
            avatarId={workspace.user.avatarId}
            avatarDataUrl={workspace.user.avatarDataUrl}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">{workspace.user.fullName}</p>
            <p className="text-[11px] text-slate-400 truncate">
              {pp?.currentDesignation || 'Professional'} · {pp?.yearsExperience ?? 0} yrs
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-[#0F172A] text-slate-200 h-full flex flex-col">
            <div className="px-5 h-16 flex items-center justify-between border-b border-slate-800">
              <span className="text-lg font-bold text-white font-display">SkillTwin Pro</span>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1.5 text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {PRO_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg cursor-pointer text-left ${
                      active ? 'bg-amber-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-5 sm:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 truncate">
                Professional Workspace / <span className="text-slate-900 font-medium">{currentNavLabel}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden sm:block text-xs text-slate-600 font-mono tabular-nums">
              Target: <span className="font-semibold text-slate-900">{pp?.desiredJobRole || 'Set Target Role'}</span>
            </div>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-amber-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center font-mono">
                    {unreadNotifications}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">Executive Alerts</span>
                    <button onClick={markAllNotificationsRead} className="text-xs text-amber-700 hover:underline cursor-pointer">
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {workspace.notifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500">No notifications yet.</p>
                    ) : (
                      workspace.notifications.slice(0, 10).map((n) => (
                        <div key={n.id} className={`p-3.5 text-xs ${n.read ? 'bg-white' : 'bg-amber-50/50'}`}>
                          <p className="font-semibold text-slate-900">{n.title}</p>
                          <p className="text-slate-600 mt-0.5">{n.message}</p>
                          <p className="text-[11px] text-slate-400 mt-1 font-mono">
                            {new Date(n.createdAt).toLocaleString()}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-[1280px] w-full mx-auto space-y-6">
          {/* 1. OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="bg-[#0F172A] text-white rounded-xl p-6 sm:p-7 flex flex-wrap items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <p className="text-xs font-medium text-amber-400">
                    {pp?.currentDesignation || 'Working Professional'} · {pp?.industry || 'Technology'} ·{' '}
                    {pp?.workModePreference || 'Hybrid'}
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold font-display">
                    Welcome, {workspace.user.fullName}
                  </h1>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Target Direction: <span className="text-white font-medium">{pp?.desiredJobRole || 'Define desired role'}</span>.
                    Resume Completeness and Role Compatibility are evaluated separately to pinpoint concrete evidence gaps.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => setSection('resume')}
                    className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    Analyze / Edit Resume
                  </button>
                  <button
                    onClick={() => setSection('discover-jobs')}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium rounded-lg cursor-pointer border border-slate-700"
                  >
                    Discover Live Jobs
                  </button>
                </div>
              </div>

              {/* Dual Scores + Experience + Career Twin KPI Strip */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
                  <p className="text-xs text-slate-500">Resume Completeness Score</p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-slate-900">
                    {latestAnalysis ? `${latestAnalysis.completenessScore}%` : '—'}
                  </p>
                  <p className="text-xs text-slate-600">Structural sections present</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
                  <p className="text-xs text-slate-500">Job Role Compatibility Score</p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-amber-700">
                    {latestAnalysis ? `${latestAnalysis.compatibilityScore}%` : '—'}
                  </p>
                  <p className="text-xs text-slate-600 truncate">
                    Target: {latestAnalysis?.targetRole || pp?.desiredJobRole || 'Not analyzed'}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
                  <p className="text-xs text-slate-500">Confirmed Experience</p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-slate-900">
                    {pp?.yearsExperience ?? 0} <span className="text-base font-normal text-slate-500">yrs</span>
                  </p>
                  <p className="text-xs text-slate-600">{workspace.experience.length} role record(s)</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
                  <p className="text-xs text-slate-500">Career Twin Readiness</p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-emerald-700">
                    {workspace.careerTwin?.readinessScore ?? 25}%
                  </p>
                  <p className="text-xs text-slate-600">{workspace.skills.length} tracked skills</p>
                </div>
              </div>

              {/* Analytics & Top Matched Live Jobs */}
              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900">
                      {latestAnalysis ? 'Role Compatibility Criteria Breakdown' : 'Tracked Skill Depth'}
                    </h2>
                    <button
                      onClick={() => setSection('skill-gap')}
                      className="text-xs font-medium text-amber-700 hover:underline cursor-pointer"
                    >
                      Inspect Skill Gaps →
                    </button>
                  </div>
                  {scoreChartData.length > 0 ? (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={scoreChartData} margin={{ top: 8, right: 12, left: 0, bottom: 24 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} interval={0} angle={-16} textAnchor="end" />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
                          <Tooltip />
                          <Bar dataKey="score" fill="#B45309" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500 py-12 text-center">
                      Upload a resume or add skills to view analytics.
                    </p>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900">Matched Live Roles</h2>
                    <button
                      onClick={() => setSection('discover-jobs')}
                      className="text-xs font-medium text-amber-700 hover:underline cursor-pointer"
                    >
                      View All →
                    </button>
                  </div>
                  {loadingJobs ? (
                    <p className="text-xs text-slate-500 py-6">Querying job feeds...</p>
                  ) : (
                    <div className="space-y-3">
                      {(liveJobsAvailable ? liveJobs : demoJobs).slice(0, 3).map((job) => (
                        <div key={job.id} className="border border-slate-200 rounded-lg p-3.5 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-slate-900">{job.title}</p>
                            <span className="text-xs font-mono font-bold text-amber-700 tabular-nums shrink-0">
                              {job.compatibilityScore}%
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            {job.company} · {job.location} · {job.workMode}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Source: {job.source} {job.isDemoData ? '(DEMO DATA)' : `· ${job.freshnessLabel}`}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. MY PROFESSIONAL PROFILE */}
          {section === 'profile' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 font-display">My Professional Profile</h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Confirmed manual details—never overwritten automatically by AI extraction without your permission.
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Profile Completeness</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-amber-700">
                    {profileCompleteness.percent}%
                  </p>
                </div>
              </div>

              {profileCompleteness.missing.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900">
                  <span className="font-semibold">Recommended additions: </span>
                  {profileCompleteness.missing.join(' · ')}
                </div>
              )}

              <div className="grid lg:grid-cols-12 gap-6">
                <form onSubmit={handleSaveProProfile} className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 pb-4">
                    <AvatarBadge
                      fullName={workspace.user.fullName}
                      avatarId={workspace.user.avatarId}
                      avatarDataUrl={workspace.user.avatarDataUrl}
                      size="lg"
                    />
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {AVATAR_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleAvatarPreset(opt.id)}
                            className={`w-7 h-7 rounded-md ${opt.bg} text-white text-[10px] font-semibold cursor-pointer ${
                              workspace.user.avatarId === opt.id && !workspace.user.avatarDataUrl
                                ? `ring-2 ${opt.ring} ring-offset-1`
                                : 'opacity-80'
                            }`}
                          >
                            {workspace.user.fullName.slice(0, 2).toUpperCase()}
                          </button>
                        ))}
                        <label className="px-3 py-1 text-xs font-medium border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer">
                          Upload Photo
                          <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                        </label>
                      </div>
                      <p className="text-[11px] text-slate-500">Supports avatar presets or custom portrait under 100 KB.</p>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                      <input
                        value={editFullName}
                        onChange={(e) => setEditFullName(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Current Designation</label>
                      <input
                        value={editDesignation}
                        onChange={(e) => setEditDesignation(e.target.value)}
                        placeholder="e.g. Software Engineer II"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Industry</label>
                      <input
                        value={editIndustry}
                        onChange={(e) => setEditIndustry(e.target.value)}
                        placeholder="e.g. Cloud SaaS / FinTech"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Years of Experience (Fractional supported)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="60"
                          value={editYearsExp}
                          onChange={(e) => setEditYearsExp(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                          required
                        />
                        {['1.5', '2.5', '3.5', '5.5'].map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setEditYearsExp(v)}
                            className="px-2 py-2 text-xs font-mono border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer shrink-0"
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Desired Job Role</label>
                      <input
                        value={editDesiredRole}
                        onChange={(e) => setEditDesiredRole(e.target.value)}
                        placeholder="e.g. Senior Backend Engineer"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Location</label>
                      <input
                        value={editLocation}
                        onChange={(e) => setEditLocation(e.target.value)}
                        placeholder="e.g. Bengaluru / Remote"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Work Mode Preference</label>
                      <select
                        value={editWorkMode}
                        onChange={(e) => setEditWorkMode(e.target.value as typeof editWorkMode)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="Remote">Remote</option>
                        <option value="Hybrid">Hybrid</option>
                        <option value="On-site">On-site</option>
                        <option value="Flexible">Flexible</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Expected Salary (Optional)</label>
                      <input
                        value={editSalary}
                        onChange={(e) => setEditSalary(e.target.value)}
                        placeholder="e.g. ₹22L – ₹28L"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Career Interests (comma-separated)</label>
                    <input
                      value={editInterests}
                      onChange={(e) => setEditInterests(e.target.value)}
                      placeholder="Distributed Systems, Platform Engineering, AI Tooling"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    {savingProfile ? 'Saving...' : 'Save Confirmed Profile'}
                  </button>
                </form>

                {/* Tracked Skills Manager */}
                <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Skill Inventory</h2>
                  <form onSubmit={handleAddSkill} className="space-y-2">
                    <input
                      value={newSkillName}
                      onChange={(e) => setNewSkillName(e.target.value)}
                      placeholder="Add skill (e.g. Kubernetes)"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="10"
                        max="100"
                        value={newSkillProf}
                        onChange={(e) => setNewSkillProf(e.target.value)}
                        className="w-24 px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                      />
                      <button
                        type="submit"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Skill
                      </button>
                    </div>
                  </form>

                  <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                    {workspace.skills.map((sk) => (
                      <div key={sk.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-semibold text-slate-900">{sk.name}</p>
                          <p className="text-slate-500">
                            {sk.proficiency}% · {sk.source}
                          </p>
                        </div>
                        <button
                          onClick={() => handleRemoveSkill(sk.id)}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Remove skill"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. RESUME INTELLIGENCE */}
          {section === 'resume' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 no-print">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 font-display">Resume Intelligence</h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Upload PDF, DOCX, or TXT resumes to extract structured experience, review two separate transparent
                    scores, manually edit fields, and confirm evidence-backed improvements.
                  </p>
                </div>
                {draftResume && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleExportResumeTxt}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export .TXT
                    </button>
                    <button
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print / Save PDF
                    </button>
                  </div>
                )}
              </div>

              {/* Upload & Analyze Card */}
              <form onSubmit={handleAnalyzeResume} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 no-print">
                <h2 className="text-base font-bold text-slate-900">Upload &amp; Analyze Resume</h2>
                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Target Job Role *</label>
                    <input
                      value={resumeTargetRole}
                      onChange={(e) => setResumeTargetRole(e.target.value)}
                      placeholder="e.g. Senior Full-Stack Engineer"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Resume Version Name</label>
                    <input
                      value={resumeVersionName}
                      onChange={(e) => setResumeVersionName(e.target.value)}
                      placeholder="e.g. Backend_Lead_2026"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Resume File (PDF / DOCX / TXT)</label>
                    <input
                      type="file"
                      accept=".pdf,.docx,.txt"
                      onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-800 file:font-medium cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Or Paste Resume Text Directly (optional if file uploaded)
                  </label>
                  <textarea
                    rows={4}
                    value={resumeTextInput}
                    onChange={(e) => setResumeTextInput(e.target.value)}
                    placeholder="Paste plain resume content here if you do not have a PDF/DOCX handy..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resumeConsent}
                    onChange={(e) => setResumeConsent(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>
                    I consent to sending my uploaded/pasted resume text over SkillTwin&apos;s server-side Gemini route for
                    structured extraction and role scoring. Never shares with external users or fabricates credentials.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={analyzingResume}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  {analyzingResume ? 'Extracting & Analyzing with Gemini...' : 'Extract & Evaluate Resume'}
                </button>
              </form>

              {/* TWO SEPARATE PERCENTAGES (Never combined!) */}
              {latestAnalysis && (
                <div className="grid lg:grid-cols-2 gap-6 no-print">
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                    <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                      <div>
                        <p className="text-xs font-semibold text-slate-500">Metric A · Independent Structure Audit</p>
                        <h2 className="text-lg font-bold text-slate-900">Resume Completeness Score</h2>
                      </div>
                      <span className="text-3xl font-bold font-mono tabular-nums text-slate-900">
                        {latestAnalysis.completenessScore}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      Measures whether core resume sections are present. Irrelevant sections are not penalized.
                    </p>
                    <div className="space-y-2">
                      {latestAnalysis.completenessBreakdown.map((item) => (
                        <div key={item.section} className="flex items-center justify-between text-xs border-b border-slate-100 pb-2 last:border-0">
                          <div>
                            <p className="font-semibold text-slate-800">{item.section}</p>
                            <p className="text-slate-500">{item.note}</p>
                          </div>
                          <span className={`font-mono font-semibold ${item.present ? 'text-emerald-700' : 'text-amber-700'}`}>
                            {item.present ? `+${item.weight} pts` : `0/${item.weight}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                    <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                      <div>
                        <p className="text-xs font-semibold text-amber-700">Metric B · Role Fit Evaluation</p>
                        <h2 className="text-lg font-bold text-slate-900">Job Role Compatibility Score</h2>
                        <p className="text-xs text-slate-500">Target: {latestAnalysis.targetRole}</p>
                      </div>
                      <span className="text-3xl font-bold font-mono tabular-nums text-amber-700">
                        {latestAnalysis.compatibilityScore}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{latestAnalysis.reportSummary}</p>
                    <div className="space-y-2">
                      {latestAnalysis.compatibilityBreakdown.map((c) => (
                        <div key={c.criterion} className="flex items-center justify-between text-xs border-b border-slate-100 pb-2 last:border-0">
                          <div className="pr-3">
                            <p className="font-semibold text-slate-800">{c.criterion}</p>
                            <p className="text-slate-500">{c.detail}</p>
                          </div>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                            {c.score}/{c.maxScore}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Manual Editing of Extracted Resume Details */}
              {draftResume && latestResume && (
                <form onSubmit={handleSaveManualResumeEdits} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 no-print">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Edit Extracted Resume Data ({latestResume.versionName})
                      </h2>
                      <p className="text-xs text-slate-500">
                        Correct any AI-extracted field manually. Confirmed values are preserved and recalculate your scores transparently.
                      </p>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                      <input
                        value={draftResume.fullName}
                        onChange={(e) => setDraftResume({ ...draftResume, fullName: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                      <input
                        value={draftResume.email}
                        onChange={(e) => setDraftResume({ ...draftResume, email: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                      <input
                        value={draftResume.phone}
                        onChange={(e) => setDraftResume({ ...draftResume, phone: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Total Experience (Years)</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={draftResume.totalExperienceYears}
                        onChange={(e) =>
                          setDraftResume({
                            ...draftResume,
                            totalExperienceYears: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Professional Summary</label>
                    <textarea
                      rows={3}
                      value={draftResume.summary}
                      onChange={(e) => setDraftResume({ ...draftResume, summary: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Extracted Skills (comma-separated)</label>
                    <input
                      value={draftSkillsText}
                      onChange={(e) => setDraftSkillsText(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  {/* Editable Employment History */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800">Employment History</span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftResume({
                            ...draftResume,
                            employmentHistory: [
                              ...draftResume.employmentHistory,
                              { role: '', company: '', durationYears: 1.0, startDate: '', endDate: 'Present', highlights: '' },
                            ],
                          })
                        }
                        className="text-xs font-medium text-amber-700 hover:underline cursor-pointer"
                      >
                        + Add Role
                      </button>
                    </div>
                    {draftResume.employmentHistory.map((emp, idx) => (
                      <div key={idx} className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                        <div className="grid sm:grid-cols-4 gap-2">
                          <input
                            value={emp.role}
                            onChange={(e) => {
                              const next = [...draftResume.employmentHistory];
                              next[idx] = { ...emp, role: e.target.value };
                              setDraftResume({ ...draftResume, employmentHistory: next });
                            }}
                            placeholder="Role"
                            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                          />
                          <input
                            value={emp.company}
                            onChange={(e) => {
                              const next = [...draftResume.employmentHistory];
                              next[idx] = { ...emp, company: e.target.value };
                              setDraftResume({ ...draftResume, employmentHistory: next });
                            }}
                            placeholder="Company"
                            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                          />
                          <input
                            type="number"
                            step="0.5"
                            value={emp.durationYears}
                            onChange={(e) => {
                              const next = [...draftResume.employmentHistory];
                              next[idx] = { ...emp, durationYears: parseFloat(e.target.value) || 0 };
                              setDraftResume({ ...draftResume, employmentHistory: next });
                            }}
                            placeholder="Years"
                            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white font-mono"
                          />
                          <input
                            value={`${emp.startDate}${emp.endDate ? ` – ${emp.endDate}` : ''}`}
                            onChange={(e) => {
                              const parts = e.target.value.split('–').map((s) => s.trim());
                              const next = [...draftResume.employmentHistory];
                              next[idx] = { ...emp, startDate: parts[0] || '', endDate: parts[1] || '' };
                              setDraftResume({ ...draftResume, employmentHistory: next });
                            }}
                            placeholder="2023-01 – Present"
                            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={emp.highlights}
                          onChange={(e) => {
                            const next = [...draftResume.employmentHistory];
                            next[idx] = { ...emp, highlights: e.target.value };
                            setDraftResume({ ...draftResume, employmentHistory: next });
                          }}
                          placeholder="Key verifiable outcomes..."
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                        />
                      </div>
                    ))}
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={syncToProfileOnSave}
                      onChange={(e) => setSyncToProfileOnSave(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Also sync confirmed skills &amp; experience years to My Professional Profile (only when checked)</span>
                  </label>

                  <button
                    type="submit"
                    disabled={savingResumeEdits}
                    className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    {savingResumeEdits ? 'Saving & Recalculating...' : 'Confirm & Save Resume Corrections'}
                  </button>
                </form>
              )}

              {/* Missing Info + Non-Fabricating AI Improvements */}
              {latestAnalysis && (
                <div className="grid lg:grid-cols-12 gap-6 no-print">
                  <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                    <h2 className="text-base font-bold text-slate-900">Missing Information &amp; Structural Gaps</h2>
                    <div className="space-y-3">
                      {latestAnalysis.gaps.map((g, i) => (
                        <div key={i} className="p-3.5 border border-slate-200 rounded-lg space-y-1.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-900">{g.item}</span>
                            <span className={`font-semibold ${g.priority === 'Mandatory' ? 'text-red-700' : 'text-amber-700'}`}>
                              {g.priority}
                            </span>
                          </div>
                          <p className="text-slate-600">{g.whyItMatters}</p>
                          <p className="text-slate-800">
                            <span className="font-medium">How to improve:</span> {g.howToImprove}
                          </p>
                          <p className="text-slate-500">Evidence to provide: {g.suggestedEvidence}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">Confirm-Before-Apply AI Improvements</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Strictly improves presentation of your verified facts. Never invents jobs, degrees, or years.
                      </p>
                    </div>
                    <div className="space-y-3">
                      {latestAnalysis.improvements.map((imp) => (
                        <div key={imp.id} className="p-4 border border-slate-200 rounded-lg space-y-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-900">{imp.section}</span>
                            {imp.applied ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Applied
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleApplyImprovement(imp.id)}
                                className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded cursor-pointer"
                              >
                                Confirm &amp; Apply
                              </button>
                            )}
                          </div>
                          {imp.currentText && (
                            <p className="text-slate-500">
                              <span className="font-medium">Current:</span> {imp.currentText}
                            </p>
                          )}
                          <p className="text-slate-900 bg-amber-50/60 border border-amber-200/70 rounded p-2.5 leading-relaxed">
                            {imp.suggestedText}
                          </p>
                          <p className="text-slate-600">Why: {imp.rationale}</p>
                        </div>
                      ))}
                    </div>
                    {latestAnalysis.keywordSuggestions.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 text-xs">
                        <p className="font-semibold text-slate-800">Role Keyword Suggestions (use only where evidenced):</p>
                        <p className="text-slate-600 mt-1">{latestAnalysis.keywordSuggestions.join(' · ')}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Dedicated Print Layout for PDF Export */}
              {draftResume && (
                <div className="hidden print:block bg-white p-8 text-slate-900 space-y-4">
                  <div className="border-b border-slate-300 pb-3">
                    <h1 className="text-2xl font-bold">{draftResume.fullName}</h1>
                    <p className="text-xs text-slate-600">
                      {draftResume.email} · {draftResume.phone} · {draftResume.location} · {draftResume.totalExperienceYears} yrs exp
                    </p>
                  </div>
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider">Summary</h2>
                    <p className="text-xs mt-1 leading-relaxed">{draftResume.summary}</p>
                  </div>
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider">Experience</h2>
                    {draftResume.employmentHistory.map((e, i) => (
                      <div key={i} className="mt-2 text-xs">
                        <p className="font-semibold">
                          {e.role} — {e.company} ({e.startDate} – {e.endDate}, {e.durationYears} yrs)
                        </p>
                        <p className="text-slate-700 mt-0.5">{e.highlights}</p>
                      </div>
                    ))}
                  </div>
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider">Skills</h2>
                    <p className="text-xs mt-1">{draftResume.skills.join(' · ')}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. DISCOVER JOBS (LIVE REAL-TIME ENGINE) */}
          {section === 'discover-jobs' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 font-display">Discover Live Jobs</h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Separate from the Job Marketplace—displays real roles matched to your current skills, experience,
                    and work mode via authorized free feeds.
                  </p>
                </div>
                <div className="text-xs text-slate-500">
                  {sourcesStatus.map((s) => `${s.provider}: ${s.ok ? `${s.count} listings` : 'unavailable'}`).join(' · ')}
                </div>
              </div>

              {/* Filter Bar */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  value={jobQuery}
                  onChange={(e) => setJobQuery(e.target.value)}
                  placeholder="Role or skill (e.g. React, Python)"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  value={jobLocationFilter}
                  onChange={(e) => setJobLocationFilter(e.target.value)}
                  placeholder="Location (e.g. Remote, Europe)"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <select
                  value={jobWorkModeFilter}
                  onChange={(e) => setJobWorkModeFilter(e.target.value as typeof jobWorkModeFilter)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">All Work Modes</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="on-site">On-site</option>
                </select>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={jobMaxExp}
                  onChange={(e) => setJobMaxExp(e.target.value)}
                  placeholder="Max required exp (yrs)"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
                <button
                  type="button"
                  onClick={fetchDiscoverJobs}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Search &amp; Filter
                </button>
              </div>

              {!liveJobsAvailable && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3 text-sm text-amber-950">
                  <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Live job listings are temporarily unavailable from upstream APIs.</p>
                    <p className="text-xs text-amber-800 mt-0.5">
                      SkillTwin never fabricates live vacancies. Sample reference listings are shown strictly under the
                      DEMO DATA section below.
                    </p>
                  </div>
                </div>
              )}

              {loadingJobs ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                  Retrieving &amp; deduplicating live job opportunities...
                </div>
              ) : (
                <>
                  {liveJobsAvailable && (
                    <div className="space-y-4">
                      {liveJobs.length === 0 ? (
                        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                          No live listings matched your current filter criteria. Try clearing location or experience filters.
                        </div>
                      ) : (
                        liveJobs.map((job) => (
                          <div key={job.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                            <div className="flex flex-wrap items-start justify-between gap-4">
                              <div>
                                <h2 className="text-lg font-bold text-slate-900">{job.title}</h2>
                                <p className="text-sm text-slate-600 mt-0.5">
                                  {job.company} · {job.location} · {job.workMode} · Exp: {job.experienceLabel}
                                </p>
                                <p className="text-xs text-slate-500 mt-1">
                                  Source: {job.source} · {job.freshnessLabel} · Salary: {job.salary}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-xs text-slate-500">Compatibility</p>
                                <p className="text-2xl font-bold font-mono tabular-nums text-amber-700">
                                  {job.compatibilityScore}%
                                </p>
                              </div>
                            </div>

                            <p className="text-sm text-slate-700 leading-relaxed">{job.description}</p>

                            <div className="grid sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-100 rounded-lg p-3.5 text-xs">
                              <div>
                                <p className="font-semibold text-slate-800">Why Recommended</p>
                                <p className="text-slate-600 mt-1">{job.reasons.join(' · ')}</p>
                              </div>
                              <div>
                                <p className="font-semibold text-slate-800">Supporting Profile Evidence</p>
                                <p className="text-slate-600 mt-1">{job.supportingProfileParts.join(' · ')}</p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                              <div className="text-xs text-slate-600">
                                Matched: <span className="text-emerald-700 font-medium">{job.matchedSkills.join(', ') || 'General'}</span>
                                {job.missingSkills.length > 0 && (
                                  <>
                                    {' '}· Missing:{' '}
                                    <span className="text-amber-700 font-medium">{job.missingSkills.join(', ')}</span>
                                  </>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  onClick={() => handleSaveJobMatch(job, 'Saved')}
                                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                                >
                                  Save Job
                                </button>
                                <button
                                  onClick={() => handleSaveJobMatch(job, 'Applied')}
                                  className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 cursor-pointer"
                                >
                                  Mark Applied
                                </button>
                                <a
                                  href={job.applicationLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-lg"
                                >
                                  Apply on Original Site
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* Strictly separated DEMO DATA fallback section when live feeds fail */}
                  {!liveJobsAvailable && demoJobs.length > 0 && (
                    <div className="space-y-4 pt-2">
                      <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                        DEMO DATA — Reference Opportunities Only
                      </h2>
                      {demoJobs.map((job) => (
                        <div key={job.id} className="bg-white border border-dashed border-amber-400 rounded-xl p-6 space-y-3">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <span className="text-[11px] font-mono font-bold text-amber-800">DEMO DATA</span>
                              <h3 className="text-lg font-bold text-slate-900">{job.title}</h3>
                              <p className="text-xs text-slate-600">
                                {job.company} · {job.location} · {job.workMode} · {job.salary}
                              </p>
                            </div>
                            <span className="text-xl font-bold font-mono text-amber-700">{job.compatibilityScore}%</span>
                          </div>
                          <p className="text-xs text-slate-700">{job.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* 5. PERSONALIZED JOB MARKETPLACE */}
          {section === 'marketplace' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">Personalized Job Marketplace</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Clearly separates roles you qualify for right now from future opportunities unlocked by closing
                  specific skill gaps. Learning a skill improves readiness—it never guarantees hiring.
                </p>
              </div>

              {!marketplaceLiveAvailable && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900">
                  Showing DEMO DATA fallback listings because live upstream job APIs are unreachable right now.
                </div>
              )}

              {loadingMarketplace ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                  Evaluating marketplace compatibility tiers...
                </div>
              ) : (
                <>
                  {/* Category 1: Jobs matching current skills */}
                  <section className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <div>
                        <h2 className="text-lg font-bold text-slate-900">1. Jobs Matching Current Skills</h2>
                        <p className="text-xs text-slate-500">Roles aligned with your currently evidenced stack and experience.</p>
                      </div>
                      <span className="text-xs font-mono font-semibold text-emerald-700">
                        {currentMatchJobs.length} role(s)
                      </span>
                    </div>

                    {currentMatchJobs.length === 0 ? (
                      <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                        Add more core skills or analyze your resume to surface high-confidence current matches.
                      </div>
                    ) : (
                      <div className="grid md:grid-cols-2 gap-4">
                        {currentMatchJobs.map((job) => (
                          <div key={job.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 flex flex-col justify-between">
                            <div className="space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <h3 className="text-base font-bold text-slate-900">{job.title}</h3>
                                  <p className="text-xs text-slate-600">
                                    {job.company} · {job.location} · {job.workMode}
                                  </p>
                                </div>
                                <span className="text-lg font-bold font-mono tabular-nums text-emerald-700">
                                  {job.compatibilityScore}%
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 line-clamp-2">{job.description}</p>
                              <p className="text-xs text-emerald-700">
                                Evidence: {job.supportingProfileParts.join(' · ')}
                              </p>
                            </div>
                            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                              <span className="text-slate-500">{job.source}</span>
                              <a
                                href={job.applicationLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline"
                              >
                                View Original Posting <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Category 2: Potential future opportunities */}
                  <section className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <div>
                        <h2 className="text-lg font-bold text-slate-900">2. Potential Future Opportunities</h2>
                        <p className="text-xs text-slate-500">
                          Target roles you can grow toward after closing specific skill or experience gaps.
                        </p>
                      </div>
                      <span className="text-xs font-mono font-semibold text-amber-700">
                        {futureOpportunityJobs.length} growth role(s)
                      </span>
                    </div>

                    <div className="space-y-4">
                      {futureOpportunityJobs.map((job) => (
                        <div key={job.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                              <h3 className="text-lg font-bold text-slate-900">{job.title}</h3>
                              <p className="text-xs text-slate-600">
                                {job.company} · {job.location} · {job.workMode} · Required Exp: {job.experienceLabel}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs text-slate-500">Current Match</p>
                              <p className="text-xl font-bold font-mono tabular-nums text-amber-700">
                                {job.compatibilityScore}%
                              </p>
                            </div>
                          </div>

                          <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-4 space-y-2 text-xs">
                            <p className="font-semibold text-slate-900">
                              Missing Skills: {job.missingSkills.join(', ')}
                            </p>
                            <p className="text-slate-700">{job.gapExplanation}</p>
                            <p className="text-slate-600">
                              Closing these gaps increases profile readiness for screening—final selection always remains
                              with the employer.
                            </p>
                          </div>

                          {job.recommendedResources && job.recommendedResources.length > 0 && (
                            <div className="space-y-1.5 text-xs">
                              <p className="font-semibold text-slate-800">Recommended Free Courses &amp; Practice:</p>
                              <div className="flex flex-wrap gap-3">
                                {job.recommendedResources.map((r) => (
                                  <a
                                    key={r.skill}
                                    href={r.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-amber-700 hover:underline font-medium"
                                  >
                                    {r.courseTitle} <ExternalLink className="w-3 h-3" />
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-3 pt-1">
                            <button
                              type="button"
                              disabled={generatingRoadmap}
                              onClick={() => handleGenerateRoadmap(job.title)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              <Map className="w-3.5 h-3.5" />
                              Build SkillTwin Roadmap for {job.title}
                            </button>
                            <a
                              href={job.applicationLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                            >
                              Original Job Link <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </>
              )}
            </div>
          )}

          {/* 6. SKILL GAP ANALYSIS */}
          {section === 'skill-gap' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 font-display">Skill Gap Analysis</h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Prioritized breakdown of mandatory vs optional missing capabilities for{' '}
                    <span className="font-semibold text-slate-900">
                      {latestAnalysis?.targetRole || pp?.desiredJobRole || 'your target role'}
                    </span>
                    .
                  </p>
                </div>
                <button
                  type="button"
                  disabled={generatingRoadmap}
                  onClick={() => handleGenerateRoadmap(latestAnalysis?.targetRole || pp?.desiredJobRole)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {generatingRoadmap ? 'Building Roadmap...' : 'Generate Step-by-Step Roadmap'}
                </button>
              </div>

              {!latestAnalysis ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
                  <p className="text-sm text-slate-600">
                    Analyze a resume in Resume Intelligence first to unlock a tailored Mandatory vs Optional Skill Gap Report.
                  </p>
                  <button
                    onClick={() => setSection('resume')}
                    className="px-4 py-2 bg-slate-900 text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    Go to Resume Intelligence
                  </button>
                </div>
              ) : (
                <div className="grid lg:grid-cols-3 gap-6">
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                    <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
                      <ShieldAlert className="w-4 h-4" />
                      <h2>Mandatory Missing Skills</h2>
                    </div>
                    <p className="text-xs text-slate-500">Highest priority for target role screening.</p>
                    {latestAnalysis.missingMandatorySkills.length === 0 ? (
                      <p className="text-xs text-emerald-700 font-medium">No mandatory skill gaps flagged!</p>
                    ) : (
                      <div className="space-y-3 pt-2">
                        {latestAnalysis.missingMandatorySkills.map((sk) => (
                          <div key={sk} className="p-3 bg-red-50/60 border border-red-200 rounded-lg space-y-1.5 text-xs">
                            <p className="font-bold text-slate-900">{sk}</p>
                            <p className="text-slate-600">
                              Required for core delivery in {latestAnalysis.targetRole}. Build a verifiable project or upload a certificate.
                            </p>
                            <a
                              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(sk + ' system design production tutorial')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-amber-700 font-semibold hover:underline"
                            >
                              Free Learning Resource <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                    <h2 className="text-sm font-bold text-amber-700">Important &amp; Optional Additional Skills</h2>
                    <p className="text-xs text-slate-500">Strengthens competitiveness after mandatory gaps are closed.</p>
                    {latestAnalysis.missingOptionalSkills.length === 0 ? (
                      <p className="text-xs text-slate-500">No optional gaps listed.</p>
                    ) : (
                      <div className="space-y-3 pt-2">
                        {latestAnalysis.missingOptionalSkills.map((sk) => (
                          <div key={sk} className="p-3 bg-amber-50/50 border border-amber-200 rounded-lg space-y-1.5 text-xs">
                            <p className="font-bold text-slate-900">{sk}</p>
                            <a
                              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(sk + ' crash course')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-amber-700 font-semibold hover:underline"
                            >
                              Explore Free Tutorial <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                    <h2 className="text-sm font-bold text-emerald-700">Evidenced &amp; Matched Skills</h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {latestAnalysis.matchedSkills.join(' · ') || 'No direct matches recorded yet.'}
                    </p>
                    <div className="border-t border-slate-100 pt-3 space-y-2">
                      <p className="text-xs font-semibold text-slate-800">Add New Evidence</p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => setSection('certificates')}
                          className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          Upload Certificate
                        </button>
                        <button
                          onClick={() => setSection('experience')}
                          className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          Log Work Experience
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 7. LEARNING AND DEVELOPMENT */}
          {section === 'learning' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 font-display">Learning &amp; Development</h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Staged upskilling roadmap with free resources, evidence notes, and an honest AI Learning Monitor.
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="text-xs text-slate-500">Completed Milestones</p>
                  <p className="text-2xl font-bold text-amber-700">
                    {workspace.learningProgress.completedTasksCount} / {workspace.learningProgress.totalTasksCount}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center gap-3">
                <input
                  value={roadmapGoalInput}
                  onChange={(e) => setRoadmapGoalInput(e.target.value)}
                  placeholder="Target role or architecture capability..."
                  className="flex-1 min-w-[240px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  disabled={generatingRoadmap}
                  onClick={() => handleGenerateRoadmap()}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {generatingRoadmap ? 'Generating...' : 'Generate AI Roadmap'}
                </button>
                <button
                  type="button"
                  disabled={loadingMonitor}
                  onClick={handleAskMonitor}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {loadingMonitor ? 'Reviewing Progress...' : 'Ask AI Learning Monitor'}
                </button>
              </div>

              {monitorAdvice && (
                <div className="bg-slate-900 text-slate-100 rounded-xl p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-amber-400">AI Learning Monitor Feedback</h2>
                    <button onClick={() => setMonitorAdvice(null)} className="text-xs text-slate-400 hover:text-white cursor-pointer">
                      Dismiss
                    </button>
                  </div>
                  <p className="text-sm">{monitorAdvice.encouragement}</p>
                  <div className="grid sm:grid-cols-2 gap-3 text-xs pt-1">
                    <div className="bg-slate-800 rounded-lg p-3">
                      <p className="font-semibold text-amber-300">Next Practical Activity</p>
                      <p className="mt-1 text-slate-200">{monitorAdvice.nextSuggestedActivity}</p>
                    </div>
                    <div className="bg-slate-800 rounded-lg p-3">
                      <p className="font-semibold text-amber-300">Roadmap Adjustment Tip</p>
                      <p className="mt-1 text-slate-200">{monitorAdvice.roadmapAdjustmentTip}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                {workspace.learningTasks.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                    No active learning tasks yet. Generate a roadmap above for your target role.
                  </div>
                ) : (
                  workspace.learningTasks.map((task) => {
                    const draft = taskDrafts[task.id] || { notes: task.notes, evidence: task.evidenceSummary };
                    return (
                      <div key={task.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold text-amber-700">
                              {task.stage} Stage · {task.skillName} · {task.estimatedDuration}
                            </p>
                            <h3 className="text-base font-bold text-slate-900 mt-0.5">{task.title}</h3>
                            <a
                              href={task.resourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline mt-1"
                            >
                              {task.resourceTitle} <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                          <span
                            className={`text-xs font-semibold px-2.5 py-1 rounded ${
                              task.status === 'completed'
                                ? 'bg-emerald-50 text-emerald-700'
                                : task.status === 'in_progress'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {task.status === 'completed' ? 'Completed' : task.status === 'in_progress' ? 'In Progress' : 'Not Started'}
                          </span>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-3">
                          <input
                            value={draft.notes}
                            onChange={(e) => setTaskDrafts({ ...taskDrafts, [task.id]: { ...draft, notes: e.target.value } })}
                            placeholder="Study notes or takeaways..."
                            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                          <input
                            value={draft.evidence}
                            onChange={(e) => setTaskDrafts({ ...taskDrafts, [task.id]: { ...draft, evidence: e.target.value } })}
                            placeholder="Evidence URL or project outcome summary..."
                            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleTaskUpdate(task.id, 'in_progress')}
                            className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                          >
                            Mark In Progress / Save Notes
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTaskUpdate(task.id, 'completed')}
                            className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg cursor-pointer"
                          >
                            Mark Complete &amp; Update Career Twin
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* 8. MY EXPERIENCE */}
          {section === 'experience' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">My Experience Timeline</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Supports exact fractional years (e.g. 1.5, 2.5, 3.5, 5.5) and distinguishes confirmed entries from
                  AI-extracted resume records.
                </p>
              </div>

              <div className="grid lg:grid-cols-12 gap-6">
                <form onSubmit={handleAddExperience} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Add Employment Record</h2>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Role / Title *</label>
                    <input
                      value={expRole}
                      onChange={(e) => setExpRole(e.target.value)}
                      placeholder="e.g. Senior Frontend Engineer"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Company *</label>
                    <input
                      value={expCompany}
                      onChange={(e) => setExpCompany(e.target.value)}
                      placeholder="e.g. FinScale Systems"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Duration (Years) *</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step="0.5"
                        min="0.1"
                        value={expDuration}
                        onChange={(e) => setExpDuration(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                        required
                      />
                      {['0.5', '1.5', '2.5', '3.5'].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setExpDuration(v)}
                          className="px-2 py-2 text-xs font-mono border border-slate-200 rounded hover:bg-slate-100 cursor-pointer"
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
                      <input
                        value={expStartDate}
                        onChange={(e) => setExpStartDate(e.target.value)}
                        placeholder="e.g. 2023-06"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">End Date</label>
                      <input
                        value={expEndDate}
                        onChange={(e) => setExpEndDate(e.target.value)}
                        placeholder="Present"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Measurable Highlights</label>
                    <textarea
                      rows={3}
                      value={expHighlights}
                      onChange={(e) => setExpHighlights(e.target.value)}
                      placeholder="Architecture, systems owned, performance outcomes..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingExp}
                    className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    {savingExp ? 'Saving...' : 'Save Experience Record'}
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-4">
                  {workspace.experience.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                      No employment records saved yet. Add an entry on the left.
                    </div>
                  ) : (
                    workspace.experience.map((exp) => (
                      <div key={exp.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-bold text-slate-900">{exp.role}</h3>
                            <p className="text-xs text-slate-600">
                              {exp.company} · {exp.startDate || 'Start'} – {exp.endDate || 'Present'}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-mono font-bold text-amber-700 tabular-nums">
                              {exp.durationYears} yrs
                            </span>
                            <p className="text-[11px] text-slate-500">{exp.source}</p>
                          </div>
                        </div>
                        {exp.highlights && <p className="text-xs text-slate-700 leading-relaxed">{exp.highlights}</p>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 9. MY CERTIFICATES */}
          {section === 'certificates' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">My Certificates &amp; Credentials</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Upload certificates for Gemini content extraction with strict, honest verification labels—never
                  claiming issuer confirmation unless verified by an external source.
                </p>
              </div>

              <form onSubmit={handleUploadCertificate} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Certificate Title (Hint)</label>
                    <input
                      value={certTitleHint}
                      onChange={(e) => setCertTitleHint(e.target.value)}
                      placeholder="e.g. AWS Solutions Architect"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Issuer (Hint)</label>
                    <input
                      value={certIssuerHint}
                      onChange={(e) => setCertIssuerHint(e.target.value)}
                      placeholder="e.g. AWS / Coursera"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">File (PDF / DOCX / Image / TXT)</label>
                    <input
                      type="file"
                      accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
                      onChange={(e) => setCertFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-medium cursor-pointer"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={certConsent}
                    onChange={(e) => setCertConsent(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>I consent to server-side Gemini extraction for this certificate.</span>
                </label>

                <button
                  type="submit"
                  disabled={analyzingCert}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  {analyzingCert ? 'Analyzing Certificate...' : 'Analyze & Add Certificate'}
                </button>
              </form>

              <div className="grid md:grid-cols-2 gap-4">
                {workspace.certificates.map((cert) => (
                  <div key={cert.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">{cert.title}</h3>
                        <p className="text-xs text-slate-600">
                          {cert.issuer} · Issued {cert.issueDate || 'Not specified'} · {cert.fileName}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteCertificate(cert.id)}
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                        title="Remove certificate"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs font-semibold text-amber-700">Status: {cert.verificationStatus}</p>
                    <p className="text-xs text-slate-700">{cert.analysisNotes}</p>
                    {cert.supportedSkills.length > 0 && (
                      <p className="text-xs text-slate-600">
                        Supported Skills: <span className="font-medium text-slate-900">{cert.supportedSkills.join(', ')}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 10. CAREER TWIN */}
          {section === 'career-twin' && <CareerTwinView workspace={workspace} variant="professional" />}

          {/* 11. SKILLTWIN AI ASSISTANT */}
          {section === 'assistant' && (
            <ChatbotWidget
              accountType="professional"
              currentPage={currentNavLabel}
              messages={workspace.conversation}
              onMessagesChange={(messages) => onWorkspaceUpdate({ ...workspace, conversation: messages })}
              inlineMode
            />
          )}

          {/* 12. SETTINGS */}
          {section === 'settings' && (
            <SettingsView
              workspace={workspace}
              onWorkspaceUpdate={onWorkspaceUpdate}
              onLogout={onLogout}
              onAccountDeleted={onAccountDeleted}
            />
          )}
        </main>
      </div>

      {/* Floating Website-Bound SkillTwin Chatbot */}
      {section !== 'assistant' && (
        <ChatbotWidget
          accountType="professional"
          currentPage={currentNavLabel}
          messages={workspace.conversation}
          onMessagesChange={(messages) => onWorkspaceUpdate({ ...workspace, conversation: messages })}
        />
      )}
    </div>
  );
}
