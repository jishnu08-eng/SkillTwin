import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Compass,
  ExternalLink,
  GitBranch,
  GraduationCap,
  LayoutDashboard,
  Map,
  Menu,
  Plus,
  Settings,
  TrendingUp,
  Upload,
  User,
  X,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '../api';
import type { ApplicationStatus, EvaluatedInternship, WorkspaceData } from '../types';
import { AVATAR_OPTIONS, AvatarBadge } from './AvatarBadge';
import { CareerTwinView } from './CareerTwinView';
import { ChatbotWidget } from './ChatbotWidget';
import { SettingsView } from './SettingsView';
import { useToast } from './Toast';

type StudentSection =
  | 'overview'
  | 'profile'
  | 'learn'
  | 'internships'
  | 'roadmap'
  | 'certificates'
  | 'github'
  | 'applications'
  | 'progress'
  | 'career-twin'
  | 'assistant'
  | 'settings';

const NAV_ITEMS: Array<{ id: StudentSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'My Student Profile', icon: User },
  { id: 'learn', label: 'Learn / Improve Skills', icon: BookOpen },
  { id: 'internships', label: 'Get Internship', icon: Compass },
  { id: 'roadmap', label: 'My Learning Roadmap', icon: Map },
  { id: 'certificates', label: 'My Certificates', icon: Award },
  { id: 'github', label: 'My Projects and GitHub', icon: GitBranch },
  { id: 'applications', label: 'My Applications', icon: ClipboardList },
  { id: 'progress', label: 'My Progress', icon: TrendingUp },
  { id: 'career-twin', label: 'Career Twin', icon: GraduationCap },
  { id: 'assistant', label: 'SkillTwin AI Assistant', icon: Bot },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const EDUCATION_OPTIONS = [
  'B.Tech.',
  'B.E.',
  'B.Arch.',
  'B.Sc.',
  'B.A.',
  'B.Com.',
  'BCA',
  'MCA',
  'M.Tech.',
  'Diploma',
  'Other qualifications',
];

const APP_STATUSES: ApplicationStatus[] = [
  'Saved',
  'Ready to Apply',
  'Applied',
  'In Review',
  'Interview',
  'Selected',
  'Rejected',
  'Withdrawn',
];

interface StudentWorkspaceProps {
  workspace: WorkspaceData;
  onWorkspaceUpdate: (ws: WorkspaceData) => void;
  onLogout: () => void;
  onAccountDeleted: () => void;
}

