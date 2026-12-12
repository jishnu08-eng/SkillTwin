import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Briefcase, KeyRound, ShieldCheck, UserCheck } from 'lucide-react';
import { apiRequest, setSessionToken } from '../api';
import { signInWithGooglePopup, syncWorkspaceToFirestore } from '../firebase';
import type { WorkspaceData } from '../types';
import { AVATAR_OPTIONS } from './AvatarBadge';
import { useToast } from './Toast';

interface AuthPortalProps {
  initialMode: 'login' | 'register';
  existingWorkspace: WorkspaceData | null;
  onAuthenticated: (workspace: WorkspaceData) => void;
  onBackToLanding: () => void;
}

const EDUCATION_TYPES = [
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

export function AuthPortal({
  initialMode,
  existingWorkspace,
  onAuthenticated,
  onBackToLanding,
}: AuthPortalProps) {
  const { notify } = useToast();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Login form state
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpChallengeId, setOtpChallengeId] = useState('');
  const [otpPreview, setOtpPreview] = useState('');
  const [otpNotice, setOtpNotice] = useState('');
  const [otpCode, setOtpCode] = useState('');

  // Forgot password state
  const [forgotId, setForgotId] = useState('');
  const [forgotChallengeId, setForgotChallengeId] = useState('');
  const [forgotOtpPreview, setForgotOtpPreview] = useState('');
  const [forgotOtpCode, setForgotOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // Student onboarding state
  const [eduType, setEduType] = useState('B.Tech.');
  const [customEduType, setCustomEduType] = useState('');
  const [institution, setInstitution] = useState('');
  const [degree, setDegree] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [semester, setSemester] = useState('');
  const [gradYear, setGradYear] = useState('2027');
  const [studentLoc, setStudentLoc] = useState('');
  const [careerGoal, setCareerGoal] = useState('');
  const [studentSkills, setStudentSkills] = useState('');
  const [studentInterests, setStudentInterests] = useState('');
  const [avatarId, setAvatarId] = useState('avatar-indigo');
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(undefined);

  // Professional onboarding state
  const [proName, setProName] = useState(existingWorkspace?.user.fullName || '');
  const [designation, setDesignation] = useState('');
  const [industry, setIndustry] = useState('');
  const [yearsExp, setYearsExp] = useState('3.5');
  const [proSkills, setProSkills] = useState('');
  const [proInterests, setProInterests] = useState('');
  const [desiredRole, setDesiredRole] = useState('');
  const [proLocation, setProLocation] = useState('');
  const [workMode, setWorkMode] = useState<'Remote' | 'Hybrid' | 'On-site' | 'Flexible'>('Hybrid');
  const [expectedSalary, setExpectedSalary] = useState('');

  const handleRequestOtp = async () => {
    setErrorMsg('');
    if (!email.trim() || !mobile.trim()) {
      setErrorMsg('Enter both your mobile number and email address to generate your verification OTP.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ challengeId: string; previewCode: string; notice: string }>('/api/auth/request-otp', {
        method: 'POST',
        body: JSON.stringify({ target: `${mobile.trim()} / ${email.trim()}`, purpose: 'register' }),
      });
      setOtpChallengeId(res.challengeId);
      setOtpPreview(res.previewCode);
      setOtpNotice(res.notice);
      notify('Verification OTP generated.', 'success');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!otpChallengeId) {
      setErrorMsg('Please request and enter your OTP verification code first.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ sessionToken: string; workspace: WorkspaceData }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          mobile,
          email,
          password,
          confirmPassword,
          challengeId: otpChallengeId,
          otpCode,
        }),
      });
      setSessionToken(res.sessionToken);
      notify('Account verified and created. Choose your workspace below.', 'success');
      onAuthenticated(res.workspace);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await apiRequest<{ sessionToken: string; workspace: WorkspaceData }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: loginId, password: loginPassword }),
      });
      setSessionToken(res.sessionToken);
      notify(`Welcome back, ${res.workspace.user.fullName}.`, 'success');
      onAuthenticated(res.workspace);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (accountType: 'student' | 'professional') => {
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await apiRequest<{ sessionToken: string; workspace: WorkspaceData }>('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ accountType }),
      });
      setSessionToken(res.sessionToken);
      notify(`Signed into ${accountType === 'student' ? 'Student Demo' : 'Professional Demo'} account.`, 'success');
      onAuthenticated(res.workspace);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      const idToken = await signInWithGooglePopup();
      const res = await apiRequest<{ sessionToken: string; workspace: WorkspaceData }>('/api/auth/google-sync', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
      setSessionToken(res.sessionToken);
      await syncWorkspaceToFirestore(res.workspace);
      notify('Signed in with Google.', 'success');
      onAuthenticated(res.workspace);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In cancelled or failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestForgotOtp = async () => {
    setErrorMsg('');
    if (!forgotId.trim()) {
      setErrorMsg('Enter your registered mobile number or email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ challengeId: string; previewCode: string; notice: string }>('/api/auth/request-otp', {
        method: 'POST',
        body: JSON.stringify({ target: forgotId.trim(), purpose: 'reset_password' }),
      });
      setForgotChallengeId(res.challengeId);
      setForgotOtpPreview(res.previewCode);
      setOtpNotice(res.notice);
      notify('Recovery code generated.', 'info');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Recovery request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          identifier: forgotId,
          challengeId: forgotChallengeId,
          otpCode: forgotOtpCode,
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      notify('Password updated. Please sign in with your new password.', 'success');
      setMode('login');
      setForgotChallengeId('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAccountType = async (accountType: 'student' | 'professional') => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/account/select-type', {
        method: 'POST',
        body: JSON.stringify({ accountType }),
      });
      await syncWorkspaceToFirestore(res.workspace);
      onAuthenticated(res.workspace);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to set account type.');
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 100 * 1024) {
      notify('Please pick an avatar photo smaller than 100 KB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleStudentOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!institution.trim() || !careerGoal.trim()) {
      setErrorMsg('Please enter your college/institution and career goal.');
      return;
    }
    setLoading(true);
    try {
      const finalEdu = eduType === 'Other qualifications' && customEduType.trim() ? customEduType.trim() : eduType;
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/student/profile', {
        method: 'POST',
        body: JSON.stringify({
          educationType: finalEdu,
          institution: institution.trim(),
          degree: degree.trim() || finalEdu,
          specialization: specialization.trim(),
          currentYearOrSemester: semester.trim(),
          graduationYear: gradYear.trim(),
          location: studentLoc.trim(),
          careerGoal: careerGoal.trim(),
          skillsInput: studentSkills.split(',').map((s) => s.trim()).filter(Boolean),
          interests: studentInterests.split(',').map((s) => s.trim()).filter(Boolean),
          learningEnabled: true,
          avatarId,
          avatarDataUrl,
        }),
      });
      await syncWorkspaceToFirestore(res.workspace);
      notify('Student profile saved! Welcome to SkillTwin.', 'success');
      onAuthenticated(res.workspace);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save student profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleProfessionalOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const parsedExp = parseFloat(yearsExp);
    if (!designation.trim() || !desiredRole.trim() || Number.isNaN(parsedExp) || parsedExp < 0) {
      setErrorMsg('Please enter your current designation, valid experience years (e.g. 3.5), and desired role.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/professional/profile', {
        method: 'POST',
        body: JSON.stringify({
          fullName: proName.trim() || existingWorkspace?.user.fullName,
          currentDesignation: designation.trim(),
          industry: industry.trim(),
          yearsExperience: parsedExp,
          skillsInput: proSkills.split(',').map((s) => s.trim()).filter(Boolean),
          careerInterests: proInterests.split(',').map((s) => s.trim()).filter(Boolean),
          desiredJobRole: desiredRole.trim(),
          preferredLocation: proLocation.trim(),
          workModePreference: workMode,
          expectedSalary: expectedSalary.trim(),
        }),
      });
      await syncWorkspaceToFirestore(res.workspace);
      notify('Professional profile initialized!', 'success');
      onAuthenticated(res.workspace);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save professional profile.');
    } finally {
      setLoading(false);
    }
  };

  // Account Type Selection Screen
  if (existingWorkspace && existingWorkspace.user.accountType === 'pending') {
    return (
      <div className="min-h-screen bg-[#FAFBFD] flex items-center justify-center p-6">
        <div className="max-w-3xl w-full space-y-8">
          <div className="text-center space-y-2">
            <p className="text-sm font-medium text-blue-700">Step 1 of 2 · Choose Your Experience</p>
            <h1 className="text-3xl font-bold text-slate-900 font-display">
              Welcome, {existingWorkspace.user.fullName}
            </h1>
            <p className="text-slate-600 text-sm max-w-xl mx-auto">
              SkillTwin keeps Student and Working Professional workspaces completely separate. Your selection is saved to
              your profile so every dashboard, recommendation, and Career Twin fits your path.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{errorMsg}</div>
          )}

          <div className="grid md:grid-cols-2 gap-6">
            <button
              disabled={loading}
              onClick={() => handleSelectAccountType('student')}
              className="text-left bg-white border border-slate-200 hover:border-blue-500 rounded-xl p-7 space-y-4 transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Student / Intern</h2>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Track college qualifications, upload certificates, verify GitHub repositories, follow AI learning
                  roadmaps, and discover fee-transparent internships.
                </p>
              </div>
              <span className="inline-block text-sm font-semibold text-blue-600">Select Student Workspace →</span>
            </button>

            <button
              disabled={loading}
              onClick={() => handleSelectAccountType('professional')}
              className="text-left bg-slate-900 text-white border border-slate-800 hover:border-amber-400 rounded-xl p-7 space-y-4 transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-slate-800 text-amber-400 flex items-center justify-center">
                <Briefcase className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">Working Professional</h2>
                <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                  Analyze resumes with dual completeness &amp; compatibility scores, track fractional experience, inspect
                  skill gaps, and match with live jobs.
                </p>
              </div>
              <span className="inline-block text-sm font-semibold text-amber-400">Select Professional Workspace →</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Student Onboarding Screen
  if (existingWorkspace && existingWorkspace.user.accountType === 'student' && !existingWorkspace.user.onboardingCompleted) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] py-12 px-6">
        <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div>
            <p className="text-xs font-medium text-blue-600">Step 2 of 2 · Student Profile Setup</p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1 font-display">Tell us about your academic journey</h1>
            <p className="text-sm text-slate-600 mt-1">
              You can edit these details or add additional qualifications anytime later.
            </p>
          </div>

          {errorMsg && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{errorMsg}</div>}

          <form onSubmit={handleStudentOnboarding} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Education Type</label>
                <select
                  value={eduType}
                  onChange={(e) => setEduType(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {EDUCATION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              {eduType === 'Other qualifications' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Specify Qualification</label>
                  <input
                    value={customEduType}
                    onChange={(e) => setCustomEduType(e.target.value)}
                    placeholder="e.g. Integrated M.Sc., B.Des., BBA"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Course / Degree Name</label>
                  <input
                    value={degree}
                    onChange={(e) => setDegree(e.target.value)}
                    placeholder="e.g. Computer Science & Engineering"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">College / Institution *</label>
                <input
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="e.g. National Institute of Technology"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Specialization</label>
                <input
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="e.g. Data Science, Web Systems"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Current Year / Semester</label>
                <input
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  placeholder="e.g. 5th Semester"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Graduation Year</label>
                <input
                  value={gradYear}
                  onChange={(e) => setGradYear(e.target.value)}
                  placeholder="2027"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                <input
                  value={studentLoc}
                  onChange={(e) => setStudentLoc(e.target.value)}
                  placeholder="e.g. Pune, India"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target Internship / Career Goal *</label>
              <input
                value={careerGoal}
                onChange={(e) => setCareerGoal(e.target.value)}
                placeholder="e.g. Full-Stack Web Engineering Intern"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                required
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Existing Skills (comma-separated)</label>
                <input
                  value={studentSkills}
                  onChange={(e) => setStudentSkills(e.target.value)}
                  placeholder="React, Python, Git, SQL"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Interests (comma-separated)</label>
                <input
                  value={studentInterests}
                  onChange={(e) => setStudentInterests(e.target.value)}
                  placeholder="Cloud, UI/UX, Machine Learning"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <label className="block text-xs font-medium text-slate-700">Choose Avatar or Upload Profile Photo</label>
              <div className="flex flex-wrap items-center gap-3">
                {AVATAR_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setAvatarId(opt.id);
                      setAvatarDataUrl(undefined);
                    }}
                    className={`w-9 h-9 rounded-lg ${opt.bg} text-white text-xs font-semibold flex items-center justify-center cursor-pointer ${
                      avatarId === opt.id && !avatarDataUrl ? `ring-2 ${opt.ring} ring-offset-2` : 'opacity-80 hover:opacity-100'
                    }`}
                    title={opt.label}
                  >
                    {existingWorkspace.user.fullName.slice(0, 2).toUpperCase()}
                  </button>
                ))}
                <label className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
                  Upload Photo
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Saving Profile...' : 'Enter Student Workspace'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Professional Onboarding Screen
  if (
    existingWorkspace &&
    existingWorkspace.user.accountType === 'professional' &&
    !existingWorkspace.user.onboardingCompleted
  ) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] py-12 px-6">
        <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div>
            <p className="text-xs font-medium text-amber-700">Step 2 of 2 · Professional Profile Setup</p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1 font-display">Configure your executive profile</h1>
            <p className="text-sm text-slate-600 mt-1">
              Supports exact fractional experience (e.g., 1.5, 2.5, 3.5, 5.5 years). You can also upload a resume next
              without overwriting confirmed entries.
            </p>
          </div>

          {errorMsg && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{errorMsg}</div>}

          <form onSubmit={handleProfessionalOnboarding} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
                <input
                  value={proName}
                  onChange={(e) => setProName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Current Designation *</label>
                <input
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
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
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="e.g. SaaS / FinTech / Healthcare"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Years of Experience (Fractional OK) *</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="60"
                    value={yearsExp}
                    onChange={(e) => setYearsExp(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                    required
                  />
                  {['1.5', '2.5', '3.5', '5.5'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setYearsExp(v)}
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
                <label className="block text-xs font-medium text-slate-700 mb-1">Desired Job Role *</label>
                <input
                  value={desiredRole}
                  onChange={(e) => setDesiredRole(e.target.value)}
                  placeholder="e.g. Senior Full-Stack Engineer"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Location</label>
                <input
                  value={proLocation}
                  onChange={(e) => setProLocation(e.target.value)}
                  placeholder="e.g. Bengaluru / Remote"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Work Mode Preference</label>
                <select
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value as typeof workMode)}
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
                  value={expectedSalary}
                  onChange={(e) => setExpectedSalary(e.target.value)}
                  placeholder="e.g. ₹22L – ₹28L"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Core Skills (comma-separated)</label>
                <input
                  value={proSkills}
                  onChange={(e) => setProSkills(e.target.value)}
                  placeholder="TypeScript, React, Node.js, PostgreSQL"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Career Interests</label>
                <input
                  value={proInterests}
                  onChange={(e) => setProInterests(e.target.value)}
                  placeholder="Cloud Architecture, System Design"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Initializing Workspace...' : 'Enter Professional Workspace'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Standard Login / Register / Forgot Password View
  return (
    <div className="min-h-screen bg-[#FAFBFD] flex flex-col justify-center py-10 px-6">
      <div className="max-w-5xl w-full mx-auto space-y-6">
        <button
          onClick={onBackToLanding}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to SkillTwin Home
        </button>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left: Auth Form */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-7 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">
                  {mode === 'login'
                    ? 'Sign in to SkillTwin'
                    : mode === 'register'
                    ? 'Create your SkillTwin account'
                    : 'Recover your password'}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  {mode === 'login'
                    ? 'Use your registered phone number, username, email, or Google account.'
                    : mode === 'register'
                    ? 'Includes OTP verification with zero paid SMS dependencies.'
                    : 'Verify ownership via OTP to set a new password.'}
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                  }}
                  className={`px-3 py-1.5 rounded-md cursor-pointer ${
                    mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg('');
                  }}
                  className={`px-3 py-1.5 rounded-md cursor-pointer ${
                    mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Register
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{errorMsg}</div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Registered Phone Number, Username, or Email
                  </label>
                  <input
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    placeholder="e.g. +91-98765-43210, student_demo, or name@gmail.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setErrorMsg('');
                      }}
                      className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Signing in...' : 'Sign In'}
                </button>

                <div className="relative py-2">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-white px-2 text-slate-500">or continue with Firebase Auth</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="w-full py-2.5 px-4 bg-white border border-slate-300 text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Continue with Google
                </button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">1. Full Name</label>
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">2. Mobile Number</label>
                    <input
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">3. Email Address / Gmail</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">4. Password (8+ chars)</label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      minLength={8}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">5. Confirm Password</label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      minLength={8}
                      required
                    />
                  </div>
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">6. OTP Verification</span>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleRequestOtp}
                      className="px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer"
                    >
                      {otpChallengeId ? 'Regenerate OTP' : 'Send Verification OTP'}
                    </button>
                  </div>
                  {otpNotice && <p className="text-xs text-slate-600 leading-relaxed">{otpNotice}</p>}
                  {otpPreview && (
                    <div className="p-2.5 bg-white border border-blue-200 rounded-md flex items-center justify-between text-xs">
                      <span className="text-slate-600">Verification Code (Free-tier fallback):</span>
                      <span className="font-mono font-bold text-blue-700 tracking-wider">{otpPreview}</span>
                    </div>
                  )}
                  <input
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Enter 6-digit verification code"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Verifying & Creating Account...' : 'Verify OTP & Create Account'}
                </button>
              </form>
            )}

            {mode === 'forgot' && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Registered Mobile Number or Email
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={forgotId}
                      onChange={(e) => setForgotId(e.target.value)}
                      placeholder="Enter registered phone or email"
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      required
                    />
                    <button
                      type="button"
                      onClick={handleRequestForgotOtp}
                      disabled={loading}
                      className="px-3 py-2 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer whitespace-nowrap"
                    >
                      Get Recovery OTP
                    </button>
                  </div>
                </div>

                {otpNotice && <p className="text-xs text-slate-600">{otpNotice}</p>}
                {forgotOtpPreview && (
                  <div className="p-2.5 bg-slate-50 border border-blue-200 rounded-md flex items-center justify-between text-xs">
                    <span className="text-slate-600">Recovery Code:</span>
                    <span className="font-mono font-bold text-blue-700">{forgotOtpPreview}</span>
                  </div>
                )}

                {forgotChallengeId && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Verification Code</label>
                      <input
                        value={forgotOtpCode}
                        onChange={(e) => setForgotOtpCode(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                        required
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">New Password</label>
                        <input
                          type="password"
                          minLength={8}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Confirm New Password</label>
                        <input
                          type="password"
                          minLength={8}
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                          required
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
                    >
                      Update Password
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  ← Back to Login
                </button>
              </form>
            )}
          </div>

          {/* Right: Compulsory Hackathon Judge Demo Access */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-center gap-2 text-slate-900">
                <UserCheck className="w-5 h-5 text-blue-600" />
                <h2 className="text-base font-bold font-display">Hackathon Judge Demo Access</h2>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Explore both completely separate experiences immediately—no registration, phone number, or OTP required.
                Demo accounts use isolated, resettable sample data.
              </p>

              {/* Student Demo Card */}
              <div className="border border-blue-200 bg-blue-50/50 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-blue-600" />
                    Student Demo Login
                  </span>
                  <span className="text-xs text-blue-700 font-medium">Sample Data</span>
                </div>
                <div className="text-xs text-slate-600 font-mono space-y-0.5">
                  <p>Username: student_demo</p>
                  <p>Password: SkillTwinStudent#2026</p>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin('student')}
                  className="w-full py-2 px-3 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
                >
                  Open Student Demo Workspace
                </button>
              </div>

              {/* Professional Demo Card */}
              <div className="border border-slate-800 bg-slate-900 text-white rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white flex items-center gap-1.5">
                    <Briefcase className="w-4 h-4 text-amber-400" />
                    Professional Demo Login
                  </span>
                  <span className="text-xs text-amber-300 font-medium">Sample Data</span>
                </div>
                <div className="text-xs text-slate-300 font-mono space-y-0.5">
                  <p>Username: pro_demo</p>
                  <p>Password: SkillTwinPro#2026</p>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin('professional')}
                  className="w-full py-2 px-3 bg-amber-400 text-slate-900 text-xs font-semibold rounded-lg hover:bg-amber-300 transition-colors cursor-pointer"
                >
                  Open Professional Demo Workspace
                </button>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Passwords are hashed with bcrypt on the server. Private resumes &amp; certificates are strictly isolated
                  per user account.
                </span>
              </div>
              <div className="flex items-start gap-2 text-xs text-slate-500">
                <KeyRound className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span>You can also sign into demo accounts manually using the credentials listed above.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