export function StudentWorkspace({
  workspace,
  onWorkspaceUpdate,
  onLogout,
  onAccountDeleted,
}: StudentWorkspaceProps) {
  const { notify } = useToast();
  const [section, setSection] = useState<StudentSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  // Profile edit state
  const sp = workspace.studentProfile;
  const [editFullName, setEditFullName] = useState(workspace.user.fullName);
  const [editEduType, setEditEduType] = useState(sp?.educationType || 'B.Tech.');
  const [editCustomEdu, setEditCustomEdu] = useState('');
  const [editInstitution, setEditInstitution] = useState(sp?.institution || '');
  const [editDegree, setEditDegree] = useState(sp?.degree || '');
  const [editSpec, setEditSpec] = useState(sp?.specialization || '');
  const [editSem, setEditSem] = useState(sp?.currentYearOrSemester || '');
  const [editGradYear, setEditGradYear] = useState(sp?.graduationYear || '');
  const [editLoc, setEditLoc] = useState(sp?.location || '');
  const [editGoal, setEditGoal] = useState(sp?.careerGoal || '');
  const [editInterests, setEditInterests] = useState((sp?.interests || []).join(', '));
  const [savingProfile, setSavingProfile] = useState(false);

  // Add skill / extra education / project
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillProf, setNewSkillProf] = useState('70');
  const [extraEduInst, setExtraEduInst] = useState('');
  const [extraEduType, setExtraEduType] = useState('Diploma');
  const [extraEduCourse, setExtraEduCourse] = useState('');
  const [projTitle, setProjTitle] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projTech, setProjTech] = useState('');

  // Certificates & GitHub
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certTitleHint, setCertTitleHint] = useState('');
  const [certIssuerHint, setCertIssuerHint] = useState('');
  const [certConsent, setCertConsent] = useState(workspace.user.aiConsentAccepted);
  const [analyzingCert, setAnalyzingCert] = useState(false);
  const [repoUrlInput, setRepoUrlInput] = useState('');
  const [analyzingRepo, setAnalyzingRepo] = useState(false);

  // Learning & AI Monitor
  const [roadmapGoalInput, setRoadmapGoalInput] = useState(sp?.careerGoal || 'Full-Stack Software Engineering Intern');
  const [generatingRoadmap, setGeneratingRoadmap] = useState(false);
  const [hasPriorCertsChoice, setHasPriorCertsChoice] = useState<'yes' | 'no' | null>(null);
  const [taskNotesDraft, setTaskNotesDraft] = useState<Record<string, { notes: string; evidence: string }>>({});
  const [monitorAdvice, setMonitorAdvice] = useState<{
    encouragement: string;
    nextSuggestedActivity: string;
    skillsNeedingPractice: string[];
    roadmapAdjustmentTip: string;
    conceptExplanationTip: string;
  } | null>(null);
  const [loadingMonitor, setLoadingMonitor] = useState(false);

  // Internships & 4 independent filters
  const [internships, setInternships] = useState<EvaluatedInternship[]>([]);
  const [loadingInternships, setLoadingInternships] = useState(false);
  const [feeFilter, setFeeFilter] = useState<'all' | 'no' | 'yes'>('all');
  const [stipendFilter, setStipendFilter] = useState<'all' | 'no' | 'yes'>('all');
  const [workModeFilter, setWorkModeFilter] = useState<'all' | 'Remote' | 'Hybrid' | 'On-site'>('all');
  const [internSearch, setInternSearch] = useState('');
  const [applyingIntern, setApplyingIntern] = useState<EvaluatedInternship | null>(null);
  const [selectedResumeLabel, setSelectedResumeLabel] = useState('Student Profile & Verified Skills');

  // Profile completeness calculation
  const completeness = useMemo(() => {
    const checks = [
      { label: 'Full name & avatar', ok: Boolean(workspace.user.fullName) },
      { label: 'College / institution', ok: Boolean(sp?.institution) },
      { label: 'Degree & specialization', ok: Boolean(sp?.degree && sp?.specialization) },
      { label: 'Career goal', ok: Boolean(sp?.careerGoal) },
      { label: 'At least 3 skills', ok: workspace.skills.length >= 3 },
      { label: 'Project or GitHub repository', ok: workspace.projects.length > 0 || workspace.githubRepositories.length > 0 },
      { label: 'Certificate uploaded', ok: workspace.certificates.length > 0 },
    ];
    const done = checks.filter((c) => c.ok).length;
    return {
      percent: Math.round((done / checks.length) * 100),
      missing: checks.filter((c) => !c.ok).map((c) => c.label),
    };
  }, [workspace, sp]);

  const unreadNotifications = workspace.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    setEditFullName(workspace.user.fullName);
    setEditEduType(sp?.educationType || 'B.Tech.');
    setEditInstitution(sp?.institution || '');
    setEditDegree(sp?.degree || '');
    setEditSpec(sp?.specialization || '');
    setEditSem(sp?.currentYearOrSemester || '');
    setEditGradYear(sp?.graduationYear || '');
    setEditLoc(sp?.location || '');
    setEditGoal(sp?.careerGoal || '');
    setEditInterests((sp?.interests || []).join(', '));
    setCertConsent(workspace.user.aiConsentAccepted);
    if (sp?.careerGoal) setRoadmapGoalInput(sp.careerGoal);
  }, [workspace.user.uid, workspace.user.updatedAt, sp]);

  const fetchInternships = async () => {
    setLoadingInternships(true);
    try {
      const params = new URLSearchParams({
        fee: feeFilter,
        stipend: stipendFilter,
        workMode: workModeFilter,
        q: internSearch,
      });
      const res = await apiRequest<{ internships: EvaluatedInternship[] }>(`/api/internships?${params.toString()}`);
      setInternships(res.internships);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load internships.', 'error');
    } finally {
      setLoadingInternships(false);
    }
  };

  useEffect(() => {
    if (section === 'internships' || section === 'overview' || section === 'progress') {
      fetchInternships();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, feeFilter, stipendFilter, workModeFilter, workspace.skills.length]);

  const handleSaveStudentProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const finalEdu = editEduType === 'Other qualifications' && editCustomEdu.trim() ? editCustomEdu.trim() : editEduType;
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/student/profile', {
        method: 'POST',
        body: JSON.stringify({
          fullName: editFullName,
          educationType: finalEdu,
          institution: editInstitution,
          degree: editDegree,
          specialization: editSpec,
          currentYearOrSemester: editSem,
          graduationYear: editGradYear,
          location: editLoc,
          careerGoal: editGoal,
          interests: editInterests.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      onWorkspaceUpdate(res.workspace);
      notify('Student profile updated and Career Twin synced.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleLearningEnabled = async () => {
    try {
      const nextVal = !(sp?.learningEnabled ?? true);
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/student/profile', {
        method: 'POST',
        body: JSON.stringify({ learningEnabled: nextVal }),
      });
      onWorkspaceUpdate(res.workspace);
      notify(nextVal ? 'Active learning mode enabled.' : 'Learning mode paused (progress preserved).', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update learning mode.', 'error');
    }
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/skills', {
        method: 'POST',
        body: JSON.stringify({ name: newSkillName.trim(), proficiency: Number(newSkillProf) || 70 }),
      });
      onWorkspaceUpdate(res.workspace);
      setNewSkillName('');
      notify('Skill added to Career Twin.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to add skill.', 'error');
    }
  };

  const handleAddEducation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraEduInst.trim()) return;
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/student/profile', {
        method: 'POST',
        body: JSON.stringify({
          additionalEducation: {
            educationType: extraEduType,
            institution: extraEduInst,
            course: extraEduCourse,
          },
        }),
      });
      onWorkspaceUpdate(res.workspace);
      setExtraEduInst('');
      setExtraEduCourse('');
      notify('Additional education record saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add education.', 'error');
    }
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projTitle.trim()) return;
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/student/profile', {
        method: 'POST',
        body: JSON.stringify({
          newProject: {
            title: projTitle,
            description: projDesc,
            technologies: projTech.split(',').map((s) => s.trim()).filter(Boolean),
          },
        }),
      });
      onWorkspaceUpdate(res.workspace);
      setProjTitle('');
      setProjDesc('');
      setProjTech('');
      notify('Project added to profile & Career Twin.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to add project.', 'error');
    }
  };

  const handleAnalyzeCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certFile) {
      notify('Select a certificate file (PDF, DOCX, PNG, JPG, or TXT).', 'error');
      return;
    }
    if (!certConsent) {
      notify('Please confirm AI document processing consent first.', 'error');
      return;
    }
    setAnalyzingCert(true);
    try {
      const fd = new FormData();
      fd.append('file', certFile);
      fd.append('title', certTitleHint);
      fd.append('issuer', certIssuerHint);
      fd.append('consentConfirmed', 'true');
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/certificates/analyze', {
        method: 'POST',
        body: fd,
      });
      onWorkspaceUpdate(res.workspace);
      setCertFile(null);
      setCertTitleHint('');
      setCertIssuerHint('');
      notify('Certificate analyzed and Career Twin updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Certificate analysis failed.', 'error');
    } finally {
      setAnalyzingCert(false);
    }
  };

  const handleAnalyzeGitHub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoUrlInput.trim()) return;
    setAnalyzingRepo(true);
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/github/analyze', {
        method: 'POST',
        body: JSON.stringify({ repoUrl: repoUrlInput.trim() }),
      });
      onWorkspaceUpdate(res.workspace);
      setRepoUrlInput('');
      notify('GitHub repository analyzed with real GitHub metadata.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'GitHub analysis failed.', 'error');
    } finally {
      setAnalyzingRepo(false);
    }
  };

  const handleGenerateRoadmap = async (goalOverride?: string) => {
    setGeneratingRoadmap(true);
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/roadmap/generate', {
        method: 'POST',
        body: JSON.stringify({ targetGoal: goalOverride || roadmapGoalInput }),
      });
      onWorkspaceUpdate(res.workspace);
      notify('Personalized AI learning roadmap generated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to generate roadmap.', 'error');
    } finally {
      setGeneratingRoadmap(false);
    }
  };

  const handleTaskUpdate = async (taskId: string, status: 'not_started' | 'in_progress' | 'completed') => {
    const draft = taskNotesDraft[taskId];
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>(`/api/learning/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          notes: draft?.notes,
          evidenceSummary: draft?.evidence,
        }),
      });
      onWorkspaceUpdate(res.workspace);
      notify(status === 'completed' ? 'Task completed and Career Twin updated!' : 'Task progress saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update task.', 'error');
    }
  };

  const handleRunLearningMonitor = async () => {
    setLoadingMonitor(true);
    try {
      const res = await apiRequest<{ advice: NonNullable<typeof monitorAdvice> }>('/api/learning/monitor', {
        method: 'POST',
      });
      setMonitorAdvice(res.advice);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to run AI Learning Monitor.', 'error');
    } finally {
      setLoadingMonitor(false);
    }
  };

  const handleSaveApplication = async (intern: EvaluatedInternship, status: ApplicationStatus) => {
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/applications', {
        method: 'POST',
        body: JSON.stringify({
          internshipId: intern.id,
          title: intern.title,
          company: intern.company,
          status,
          matchPercentage: intern.skillMatchPercentage,
          resumeVersion: selectedResumeLabel,
          applicationLink: intern.applicationLink,
        }),
      });
      onWorkspaceUpdate(res.workspace);
      setApplyingIntern(null);
      notify(`Application tracked as "${status}".`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save application.', 'error');
    }
  };

  const handleMarkNotificationsRead = async () => {
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/notifications/read-all', { method: 'POST' });
      onWorkspaceUpdate(res.workspace);
    } catch {
      // ignore
    }
  };

  const currentSectionTitle = NAV_ITEMS.find((n) => n.id === section)?.label || 'Overview';
  const eligibleCount = internships.filter((i) => i.eligibilityStatus === 'Eligible now').length;
  const activeRoadmap = workspace.learningRoadmaps[0];
  const progressPct =
    workspace.learningProgress.totalTasksCount > 0
      ? Math.round((workspace.learningProgress.completedTasksCount / workspace.learningProgress.totalTasksCount) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-slate-900 flex">
      {/* Sidebar (Student Fresh Cobalt & Teal Identity) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-20">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100">
          <span className="font-display text-lg font-bold text-slate-900">SkillTwin</span>
          <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">Student</span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-lg transition-colors cursor-pointer text-left ${
                  active
                    ? 'bg-blue-600 text-white font-medium'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-2">
          <div className="flex items-center gap-2.5">
            <AvatarBadge
              fullName={workspace.user.fullName}
              avatarId={workspace.user.avatarId}
              avatarDataUrl={workspace.user.avatarDataUrl}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 truncate">{workspace.user.fullName}</p>
              <p className="text-[11px] text-slate-500 truncate">
                {sp?.educationType || 'Student'} {workspace.user.isDemo ? '· Demo' : ''}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col z-10 border-r border-slate-200">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100">
              <span className="font-display font-bold text-slate-900">SkillTwin · Student</span>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1.5 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-lg text-left ${
                      section === item.id ? 'bg-blue-600 text-white font-medium' : 'text-slate-700 hover:bg-slate-100'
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

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-10 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-sm text-slate-500 truncate">
              <span>Student Workspace</span>
              <span className="mx-2">/</span>
              <span className="font-semibold text-slate-900">{currentSectionTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative">
            <button
              onClick={() => setSection('internships')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 cursor-pointer whitespace-nowrap"
            >
              Explore Internships
            </button>

            <button
              onClick={() => {
                setNotifOpen(!notifOpen);
                if (!notifOpen && unreadNotifications > 0) handleMarkNotificationsRead();
              }}
              className="relative p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 px-1.5 min-w-[18px] h-[18px] bg-blue-600 text-white text-[10px] font-mono rounded-full flex items-center justify-center">
                  {unreadNotifications}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 bg-white border border-slate-200 rounded-xl shadow-xl p-3 z-30 space-y-2 max-h-80 overflow-y-auto">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-semibold text-slate-900">Notifications</span>
                  <button onClick={() => setNotifOpen(false)} className="text-xs text-slate-400 hover:text-slate-600">
                    Close
                  </button>
                </div>
                {workspace.notifications.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">No notifications yet.</p>
                ) : (
                  workspace.notifications.slice(0, 8).map((n) => (
                    <div key={n.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs space-y-1">
                      <p className="font-semibold text-slate-900">{n.title}</p>
                      <p className="text-slate-600">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1200px] w-full mx-auto space-y-6">
          {/* 1. OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              {workspace.user.isDemo && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-xs text-blue-900 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>Hackathon Student Demo Mode:</strong> Preloaded with realistic sample data. Feel free to edit,
                    upload certificates, or reset anytime in Settings.
                  </span>
                </div>
              )}

              <div className="bg-gradient-to-r from-blue-600 to-teal-600 rounded-xl p-6 text-white flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <AvatarBadge
                    fullName={workspace.user.fullName}
                    avatarId={workspace.user.avatarId}
                    avatarDataUrl={workspace.user.avatarDataUrl}
                    size="lg"
                  />
                  <div>
                    <p className="text-xs text-blue-100 font-medium">
                      {sp?.educationType || 'Student'} · {sp?.institution || 'Add your institution'}
                    </p>
                    <h1 className="text-2xl font-bold font-display mt-0.5">{workspace.user.fullName}</h1>
                    <p className="text-sm text-blue-100 mt-1">
                      Goal: {sp?.careerGoal || 'Define your target internship role'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleToggleLearningEnabled}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer border ${
                      sp?.learningEnabled ?? true
                        ? 'bg-white text-blue-700 border-white'
                        : 'bg-blue-800/40 text-blue-100 border-blue-300/40'
                    }`}
                  >
                    Learning Status: {sp?.learningEnabled ?? true ? 'Active' : 'Paused'}
                  </button>
                  <button
                    onClick={() => setSection('learn')}
                    className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
                  >
                    Continue Learning
                  </button>
                </div>
              </div>

              {/* Metrics Strip */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Career Twin Readiness</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-blue-600 mt-1">
                    {workspace.careerTwin?.readinessScore ?? 25}%
                  </p>
                  <p className="text-xs text-slate-500 mt-1">{workspace.skills.length} skills tracked</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Learning Progress</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-teal-600 mt-1">{progressPct}%</p>
                  <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                    {workspace.learningProgress.completedTasksCount}/{workspace.learningProgress.totalTasksCount} tasks ·{' '}
                    {workspace.learningProgress.completedHours}h
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Eligible Internships Now</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{eligibleCount}</p>
                  <p className="text-xs text-slate-500 mt-1">{workspace.internshipApplications.length} tracked applications</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Profile Completeness</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{completeness.percent}%</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {completeness.missing.length === 0 ? 'All sections complete' : `${completeness.missing.length} item(s) missing`}
                  </p>
                </div>
              </div>

              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">Skill Evidence Overview</h2>
                    <button onClick={() => setSection('career-twin')} className="text-xs font-medium text-blue-600 hover:underline cursor-pointer">
                      Open Career Twin →
                    </button>
                  </div>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={workspace.skills.slice(0, 7).map((s) => ({ name: s.name, score: s.proficiency }))}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
                        <Tooltip />
                        <Bar dataKey="score" fill="#2563EB" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">Quick Actions</h2>
                  </div>
                  <div className="space-y-2.5">
                    <button
                      onClick={() => setSection('certificates')}
                      className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-blue-400 transition-colors cursor-pointer"
                    >
                      <p className="text-sm font-semibold text-slate-900">Upload &amp; Analyze Certificate</p>
                      <p className="text-xs text-slate-500 mt-0.5">Extract skills and review issuer consistency with Gemini</p>
                    </button>
                    <button
                      onClick={() => setSection('github')}
                      className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-blue-400 transition-colors cursor-pointer"
                    >
                      <p className="text-sm font-semibold text-slate-900">Verify GitHub Repository</p>
                      <p className="text-xs text-slate-500 mt-0.5">Inspect public codebases &amp; READMEs for skill proof</p>
                    </button>
                    <button
                      onClick={() => setSection('internships')}
                      className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-blue-400 transition-colors cursor-pointer"
                    >
                      <p className="text-sm font-semibold text-slate-900">Browse Internships with Fee/Stipend Filters</p>
                      <p className="text-xs text-slate-500 mt-0.5">See eligible roles and missing-skill roadmaps</p>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. MY STUDENT PROFILE */}
          {section === 'profile' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="text-xl font-bold text-slate-900 font-display">My Student Profile</h1>
                    <p className="text-xs text-slate-500 mt-0.5">Profile Completeness: {completeness.percent}%</p>
                  </div>
                  <div className="w-48 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600" style={{ width: `${completeness.percent}%` }} />
                  </div>
                </div>
                {completeness.missing.length > 0 && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Missing to reach 100%: {completeness.missing.join(' · ')}
                  </p>
                )}

                <form onSubmit={handleSaveStudentProfile} className="space-y-4 pt-2">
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
                      <label className="block text-xs font-medium text-slate-700 mb-1">Education Type</label>
                      <select
                        value={EDUCATION_OPTIONS.includes(editEduType) ? editEduType : 'Other qualifications'}
                        onChange={(e) => setEditEduType(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {EDUCATION_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {(!EDUCATION_OPTIONS.includes(editEduType) || editEduType === 'Other qualifications') && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Custom Qualification Name</label>
                      <input
                        value={editCustomEdu || (EDUCATION_OPTIONS.includes(editEduType) ? '' : editEduType)}
                        onChange={(e) => setEditCustomEdu(e.target.value)}
                        placeholder="e.g. Integrated M.Sc., B.Des."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">College / Institution</label>
                      <input
                        value={editInstitution}
                        onChange={(e) => setEditInstitution(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Course / Degree</label>
                      <input
                        value={editDegree}
                        onChange={(e) => setEditDegree(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Specialization</label>
                      <input
                        value={editSpec}
                        onChange={(e) => setEditSpec(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Current Year / Semester</label>
                      <input
                        value={editSem}
                        onChange={(e) => setEditSem(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Graduation Year</label>
                      <input
                        value={editGradYear}
                        onChange={(e) => setEditGradYear(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                      <input
                        value={editLoc}
                        onChange={(e) => setEditLoc(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Career Goal</label>
                      <input
                        value={editGoal}
                        onChange={(e) => setEditGoal(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Interests (comma-separated)</label>
                    <input
                      value={editInterests}
                      onChange={(e) => setEditInterests(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 cursor-pointer"
                  >
                    {savingProfile ? 'Saving...' : 'Save Student Profile'}
                  </button>
                </form>
              </div>

              {/* Additional Education + Skills */}
              <div className="grid md:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-semibold text-slate-900">Additional Qualifications</h2>
                  <div className="space-y-2">
                    {workspace.education.map((ed) => (
                      <div key={ed.id} className="p-3 bg-slate-50 rounded-lg text-xs">
                        <p className="font-semibold text-slate-900">
                          {ed.educationType} · {ed.course || ed.specialization}
                        </p>
                        <p className="text-slate-600">{ed.institution}</p>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleAddEducation} className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={extraEduType}
                        onChange={(e) => setExtraEduType(e.target.value)}
                        placeholder="Type (e.g. Diploma)"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                      <input
                        value={extraEduCourse}
                        onChange={(e) => setExtraEduCourse(e.target.value)}
                        placeholder="Course / Program"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={extraEduInst}
                        onChange={(e) => setExtraEduInst(e.target.value)}
                        placeholder="Institution name"
                        className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                      <button type="submit" className="px-3 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg cursor-pointer">
                        Add
                      </button>
                    </div>
                  </form>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-semibold text-slate-900">Tracked Skills</h2>
                  <div className="space-y-2 max-h-52 overflow-y-auto">
                    {workspace.skills.map((sk) => (
                      <div key={sk.id} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg text-xs">
                        <div>
                          <span className="font-semibold text-slate-900">{sk.name}</span>
                          <span className="text-slate-500 ml-2">· {sk.source}</span>
                        </div>
                        <span className="font-mono tabular-nums text-blue-700">{sk.proficiency}%</span>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleAddSkill} className="flex gap-2 pt-2 border-t border-slate-100">
                    <input
                      value={newSkillName}
                      onChange={(e) => setNewSkillName(e.target.value)}
                      placeholder="Add skill (e.g. Docker)"
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={newSkillProf}
                      onChange={(e) => setNewSkillProf(e.target.value)}
                      className="w-16 px-2 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    />
                    <button type="submit" className="px-3 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg cursor-pointer">
                      Add Skill
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* 3. LEARN / IMPROVE SKILLS */}
          {section === 'learn' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">Learn &amp; Improve Skills</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Tell SkillTwin whether you already have certificates/evidence, generate a free-resource AI roadmap,
                  and consult your AI Learning Monitor.
                </p>
              </div>

              {/* Certificate Check Branch */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Do you already have certificates or evidence for skills you want recognized?
                </h2>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => setHasPriorCertsChoice('yes')}
                    className={`px-4 py-2 text-sm font-medium rounded-lg border cursor-pointer ${
                      hasPriorCertsChoice === 'yes' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Yes, I want to upload a certificate
                  </button>
                  <button
                    onClick={() => setHasPriorCertsChoice('no')}
                    className={`px-4 py-2 text-sm font-medium rounded-lg border cursor-pointer ${
                      hasPriorCertsChoice === 'no' ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    No, recommend free courses &amp; a roadmap
                  </button>
                </div>

                {hasPriorCertsChoice === 'yes' && (
                  <div className="pt-3 border-t border-slate-100">
                    <button
                      onClick={() => setSection('certificates')}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      Go to Certificate Upload &amp; AI Verification
                    </button>
                  </div>
                )}

                {(hasPriorCertsChoice === 'no' || hasPriorCertsChoice === null) && (
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <label className="block text-xs font-medium text-slate-700">
                      Career Goal for Personalized AI Learning Roadmap
                    </label>
                    <div className="flex flex-wrap gap-3">
                      <input
                        value={roadmapGoalInput}
                        onChange={(e) => setRoadmapGoalInput(e.target.value)}
                        placeholder="e.g. Cloud & Backend Engineering Intern"
                        className="flex-1 min-w-[240px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      <button
                        onClick={() => handleGenerateRoadmap()}
                        disabled={generatingRoadmap}
                        className="px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer disabled:opacity-50"
                      >
                        {generatingRoadmap ? 'Generating AI Roadmap...' : 'Generate AI Learning Roadmap'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* AI Learning Monitor */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">AI Learning Monitor</h2>
                    <p className="text-xs text-slate-600">
                      Reviews your actual recorded tasks and skill levels to suggest next steps—never claims to spy on
                      external websites.
                    </p>
                  </div>
                  <button
                    onClick={handleRunLearningMonitor}
                    disabled={loadingMonitor}
                    className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                  >
                    {loadingMonitor ? 'Reviewing Recorded Progress...' : 'Ask AI Learning Monitor'}
                  </button>
                </div>

                {monitorAdvice && (
                  <div className="grid md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-sm">
                    <div className="p-4 bg-blue-50/60 rounded-lg space-y-1">
                      <p className="text-xs font-semibold text-blue-800">Mentor Check-In</p>
                      <p className="text-slate-700 leading-relaxed">{monitorAdvice.encouragement}</p>
                    </div>
                    <div className="p-4 bg-teal-50/60 rounded-lg space-y-1">
                      <p className="text-xs font-semibold text-teal-800">Next Practical Activity</p>
                      <p className="text-slate-700 leading-relaxed">{monitorAdvice.nextSuggestedActivity}</p>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-lg space-y-1">
                      <p className="text-xs font-semibold text-slate-800">Concept Clarity &amp; Practice</p>
                      <p className="text-slate-700 leading-relaxed">{monitorAdvice.conceptExplanationTip}</p>
                      {monitorAdvice.skillsNeedingPractice?.length > 0 && (
                        <p className="text-xs text-slate-500 pt-1">
                          Needs practice: {monitorAdvice.skillsNeedingPractice.join(' · ')}
                        </p>
                      )}
                    </div>
                    <div className="p-4 bg-slate-50 rounded-lg space-y-1">
                      <p className="text-xs font-semibold text-slate-800">Suggested Roadmap Adjustment</p>
                      <p className="text-slate-700 leading-relaxed">{monitorAdvice.roadmapAdjustmentTip}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. GET INTERNSHIP */}
          {section === 'internships' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">Get Internship</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Transparent internship matching. Application fees (money charged to student) and stipends (money paid
                  to student) are filtered independently.
                </p>
              </div>

              {/* All 4 Fee x Stipend Filter Combinations */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700 mr-1">4 Fee × Stipend Combinations:</span>
                  <button
                    onClick={() => {
                      setFeeFilter('all');
                      setStipendFilter('all');
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                      feeFilter === 'all' && stipendFilter === 'all' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Show All
                  </button>
                  <button
                    onClick={() => {
                      setFeeFilter('no');
                      setStipendFilter('yes');
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                      feeFilter === 'no' && stipendFilter === 'yes' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    No Application Fee · Stipend Provided
                  </button>
                  <button
                    onClick={() => {
                      setFeeFilter('no');
                      setStipendFilter('no');
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                      feeFilter === 'no' && stipendFilter === 'no' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    No Application Fee · No Stipend
                  </button>
                  <button
                    onClick={() => {
                      setFeeFilter('yes');
                      setStipendFilter('yes');
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                      feeFilter === 'yes' && stipendFilter === 'yes' ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Application Fee Required · Stipend Provided
                  </button>
                  <button
                    onClick={() => {
                      setFeeFilter('yes');
                      setStipendFilter('no');
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                      feeFilter === 'yes' && stipendFilter === 'no' ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Application Fee Required · No Stipend
                  </button>
                </div>

                <div className="grid sm:grid-cols-3 gap-3">
                  <input
                    value={internSearch}
                    onChange={(e) => setInternSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && fetchInternships()}
                    placeholder="Search title, company, or skill..."
                    className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <div className="flex gap-2">
                    <select
                      value={workModeFilter}
                      onChange={(e) => setWorkModeFilter(e.target.value as typeof workModeFilter)}
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="all">All Work Modes</option>
                      <option value="Remote">Remote</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="On-site">On-site</option>
                    </select>
                    <button
                      onClick={fetchInternships}
                      className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg cursor-pointer"
                    >
                      Filter
                    </button>
                  </div>
                </div>
              </div>

              {loadingInternships ? (
                <div className="text-sm text-slate-500 py-8 text-center">Evaluating internship eligibility...</div>
              ) : internships.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                  No internships match the selected filters. Try broadening your criteria.
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-5">
                  {internships.map((intern) => (
                    <div key={intern.id} className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs text-slate-500">
                              {intern.company} · {intern.location} · {intern.workMode}
                            </p>
                            <h3 className="text-base font-bold text-slate-900 mt-0.5">{intern.title}</h3>
                          </div>
                          <span className="text-sm font-mono font-bold tabular-nums text-blue-600 shrink-0">
                            {intern.skillMatchPercentage}% match
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">{intern.description}</p>

                        {/* Clear Fee vs Stipend Labels */}
                        <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-lg border border-slate-100">
                          <div>
                            <p className="text-slate-500">Application Fee (Paid by Student)</p>
                            <p className={`font-semibold mt-0.5 ${intern.hasApplicationFee ? 'text-amber-700' : 'text-emerald-700'}`}>
                              {intern.hasApplicationFee ? `Application Fee Required (${intern.applicationFeeAmount})` : 'No Application Fee'}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Stipend (Paid to Student)</p>
                            <p className={`font-semibold mt-0.5 ${intern.hasStipend ? 'text-emerald-700' : 'text-slate-700'}`}>
                              {intern.hasStipend ? `Stipend Provided (${intern.stipendAmount})` : 'No Stipend'}
                            </p>
                          </div>
                        </div>

                        {intern.hasApplicationFee && (
                          <div className="flex items-start gap-2 p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <span>
                              Fee Warning: This listing charges an application/assessment fee. Verify company legitimacy
                              and refund terms before paying.
                            </span>
                          </div>
                        )}

                        <div className="text-xs space-y-1 text-slate-600">
                          <p>
                            <strong>Duration:</strong> {intern.duration} · <strong>Deadline:</strong> {intern.deadline}
                          </p>
                          <p>
                            <strong>Eligibility:</strong> {intern.eligibility}
                          </p>
                          <p>
                            <strong>Required Skills:</strong> {intern.requiredSkills.join(', ')}
                          </p>
                          <p>
                            <strong>Your Status:</strong>{' '}
                            <span
                              className={`font-semibold ${
                                intern.eligibilityStatus === 'Eligible now'
                                  ? 'text-emerald-700'
                                  : intern.eligibilityStatus === 'Potentially eligible after learning'
                                  ? 'text-blue-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {intern.eligibilityStatus}
                            </span>
                            {intern.missingSkills.length > 0 && (
                              <span className="text-slate-500"> · Missing: {intern.missingSkills.join(', ')}</span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        {intern.missingSkills.length > 0 ? (
                          <button
                            onClick={() => {
                              setRoadmapGoalInput(`${intern.title} (${intern.missingSkills.join(', ')})`);
                              handleGenerateRoadmap(`${intern.title}: learn ${intern.missingSkills.join(', ')}`);
                              setSection('roadmap');
                            }}
                            className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                          >
                            Learn Missing Skills →
                          </button>
                        ) : (
                          <span className="text-xs text-emerald-700 font-medium">All required skills matched</span>
                        )}
                        <button
                          onClick={() => setApplyingIntern(intern)}
                          className="px-3.5 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                        >
                          Prepare / Apply
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Application Flow Modal */}
              {applyingIntern && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
                  <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs text-slate-500">{applyingIntern.company}</p>
                        <h3 className="text-lg font-bold text-slate-900">{applyingIntern.title}</h3>
                      </div>
                      <button onClick={() => setApplyingIntern(null)} className="text-slate-400 hover:text-slate-600">
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="text-xs space-y-2 bg-slate-50 p-3.5 rounded-lg border border-slate-100">
                      <p>
                        <strong>Eligibility:</strong> {applyingIntern.eligibilityStatus} ({applyingIntern.skillMatchPercentage}% skill match)
                      </p>
                      <p>
                        <strong>Missing Skills:</strong> {applyingIntern.missingSkills.join(', ') || 'None'}
                      </p>
                      <p>
                        <strong>Required Documents:</strong> Student Profile, Certificates ({workspace.certificates.length}), GitHub Proof ({workspace.githubRepositories.length})
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Select Resume / Profile Packet</label>
                      <select
                        value={selectedResumeLabel}
                        onChange={(e) => setSelectedResumeLabel(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="Student Profile & Verified Skills">Student Profile &amp; Verified Skills</option>
                        <option value="Student_Tech_Resume_v1.pdf">Student Resume + GitHub Portfolio</option>
                      </select>
                    </div>

                    <p className="text-[11px] text-slate-500">
                      Note: External applications open the original provider portal. Track your status honestly below.
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                      <a
                        href={applyingIntern.applicationLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
                      >
                        Open Original Application Link
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleSaveApplication(applyingIntern, 'Saved')}
                          className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          Save for Later
                        </button>
                        <button
                          onClick={() => handleSaveApplication(applyingIntern, 'Applied')}
                          className="px-3 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                        >
                          Mark as Applied
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 5. MY LEARNING ROADMAP */}
          {section === 'roadmap' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 font-display">My Learning Roadmap</h1>
                  <p className="text-sm text-slate-600 mt-1">
                    {activeRoadmap ? `Target Goal: ${activeRoadmap.targetGoal}` : 'Generate a personalized AI roadmap to begin.'}
                  </p>
                </div>
                <button
                  onClick={() => handleGenerateRoadmap()}
                  disabled={generatingRoadmap}
                  className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                >
                  {generatingRoadmap ? 'Generating...' : 'Regenerate Roadmap'}
                </button>
              </div>

              {activeRoadmap && (
                <div className="grid md:grid-cols-3 gap-4">
                  {(['Beginner', 'Intermediate', 'Advanced'] as const).map((stageName) => {
                    const stageItems = activeRoadmap.stages.filter((s) => s.stage === stageName);
                    return (
                      <div key={stageName} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                        <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                          {stageName} Stage ({stageItems.length})
                        </h2>
                        {stageItems.length === 0 ? (
                          <p className="text-xs text-slate-500">No steps in this stage.</p>
                        ) : (
                          stageItems.map((st, idx) => (
                            <div key={idx} className="p-3 bg-slate-50 rounded-lg space-y-1.5 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-slate-900">{st.skillToLearn}</span>
                                <span className="font-mono text-slate-500">{st.priority}</span>
                              </div>
                              <p className="text-slate-600">{st.whyRequired}</p>
                              <p className="text-slate-500 font-mono tabular-nums">
                                Current {st.currentProficiency}% → Target {st.targetProficiency}% · {st.estimatedDuration}
                              </p>
                              <a
                                href={st.recommendedResourceUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-blue-600 font-medium hover:underline"
                              >
                                {st.recommendedResourceTitle} ({st.recommendedResourcePlatform})
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          ))
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Interactive Task Tracker */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">Actionable Learning Tasks</h2>
                  {workspace.learningProgress.lastActiveTopic && (
                    <span className="text-xs text-slate-500">
                      Resume where you stopped: <strong>{workspace.learningProgress.lastActiveTopic}</strong>
                    </span>
                  )}
                </div>

                {workspace.learningTasks.length === 0 ? (
                  <p className="text-sm text-slate-500">No tasks yet. Generate a roadmap above to create tasks.</p>
                ) : (
                  <div className="space-y-4">
                    {workspace.learningTasks.map((t) => {
                      const draft = taskNotesDraft[t.id] || { notes: t.notes, evidence: t.evidenceSummary };
                      return (
                        <div key={t.id} className="border border-slate-200 rounded-lg p-4 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-xs text-slate-500">
                                {t.stage} · {t.skillName} · {t.estimatedDuration}
                              </p>
                              <h3 className="text-sm font-semibold text-slate-900 mt-0.5">{t.title}</h3>
                            </div>
                            <span
                              className={`text-xs font-semibold ${
                                t.status === 'completed'
                                  ? 'text-emerald-700'
                                  : t.status === 'in_progress'
                                  ? 'text-blue-700'
                                  : 'text-slate-500'
                              }`}
                            >
                              {t.status === 'completed' ? 'Completed' : t.status === 'in_progress' ? 'In Progress' : 'Not Started'}
                            </span>
                          </div>

                          <div className="grid sm:grid-cols-2 gap-2">
                            <input
                              value={draft.notes}
                              onChange={(e) =>
                                setTaskNotesDraft((prev) => ({ ...prev, [t.id]: { ...draft, notes: e.target.value } }))
                              }
                              placeholder="Add study notes..."
                              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                            <input
                              value={draft.evidence}
                              onChange={(e) =>
                                setTaskNotesDraft((prev) => ({ ...prev, [t.id]: { ...draft, evidence: e.target.value } }))
                              }
                              placeholder="Submit evidence summary or repo/project note..."
                              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <a
                              href={t.resourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                            >
                              Open Free Resource: {t.resourceTitle}
                              <ExternalLink className="w-3 h-3" />
                            </a>
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleTaskUpdate(t.id, 'in_progress')}
                                className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                              >
                                Save / In Progress
                              </button>
                              <button
                                onClick={() => handleTaskUpdate(t.id, 'completed')}
                                className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer"
                              >
                                Mark Complete
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 6. MY CERTIFICATES */}
          {section === 'certificates' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">My Certificates</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Upload course, internship, or skill certificates. SkillTwin uses Gemini to read issuer, date, and
                  supported skills while maintaining honest verification labels.
                </p>
              </div>

              <form onSubmit={handleAnalyzeCertificate} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <input
                    value={certTitleHint}
                    onChange={(e) => setCertTitleHint(e.target.value)}
                    placeholder="Optional certificate title hint"
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    value={certIssuerHint}
                    onChange={(e) => setCertIssuerHint(e.target.value)}
                    placeholder="Optional issuing organization hint"
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
                    onChange={(e) => setCertFile(e.target.files?.[0] || null)}
                    className="text-sm text-slate-600"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={certConsent}
                    onChange={(e) => setCertConsent(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>I consent to sending this certificate to the server-side Gemini AI service for analysis.</span>
                </label>
                <button
                  type="submit"
                  disabled={analyzingCert}
                  className="px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer disabled:opacity-50"
                >
                  {analyzingCert ? 'Analyzing Certificate with Gemini...' : 'Upload & Analyze Certificate'}
                </button>
              </form>

              <div className="grid md:grid-cols-2 gap-4">
                {workspace.certificates.map((c) => (
                  <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{c.title}</h3>
                        <p className="text-xs text-slate-500">
                          {c.issuer} · Issued: {c.issueDate}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-amber-700 text-right">{c.verificationStatus}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{c.analysisNotes}</p>
                    <p className="text-xs text-slate-700">
                      <strong>Supported Skills:</strong> {c.supportedSkills.join(', ') || 'None detected'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. MY PROJECTS AND GITHUB */}
          {section === 'github' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">My Projects &amp; GitHub Verification</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Submit any public GitHub repository URL. SkillTwin inspects real repository languages, file tree, and
                  README via GitHub API and Gemini.
                </p>
              </div>

              <form onSubmit={handleAnalyzeGitHub} className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap gap-3">
                <input
                  value={repoUrlInput}
                  onChange={(e) => setRepoUrlInput(e.target.value)}
                  placeholder="https://github.com/owner/repository"
                  className="flex-1 min-w-[260px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  required
                />
                <button
                  type="submit"
                  disabled={analyzingRepo}
                  className="px-4 py-2 text-sm font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                >
                  {analyzingRepo ? 'Inspecting GitHub Repo...' : 'Analyze GitHub Repository'}
                </button>
              </form>

              <div className="grid md:grid-cols-2 gap-4">
                {workspace.githubRepositories.map((gh) => (
                  <div key={gh.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <a href={gh.repoUrl} target="_blank" rel="noreferrer" className="text-sm font-bold text-blue-700 hover:underline">
                          {gh.owner}/{gh.repoName}
                        </a>
                        <p className="text-xs text-slate-500">
                          Stars: {gh.stars} · README: {gh.hasReadme ? 'Present' : 'Missing'}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-emerald-700">{gh.verificationStatus}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{gh.analysisSummary}</p>
                    <p className="text-xs text-slate-700">
                      <strong>Detected Skills:</strong> {gh.detectedSkills.join(', ')}
                    </p>
                  </div>
                ))}
              </div>

              {/* Manual Project Entry */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-900">Manual Projects</h2>
                <div className="grid md:grid-cols-2 gap-3">
                  {workspace.projects.map((p) => (
                    <div key={p.id} className="p-3.5 bg-slate-50 border border-slate-100 rounded-lg text-xs space-y-1">
                      <p className="font-semibold text-slate-900">{p.title}</p>
                      <p className="text-slate-600">{p.description}</p>
                      <p className="text-slate-500">{p.technologies.join(' · ')}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAddProject} className="grid sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                  <input
                    value={projTitle}
                    onChange={(e) => setProjTitle(e.target.value)}
                    placeholder="Project title"
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                  <input
                    value={projTech}
                    onChange={(e) => setProjTech(e.target.value)}
                    placeholder="Technologies (React, Python)"
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                  <div className="flex gap-2">
                    <input
                      value={projDesc}
                      onChange={(e) => setProjDesc(e.target.value)}
                      placeholder="Short summary"
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <button type="submit" className="px-3 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg cursor-pointer">
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* 8. MY APPLICATIONS */}
          {section === 'applications' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">My Internship Applications</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Track saved, ready-to-apply, applied, interview, and selected applications across sessions.
                </p>
              </div>

              {workspace.internshipApplications.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                  No applications tracked yet. Browse Get Internship to save or apply to roles.
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="py-3 px-4">Role &amp; Company</th>
                        <th className="py-3 px-4">Skill Match</th>
                        <th className="py-3 px-4">Resume Used</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Link</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {workspace.internshipApplications.map((app) => (
                        <tr key={app.id}>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900">{app.title}</p>
                            <p className="text-xs text-slate-500">{app.company}</p>
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-xs">{app.matchPercentage}%</td>
                          <td className="py-3 px-4 text-xs text-slate-600">{app.resumeVersion}</td>
                          <td className="py-3 px-4">
                            <select
                              value={app.status}
                              onChange={(e) =>
                                handleSaveApplication(
                                  {
                                    id: app.internshipId,
                                    title: app.title,
                                    company: app.company,
                                    skillMatchPercentage: app.matchPercentage,
                                    applicationLink: app.applicationLink,
                                  } as EvaluatedInternship,
                                  e.target.value as ApplicationStatus
                                )
                              }
                              className="px-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white"
                            >
                              {APP_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {app.applicationLink && (
                              <a href={app.applicationLink} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                                Portal →
                              </a>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* 9. MY PROGRESS */}
          {section === 'progress' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 font-display">My Learning Progress</h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Persistent cross-session summary of completed learning, certificates, and unlocked internships.
                  </p>
                </div>
                <button
                  onClick={handleToggleLearningEnabled}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    sp?.learningEnabled ?? true
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-slate-100 text-slate-700 border-slate-300'
                  }`}
                >
                  Learning Journey: {sp?.learningEnabled ?? true ? 'Enabled' : 'Disabled / Paused'}
                </button>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Total Learning Completed</p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-blue-600 mt-1">{progressPct}%</p>
                  <p className="text-xs text-slate-500 mt-1 font-mono">
                    {workspace.learningProgress.completedHours} hours logged
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Completed Tasks</p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {workspace.learningProgress.completedTasksCount}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {workspace.learningTasks.filter((t) => t.status !== 'completed').length} pending activity/activities
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Earned Certificates</p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-teal-600 mt-1">
                    {workspace.certificates.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">{eligibleCount} internships eligible now</p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-semibold text-slate-900">Completed Tasks</h2>
                  {workspace.learningTasks.filter((t) => t.status === 'completed').length === 0 ? (
                    <p className="text-xs text-slate-500">No completed tasks yet.</p>
                  ) : (
                    workspace.learningTasks
                      .filter((t) => t.status === 'completed')
                      .map((t) => (
                        <div key={t.id} className="flex items-start gap-2.5 text-xs p-2.5 bg-emerald-50/50 rounded-lg">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-semibold text-slate-900">{t.skillName}</p>
                            <p className="text-slate-600">{t.title}</p>
                          </div>
                        </div>
                      ))
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-semibold text-slate-900">Pending Learning Activities</h2>
                  {workspace.learningTasks.filter((t) => t.status !== 'completed').length === 0 ? (
                    <p className="text-xs text-slate-500">All current roadmap tasks are completed!</p>
                  ) : (
                    workspace.learningTasks
                      .filter((t) => t.status !== 'completed')
                      .map((t) => (
                        <div key={t.id} className="flex items-center justify-between text-xs p-2.5 bg-slate-50 rounded-lg">
                          <div>
                            <p className="font-semibold text-slate-900">{t.skillName}</p>
                            <p className="text-slate-600">{t.stage} · {t.estimatedDuration}</p>
                          </div>
                          <button onClick={() => setSection('roadmap')} className="text-blue-600 font-semibold hover:underline cursor-pointer">
                            Resume →
                          </button>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 10. CAREER TWIN */}
          {section === 'career-twin' && <CareerTwinView workspace={workspace} variant="student" />}

          {/* 11. SKILLTWIN AI ASSISTANT */}
          {section === 'assistant' && (
            <ChatbotWidget
              inlineMode
              accountType="student"
              currentPage={currentSectionTitle}
              messages={workspace.conversation}
              onMessagesChange={(msgs) => onWorkspaceUpdate({ ...workspace, conversation: msgs })}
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

      {/* Floating Chatbot */}
      {section !== 'assistant' && (
        <ChatbotWidget
          accountType="student"
          currentPage={currentSectionTitle}
          messages={workspace.conversation}
          onMessagesChange={(msgs) => onWorkspaceUpdate({ ...workspace, conversation: msgs })}
        />
      )}
    </div>
  );
}
