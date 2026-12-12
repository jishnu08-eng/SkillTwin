import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import mammoth from 'mammoth';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import {
  analyzeCertificateWithGemini,
  analyzeGitHubRepoWithGemini,
  chatWithSkillTwinAssistant,
  classifyGeminiError,
  computeExplainableResumeScores,
  extractAndAnalyzeResumeWithGemini,
  generateLearningMonitorAdvice,
  generateLearningRoadmapWithGemini,
} from './server/gemini.ts';
import {
  CURATED_INTERNSHIPS,
  evaluateInternshipEligibility,
  getRealTimeJobs,
  scoreJobAgainstProfile,
} from './server/jobs.ts';
import { DEMO_CREDENTIALS, dbStore } from './server/store.ts';
import type {
  ApplicationStatus,
  CareerTwinEvent,
  CertificateRecord,
  ExtractedResumeData,
  NotificationItem,
  ResumeRecord,
  UserAccount,
  UserSkill,
} from './server/types.ts';

dotenv.config();

const PORT = 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE = 'skilltwin_session';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function createSessionToken(uid: string): string {
  const payload = Buffer.from(JSON.stringify({ uid, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as { uid?: string; exp?: number };
    if (!decoded.uid || !decoded.exp || decoded.exp < Date.now()) return null;
    return decoded.uid;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const k = pair.slice(0, idx).trim();
      const v = decodeURIComponent(pair.slice(idx + 1).trim());
      result[k] = v;
    }
  }
  return result;
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${7 * 24 * 60 * 60}`,
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function getAuthenticatedUid(req: express.Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const uid = verifySessionToken(authHeader.slice(7).trim());
    if (uid && dbStore.getState().users[uid]) return uid;
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE];
  if (cookieToken) {
    const uid = verifySessionToken(cookieToken);
    if (uid && dbStore.getState().users[uid]) return uid;
  }
  return null;
}

// Origin/CSRF verification for mutating routes
app.use('/api', (req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
    const customHdr = req.headers['x-requested-with'];
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host && customHdr !== 'SkillTwin') {
          res.status(403).json({ error: 'Invalid request origin' });
          return;
        }
      } catch {
        res.status(403).json({ error: 'Malformed origin header' });
        return;
      }
    }
  }
  next();
});

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction): void {
  const uid = getAuthenticatedUid(req);
  if (!uid) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  (req as express.Request & { uid: string }).uid = uid;
  next();
}

function addNotification(
  uid: string,
  title: string,
  message: string,
  category: NotificationItem['category']
): void {
  const state = dbStore.getState();
  const user = state.users[uid];
  if (!user) return;
  const list = state.notifications[uid] || [];
  list.unshift({
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: uid,
    title,
    message,
    category,
    read: false,
    createdAt: new Date().toISOString(),
  });
  state.notifications[uid] = list.slice(0, 40);
}

function updateCareerTwin(uid: string, event: Omit<CareerTwinEvent, 'id' | 'timestamp'>): void {
  const state = dbStore.getState();
  const user = state.users[uid];
  if (!user || (user.accountType !== 'student' && user.accountType !== 'professional')) return;

  const now = new Date().toISOString();
  const existing = state.careerTwins[uid];
  const skills = state.skills[uid] || [];
  const certs = state.certificates[uid] || [];
  const repos = state.githubRepositories[uid] || [];
  const progress = state.learningProgress[uid];
  const analyses = state.resumeAnalyses[uid] || [];

  // Explainable readiness score calculation
  let score = 25;
  score += Math.min(25, skills.length * 4);
  score += Math.min(15, certs.length * 5);
  score += Math.min(15, repos.length * 7);
  if (progress && progress.totalTasksCount > 0) {
    score += Math.round((progress.completedTasksCount / progress.totalTasksCount) * 15);
  }
  if (analyses.length > 0) {
    score = Math.round((score + analyses[0].compatibilityScore) / 2);
  }
  const readinessScore = Math.min(98, Math.max(18, score));

  const newEvent: CareerTwinEvent = {
    id: `ct-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    ...event,
  };

  const history = existing ? [newEvent, ...existing.changeHistory].slice(0, 30) : [newEvent];
  const skillNames = skills.slice(0, 6).map((s) => s.name).join(', ') || 'None recorded yet';
  const summary =
    user.accountType === 'student'
      ? `Student Career Twin tracking ${skills.length} skills (${skillNames}), ${certs.length} certificate(s), and ${repos.length} analyzed GitHub repo(s).`
      : `Professional Career Twin tracking ${skills.length} skills (${skillNames}), ${certs.length} credential(s), and ${analyses.length} resume intelligence report(s).`;

  state.careerTwins[uid] = {
    userId: uid,
    accountType: user.accountType,
    readinessScore,
    summary,
    changeHistory: history,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
}

function upsertUserSkill(uid: string, skillName: string, source: UserSkill['source'], proficiency = 65): void {
  const state = dbStore.getState();
  const list = state.skills[uid] || [];
  const clean = skillName.trim();
  if (!clean) return;
  const existing = list.find((s) => s.name.toLowerCase() === clean.toLowerCase());
  const now = new Date().toISOString();
  if (existing) {
    // Never downgrade verified-evidence to ai-extracted
    if (existing.source === 'user-entered' && source === 'verified-evidence') {
      existing.source = 'verified-evidence';
      existing.proficiency = Math.max(existing.proficiency, proficiency);
      existing.updatedAt = now;
    } else if (source === 'verified-evidence') {
      existing.source = 'verified-evidence';
      existing.proficiency = Math.max(existing.proficiency, proficiency);
      existing.updatedAt = now;
    }
  } else {
    list.push({
      id: `sk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: uid,
      name: clean,
      proficiency,
      source,
      category: 'General',
      createdAt: now,
      updatedAt: now,
    });
  }
  state.skills[uid] = list;
}

// ---------- AUTH ROUTES ----------

app.post('/api/auth/request-otp', async (req, res) => {
  try {
    const { target, purpose } = req.body as { target?: string; purpose?: 'register' | 'reset_password' };
    if (!target || target.trim().length < 4) {
      res.status(400).json({ error: 'Please enter a valid mobile number or email address.' });
      return;
    }
    if (purpose === 'reset_password') {
      const found = dbStore.findUserByIdentifier(target);
      if (!found) {
        res.status(404).json({ error: 'No registered account matches that mobile number or email address.' });
        return;
      }
      if (found.isDemo) {
        res.status(400).json({ error: 'Demo account passwords cannot be modified. Use the Demo Login buttons on the login page.' });
        return;
      }
    }

    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = await bcrypt.hash(code, 8);
    const challengeId = `otp-${crypto.randomUUID()}`;
    const state = dbStore.getState();
    state.otpChallenges[challengeId] = {
      id: challengeId,
      target: target.trim(),
      purpose: purpose === 'reset_password' ? 'reset_password' : 'register',
      codeHash,
      expiresAt: Date.now() + 10 * 60 * 1000,
      verified: false,
      attempts: 0,
    };
    dbStore.save();

    res.json({
      challengeId,
      expiresInSeconds: 600,
      deliveryMethod: 'free-tier-email-fallback',
      previewCode: code,
      notice:
        'Free-tier notice: Paid SMS gateway billing is disabled to keep SkillTwin ₹0 free. Use this secure 6-digit verification code (email/in-app OTP fallback) to verify without SMS charges.',
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to generate verification code' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { fullName, mobile, email, password, confirmPassword, challengeId, otpCode } = req.body as {
      fullName?: string;
      mobile?: string;
      email?: string;
      password?: string;
      confirmPassword?: string;
      challengeId?: string;
      otpCode?: string;
    };

    if (!fullName?.trim() || !mobile?.trim() || !email?.trim() || !password || !confirmPassword) {
      res.status(400).json({ error: 'All registration fields are required.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (mobile.replace(/[^0-9]/g, '').length < 8) {
      res.status(400).json({ error: 'Please enter a valid mobile number (at least 8 digits).' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Password and Confirm Password do not match.' });
      return;
    }

    const state = dbStore.getState();
    const challenge = challengeId ? state.otpChallenges[challengeId] : undefined;
    if (!challenge || challenge.purpose !== 'register') {
      res.status(400).json({ error: 'Please request and verify an OTP code first.' });
      return;
    }
    if (challenge.expiresAt < Date.now()) {
      res.status(400).json({ error: 'OTP verification code expired. Please request a new code.' });
      return;
    }
    if (challenge.attempts >= 5) {
      res.status(429).json({ error: 'Too many incorrect OTP attempts. Request a new code.' });
      return;
    }
    challenge.attempts += 1;
    const ok = await bcrypt.compare((otpCode || '').trim(), challenge.codeHash);
    if (!ok) {
      dbStore.save();
      res.status(400).json({ error: 'Invalid OTP verification code.' });
      return;
    }
    delete state.otpChallenges[challengeId!];

    if (dbStore.findUserByIdentifier(email) || dbStore.findUserByIdentifier(mobile)) {
      res.status(409).json({ error: 'An account with this email or mobile number already exists.' });
      return;
    }

    const uid = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const now = new Date().toISOString();
    const passwordHash = await bcrypt.hash(password, 10);
    const username = email.trim().split('@')[0].replace(/[^a-zA-Z0-9_]/g, '_') + '_' + uid.slice(-4);

    const newUser: UserAccount = {
      uid,
      username,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      mobile: mobile.trim(),
      passwordHash,
      authProvider: 'password',
      accountType: 'pending',
      onboardingCompleted: false,
      avatarId: 'avatar-indigo',
      aiConsentAccepted: false,
      isDemo: false,
      notificationPreferences: { certificates: true, learning: true, opportunities: true, applications: true },
      createdAt: now,
      updatedAt: now,
    };

    state.users[uid] = newUser;
    dbStore.save();

    const token = createSessionToken(uid);
    setSessionCookie(req, res, token);
    res.status(201).json({ sessionToken: token, workspace: dbStore.getFullWorkspace(uid) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Registration failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    if (!identifier?.trim() || !password) {
      res.status(400).json({ error: 'Phone number / username / email and password are required.' });
      return;
    }
    const user = dbStore.findUserByIdentifier(identifier);
    if (!user || !user.passwordHash) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    const token = createSessionToken(user.uid);
    setSessionCookie(req, res, token);
    res.json({ sessionToken: token, workspace: dbStore.getFullWorkspace(user.uid) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Login failed' });
  }
});

app.post('/api/auth/demo-login', async (req, res) => {
  try {
    const { accountType } = req.body as { accountType?: 'student' | 'professional' };
    if (accountType !== 'student' && accountType !== 'professional') {
      res.status(400).json({ error: 'Invalid demo account type.' });
      return;
    }
    const creds = DEMO_CREDENTIALS[accountType];
    const user = dbStore.findUserByIdentifier(creds.username);
    if (!user) {
      dbStore.resetDemoAccount(accountType);
    }
    const demoUser = dbStore.findUserByIdentifier(creds.username)!;
    const token = createSessionToken(demoUser.uid);
    setSessionCookie(req, res, token);
    res.json({ sessionToken: token, workspace: dbStore.getFullWorkspace(demoUser.uid) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Demo login failed' });
  }
});

app.post('/api/auth/google-sync', async (req, res) => {
  try {
    const { idToken } = req.body as { idToken?: string };
    if (!idToken) {
      res.status(400).json({ error: 'Missing Firebase ID token.' });
      return;
    }
    // Verify the Firebase ID token directly with Firebase Auth REST API
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Unable to verify Google authentication token.' });
      return;
    }
    const verifyJson = (await verifyRes.json()) as {
      users?: Array<{ localId?: string; email?: string; displayName?: string; emailVerified?: boolean }>;
    };
    const fbUser = verifyJson.users?.[0];
    if (!fbUser?.localId || !fbUser.email) {
      res.status(401).json({ error: 'Invalid Google account response.' });
      return;
    }

    const uid = fbUser.localId;
    const state = dbStore.getState();
    const now = new Date().toISOString();
    if (!state.users[uid]) {
      state.users[uid] = {
        uid,
        username: fbUser.email.split('@')[0],
        fullName: fbUser.displayName || fbUser.email.split('@')[0],
        email: fbUser.email.toLowerCase(),
        mobile: '',
        authProvider: 'google',
        accountType: 'pending',
        onboardingCompleted: false,
        avatarId: 'avatar-indigo',
        aiConsentAccepted: false,
        isDemo: false,
        notificationPreferences: { certificates: true, learning: true, opportunities: true, applications: true },
        createdAt: now,
        updatedAt: now,
      };
      dbStore.save();
    }

    const token = createSessionToken(uid);
    setSessionCookie(req, res, token);
    res.json({ sessionToken: token, workspace: dbStore.getFullWorkspace(uid) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Google sync failed' });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const { identifier, challengeId, otpCode, newPassword, confirmPassword } = req.body as {
      identifier?: string;
      challengeId?: string;
      otpCode?: string;
      newPassword?: string;
      confirmPassword?: string;
    };
    if (!identifier || !challengeId || !otpCode || !newPassword || !confirmPassword) {
      res.status(400).json({ error: 'All recovery fields are required.' });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const state = dbStore.getState();
    const challenge = state.otpChallenges[challengeId];
    if (!challenge || challenge.purpose !== 'reset_password' || challenge.expiresAt < Date.now()) {
      res.status(400).json({ error: 'OTP challenge is invalid or expired.' });
      return;
    }
    const ok = await bcrypt.compare(otpCode.trim(), challenge.codeHash);
    if (!ok) {
      res.status(400).json({ error: 'Incorrect verification code.' });
      return;
    }
    const user = dbStore.findUserByIdentifier(identifier);
    if (!user || user.isDemo) {
      res.status(404).json({ error: 'Account not found or cannot be reset.' });
      return;
    }
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.updatedAt = new Date().toISOString();
    delete state.otpChallenges[challengeId];
    dbStore.save();
    res.json({ success: true, message: 'Password updated successfully. You can now sign in.' });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Password reset failed' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ success: true });
});

app.get('/api/auth/me', (req, res) => {
  const uid = getAuthenticatedUid(req);
  if (!uid) {
    res.json({ workspace: null });
    return;
  }
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

// ---------- ACCOUNT & PROFILE ROUTES ----------

app.post('/api/account/select-type', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const { accountType } = req.body as { accountType?: 'student' | 'professional' };
  if (accountType !== 'student' && accountType !== 'professional') {
    res.status(400).json({ error: 'Choose either student or professional.' });
    return;
  }
  const state = dbStore.getState();
  const user = state.users[uid];
  if (user.accountType !== 'pending' && user.accountType !== accountType) {
    res.status(403).json({ error: 'Account experience is already locked to a different role.' });
    return;
  }
  user.accountType = accountType;
  user.updatedAt = new Date().toISOString();

  if (!state.careerTwins[uid]) {
    state.careerTwins[uid] = {
      userId: uid,
      accountType,
      readinessScore: 25,
      summary:
        accountType === 'student'
          ? 'Your Student Career Twin is initialized. Complete your academic profile, add skills, or upload a certificate to evolve it.'
          : 'Your Professional Career Twin is initialized. Complete your career profile or upload your resume to compute readiness and match scores.',
      changeHistory: [
        {
          id: `ct-init-${Date.now()}`,
          timestamp: user.updatedAt,
          action: 'Career Twin Initialized',
          detail: `Selected ${accountType === 'student' ? 'Student / Intern' : 'Working Professional'} track`,
          impactScoreDelta: 0,
          evidenceType: 'user-entered',
        },
      ],
      createdAt: user.updatedAt,
      updatedAt: user.updatedAt,
    };
  }
  dbStore.save();
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

app.post('/api/student/profile', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const state = dbStore.getState();
  const user = state.users[uid];
  if (user.accountType !== 'student') {
    res.status(403).json({ error: 'Only Student / Intern accounts can update student profiles.' });
    return;
  }
  const {
    fullName,
    educationType,
    institution,
    degree,
    specialization,
    currentYearOrSemester,
    graduationYear,
    location,
    careerGoal,
    interests,
    skillsInput,
    learningEnabled,
    additionalEducation,
    newProject,
    avatarId,
    avatarDataUrl,
  } = req.body as Record<string, unknown>;

  const now = new Date().toISOString();
  if (typeof fullName === 'string' && fullName.trim()) {
    user.fullName = fullName.trim().slice(0, 120);
  }
  if (typeof avatarId === 'string') user.avatarId = avatarId;
  if (typeof avatarDataUrl === 'string' && avatarDataUrl.length < 150000) {
    user.avatarDataUrl = avatarDataUrl;
  }
  user.onboardingCompleted = true;
  user.updatedAt = now;

  const existing = state.studentProfiles[uid];
  state.studentProfiles[uid] = {
    userId: uid,
    educationType: String(educationType || existing?.educationType || 'B.Tech.'),
    institution: String(institution || existing?.institution || ''),
    degree: String(degree || existing?.degree || ''),
    specialization: String(specialization || existing?.specialization || ''),
    currentYearOrSemester: String(currentYearOrSemester || existing?.currentYearOrSemester || ''),
    graduationYear: String(graduationYear || existing?.graduationYear || ''),
    location: String(location || existing?.location || ''),
    careerGoal: String(careerGoal || existing?.careerGoal || 'Software Engineering Intern'),
    interests: Array.isArray(interests) ? interests.map(String).slice(0, 20) : existing?.interests || [],
    learningEnabled: typeof learningEnabled === 'boolean' ? learningEnabled : existing?.learningEnabled ?? true,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  if (Array.isArray(skillsInput)) {
    for (const sk of skillsInput) {
      if (typeof sk === 'string' && sk.trim()) {
        upsertUserSkill(uid, sk.trim(), 'user-entered', 65);
      }
    }
  }

  if (additionalEducation && typeof additionalEducation === 'object') {
    const ed = additionalEducation as { educationType?: string; institution?: string; course?: string; specialization?: string; yearLabel?: string };
    if (ed.institution?.trim()) {
      const list = state.education[uid] || [];
      list.push({
        id: `edu-${Date.now()}`,
        userId: uid,
        educationType: ed.educationType || 'Other',
        institution: ed.institution.trim(),
        course: ed.course || '',
        specialization: ed.specialization || '',
        yearLabel: ed.yearLabel || '',
        createdAt: now,
        updatedAt: now,
      });
      state.education[uid] = list;
    }
  }

  if (newProject && typeof newProject === 'object') {
    const p = newProject as { title?: string; description?: string; technologies?: string[]; repoUrl?: string };
    if (p.title?.trim()) {
      const list = state.projects[uid] || [];
      list.push({
        id: `proj-${Date.now()}`,
        userId: uid,
        title: p.title.trim(),
        description: p.description?.trim() || '',
        technologies: Array.isArray(p.technologies) ? p.technologies : [],
        repoUrl: p.repoUrl?.trim() || '',
        source: 'user-entered',
        createdAt: now,
        updatedAt: now,
      });
      state.projects[uid] = list;
    }
  }

  updateCareerTwin(uid, {
    action: 'Profile Updated',
    detail: `Updated student profile & academic details (${state.studentProfiles[uid].educationType})`,
    impactScoreDelta: 3,
    evidenceType: 'user-entered',
  });
  dbStore.save();
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

app.post('/api/professional/profile', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const state = dbStore.getState();
  const user = state.users[uid];
  if (user.accountType !== 'professional') {
    res.status(403).json({ error: 'Only Working Professional accounts can update professional profiles.' });
    return;
  }

  const {
    fullName,
    currentDesignation,
    industry,
    yearsExperience,
    careerInterests,
    desiredJobRole,
    preferredLocation,
    workModePreference,
    expectedSalary,
    skillsInput,
    newExperience,
    avatarId,
    avatarDataUrl,
  } = req.body as Record<string, unknown>;

  const now = new Date().toISOString();
  if (typeof fullName === 'string' && fullName.trim()) user.fullName = fullName.trim().slice(0, 120);
  if (typeof avatarId === 'string') user.avatarId = avatarId;
  if (typeof avatarDataUrl === 'string' && avatarDataUrl.length < 150000) user.avatarDataUrl = avatarDataUrl;
  user.onboardingCompleted = true;
  user.updatedAt = now;

  const parsedYears =
    typeof yearsExperience === 'number'
      ? yearsExperience
      : typeof yearsExperience === 'string' && !Number.isNaN(parseFloat(yearsExperience))
      ? parseFloat(yearsExperience)
      : state.professionalProfiles[uid]?.yearsExperience ?? 0;

  const existing = state.professionalProfiles[uid];
  state.professionalProfiles[uid] = {
    userId: uid,
    fullName: user.fullName,
    currentDesignation: String(currentDesignation || existing?.currentDesignation || ''),
    industry: String(industry || existing?.industry || ''),
    yearsExperience: Math.max(0, Math.min(60, Number(parsedYears.toFixed(1)))),
    careerInterests: Array.isArray(careerInterests) ? careerInterests.map(String).slice(0, 20) : existing?.careerInterests || [],
    desiredJobRole: String(desiredJobRole || existing?.desiredJobRole || ''),
    preferredLocation: String(preferredLocation || existing?.preferredLocation || ''),
    workModePreference: (['Remote', 'Hybrid', 'On-site', 'Flexible'].includes(String(workModePreference))
      ? String(workModePreference)
      : existing?.workModePreference || 'Hybrid') as 'Remote' | 'Hybrid' | 'On-site' | 'Flexible',
    expectedSalary: String(expectedSalary ?? existing?.expectedSalary ?? ''),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  if (Array.isArray(skillsInput)) {
    for (const sk of skillsInput) {
      if (typeof sk === 'string' && sk.trim()) {
        upsertUserSkill(uid, sk.trim(), 'user-entered', 75);
      }
    }
  }

  if (newExperience && typeof newExperience === 'object') {
    const exp = newExperience as { role?: string; company?: string; durationYears?: number; startDate?: string; endDate?: string; highlights?: string };
    if (exp.role?.trim() && exp.company?.trim()) {
      const list = state.experience[uid] || [];
      list.unshift({
        id: `exp-${Date.now()}`,
        userId: uid,
        role: exp.role.trim(),
        company: exp.company.trim(),
        durationYears: typeof exp.durationYears === 'number' ? exp.durationYears : 1.0,
        startDate: exp.startDate || '',
        endDate: exp.endDate || 'Present',
        highlights: exp.highlights || '',
        source: 'user-entered',
        createdAt: now,
        updatedAt: now,
      });
      state.experience[uid] = list;
    }
  }

  updateCareerTwin(uid, {
    action: 'Professional Profile Updated',
    detail: `Updated designation & experience (${state.professionalProfiles[uid].yearsExperience} yrs)`,
    impactScoreDelta: 3,
    evidenceType: 'user-entered',
  });
  dbStore.save();
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

app.post('/api/skills', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const { name, proficiency } = req.body as { name?: string; proficiency?: number };
  if (!name?.trim()) {
    res.status(400).json({ error: 'Skill name is required.' });
    return;
  }
  upsertUserSkill(uid, name.trim(), 'user-entered', typeof proficiency === 'number' ? Math.min(100, Math.max(10, proficiency)) : 70);
  updateCareerTwin(uid, {
    action: 'Skill Added',
    detail: `Added skill "${name.trim()}" to Career Twin`,
    impactScoreDelta: 2,
    evidenceType: 'user-entered',
  });
  dbStore.save();
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

app.delete('/api/skills/:skillId', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const state = dbStore.getState();
  state.skills[uid] = (state.skills[uid] || []).filter((s) => s.id !== req.params.skillId);
  updateCareerTwin(uid, {
    action: 'Skill Removed',
    detail: 'Updated skill inventory',
    impactScoreDelta: 0,
    evidenceType: 'user-entered',
  });
  dbStore.save();
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

app.put('/api/account/settings', requireAuth, async (req, res) => {
  try {
    const uid = (req as express.Request & { uid: string }).uid;
    const state = dbStore.getState();
    const user = state.users[uid];
    const { fullName, avatarId, avatarDataUrl, aiConsentAccepted, notificationPreferences, currentPassword, newPassword } = req.body as Record<string, unknown>;

    if (typeof fullName === 'string' && fullName.trim()) user.fullName = fullName.trim().slice(0, 120);
    if (typeof avatarId === 'string') user.avatarId = avatarId;
    if (typeof avatarDataUrl === 'string' && avatarDataUrl.length < 150000) user.avatarDataUrl = avatarDataUrl;
    if (typeof aiConsentAccepted === 'boolean') user.aiConsentAccepted = aiConsentAccepted;
    if (notificationPreferences && typeof notificationPreferences === 'object') {
      user.notificationPreferences = { ...user.notificationPreferences, ...(notificationPreferences as UserAccount['notificationPreferences']) };
    }

    if (typeof newPassword === 'string' && newPassword.length > 0) {
      if (user.isDemo) {
        res.status(400).json({ error: 'Demo account password cannot be changed.' });
        return;
      }
      if (user.authProvider !== 'password') {
        res.status(400).json({ error: 'Password changes apply only to password-authenticated accounts.' });
        return;
      }
      if (!currentPassword || !(await bcrypt.compare(String(currentPassword), user.passwordHash || ''))) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }
      if (newPassword.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters.' });
        return;
      }
      user.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    user.updatedAt = new Date().toISOString();
    dbStore.save();
    res.json({ workspace: dbStore.getFullWorkspace(uid) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to save settings' });
  }
});

app.delete('/api/account/data', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const state = dbStore.getState();
  const user = state.users[uid];
  if (user.isDemo) {
    dbStore.resetDemoAccount(user.accountType === 'professional' ? 'professional' : 'student');
    res.json({ reset: true, workspace: dbStore.getFullWorkspace(uid) });
    return;
  }
  delete state.users[uid];
  delete state.studentProfiles[uid];
  delete state.professionalProfiles[uid];
  delete state.skills[uid];
  delete state.education[uid];
  delete state.experience[uid];
  delete state.projects[uid];
  delete state.careerTwins[uid];
  delete state.resumes[uid];
  delete state.resumeAnalyses[uid];
  delete state.certificates[uid];
  delete state.githubRepositories[uid];
  delete state.learningRoadmaps[uid];
  delete state.learningTasks[uid];
  delete state.learningProgress[uid];
  delete state.internshipApplications[uid];
  delete state.jobMatches[uid];
  delete state.conversations[uid];
  delete state.notifications[uid];
  dbStore.save();
  clearSessionCookie(req, res);
  res.json({ deleted: true });
});

app.post('/api/demo/reset', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const user = dbStore.getState().users[uid];
  if (!user.isDemo) {
    res.status(403).json({ error: 'Only demo accounts can be reset with this action.' });
    return;
  }
  dbStore.resetDemoAccount(user.accountType === 'professional' ? 'professional' : 'student');
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

// ---------- CERTIFICATES & GITHUB VERIFICATION ----------

app.post('/api/certificates/analyze', requireAuth, upload.single('file'), async (req, res) => {
  try {
    const uid = (req as express.Request & { uid: string }).uid;
    const state = dbStore.getState();
    const user = state.users[uid];
    if (!user.aiConsentAccepted && req.body.consentConfirmed !== 'true') {
      res.status(400).json({ error: 'Please confirm AI document processing consent before uploading documents for analysis.' });
      return;
    }
    if (req.body.consentConfirmed === 'true') {
      user.aiConsentAccepted = true;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please select a certificate file (PDF, DOCX, PNG, JPG, or TXT).' });
      return;
    }

    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = ['.pdf', '.docx', '.txt', '.png', '.jpg', '.jpeg', '.webp'];
    if (!allowedExts.includes(ext)) {
      res.status(400).json({ error: 'Unsupported file type. Upload PDF, DOCX, PNG, JPG, WEBP, or TXT.' });
      return;
    }

    let extractedText = '';
    let base64Data: string | undefined;
    if (ext === '.docx') {
      const result = await mammoth.extractRawText({ buffer: file.buffer });
      extractedText = result.value;
    } else if (ext === '.txt') {
      extractedText = file.buffer.toString('utf-8');
    } else {
      base64Data = file.buffer.toString('base64');
    }

    const aiResult = await analyzeCertificateWithGemini({
      fileName: file.originalname,
      mimeType: file.mimetype || (ext === '.pdf' ? 'application/pdf' : 'image/png'),
      base64Data,
      extractedText,
      userTitleHint: typeof req.body.title === 'string' ? req.body.title : undefined,
      userIssuerHint: typeof req.body.issuer === 'string' ? req.body.issuer : undefined,
    });

    const now = new Date().toISOString();
    const cert: CertificateRecord = {
      id: `cert-${Date.now()}`,
      userId: uid,
      title: aiResult.title,
      issuer: aiResult.issuer,
      issueDate: aiResult.issueDate,
      fileName: file.originalname,
      verificationStatus: aiResult.verificationStatus,
      supportedSkills: aiResult.supportedSkills,
      analysisNotes: aiResult.analysisNotes,
      irregularities: aiResult.irregularities,
      createdAt: now,
      updatedAt: now,
    };

    const certs = state.certificates[uid] || [];
    certs.unshift(cert);
    state.certificates[uid] = certs;

    for (const sk of aiResult.supportedSkills) {
      upsertUserSkill(uid, sk, 'ai-extracted', 72);
    }

    updateCareerTwin(uid, {
      action: 'Certificate Reviewed',
      detail: `AI reviewed "${cert.title}" (${cert.verificationStatus})`,
      impactScoreDelta: 5,
      evidenceType: 'ai-extracted',
    });
    addNotification(
      uid,
      'Certificate Reviewed',
      `"${cert.title}" received status: ${cert.verificationStatus}.`,
      'certificate'
    );
    dbStore.save();
    res.json({ certificate: cert, workspace: dbStore.getFullWorkspace(uid) });
  } catch (err) {
    const info = classifyGeminiError(err);
    res.status(info.status).json({ error: info.message, code: info.code });
  }
});

app.delete('/api/certificates/:certId', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const state = dbStore.getState();
  state.certificates[uid] = (state.certificates[uid] || []).filter((c) => c.id !== req.params.certId);
  dbStore.save();
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

app.post('/api/github/analyze', requireAuth, async (req, res) => {
  try {
    const uid = (req as express.Request & { uid: string }).uid;
    const { repoUrl } = req.body as { repoUrl?: string };
    if (!repoUrl?.trim()) {
      res.status(400).json({ error: 'Please enter a public GitHub repository URL.' });
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(repoUrl.trim());
    } catch {
      res.status(400).json({ error: 'Invalid URL format. Example: https://github.com/owner/repository' });
      return;
    }
    if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'github.com') {
      res.status(400).json({ error: 'Only public https://github.com/<owner>/<repo> URLs are permitted.' });
      return;
    }
    const segs = parsedUrl.pathname.split('/').filter(Boolean);
    if (segs.length < 2 || !/^[a-zA-Z0-9_.-]+$/.test(segs[0]) || !/^[a-zA-Z0-9_.-]+$/.test(segs[1])) {
      res.status(400).json({ error: 'URL must specify both owner and repository name.' });
      return;
    }
    const owner = segs[0];
    const repo = segs[1].replace(/\.git$/, '');

    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'SkillTwin-Career-Platform',
    };
    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    const repoRes = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, { headers });
    if (repoRes.status === 404) {
      res.status(404).json({ error: 'Public GitHub repository not found (it may be private or misspelled).' });
      return;
    }
    if (!repoRes.ok) {
      res.status(repoRes.status).json({ error: `GitHub API returned status ${repoRes.status}. Try again later.` });
      return;
    }

    const repoJson = (await repoRes.json()) as {
      full_name?: string;
      description?: string;
      stargazers_count?: number;
      private?: boolean;
    };
    if (repoJson.private) {
      res.status(403).json({ error: 'Repository is private. SkillTwin can only verify publicly accessible repositories.' });
      return;
    }

    const [langRes, readmeRes, contentsRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/languages`, { headers }),
      fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`, { headers }),
      fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents`, { headers }),
    ]);

    const languages = langRes.ok ? ((await langRes.json()) as Record<string, number>) : {};
    let readmeSnippet = '';
    let hasReadme = false;
    if (readmeRes.ok) {
      const readmeJson = (await readmeRes.json()) as { content?: string; encoding?: string };
      if (readmeJson.content && readmeJson.encoding === 'base64') {
        readmeSnippet = Buffer.from(readmeJson.content, 'base64').toString('utf-8');
        hasReadme = true;
      }
    }
    const rootFiles: string[] = [];
    if (contentsRes.ok) {
      const contentsJson = (await contentsRes.json()) as Array<{ name?: string }>;
      if (Array.isArray(contentsJson)) {
        for (const item of contentsJson.slice(0, 30)) {
          if (item.name) rootFiles.push(item.name);
        }
      }
    }

    const aiAnalysis = await analyzeGitHubRepoWithGemini({
      repoUrl: `https://github.com/${owner}/${repo}`,
      repoMeta: {
        fullName: repoJson.full_name || `${owner}/${repo}`,
        description: repoJson.description || '',
        stars: repoJson.stargazers_count || 0,
        languages,
        readmeSnippet,
        rootFiles,
      },
    });

    const now = new Date().toISOString();
    const record = {
      id: `gh-${Date.now()}`,
      userId: uid,
      repoUrl: `https://github.com/${owner}/${repo}`,
      repoName: repo,
      owner,
      verificationStatus: aiAnalysis.verificationStatus,
      detectedSkills: aiAnalysis.detectedSkills,
      languages,
      stars: repoJson.stargazers_count || 0,
      hasReadme,
      analysisSummary: aiAnalysis.analysisSummary,
      supportedExplanation: aiAnalysis.supportedExplanation,
      createdAt: now,
      updatedAt: now,
    };

    const state = dbStore.getState();
    const list = state.githubRepositories[uid] || [];
    list.unshift(record);
    state.githubRepositories[uid] = list;

    if (aiAnalysis.verificationStatus === 'Verified by available source') {
      for (const sk of aiAnalysis.detectedSkills) {
        upsertUserSkill(uid, sk, 'verified-evidence', 76);
      }
    }

    updateCareerTwin(uid, {
      action: 'GitHub Repository Analyzed',
      detail: `Analyzed ${owner}/${repo} (${aiAnalysis.verificationStatus})`,
      impactScoreDelta: 7,
      evidenceType: aiAnalysis.verificationStatus === 'Verified by available source' ? 'verified-evidence' : 'ai-extracted',
    });
    addNotification(
      uid,
      'GitHub Repository Reviewed',
      `${owner}/${repo} analyzed: ${aiAnalysis.detectedSkills.slice(0, 4).join(', ') || 'See report'}.`,
      'certificate'
    );
    dbStore.save();
    res.json({ repository: record, workspace: dbStore.getFullWorkspace(uid) });
  } catch (err) {
    const info = classifyGeminiError(err);
    res.status(info.status).json({ error: info.message, code: info.code });
  }
});

// ---------- LEARNING ROADMAP & MONITOR ----------

app.post('/api/roadmap/generate', requireAuth, async (req, res) => {
  try {
    const uid = (req as express.Request & { uid: string }).uid;
    const state = dbStore.getState();
    const user = state.users[uid];
    const { targetGoal } = req.body as { targetGoal?: string };

    const accountType = user.accountType === 'professional' ? 'professional' : 'student';
    const studentProf = state.studentProfiles[uid];
    const proProf = state.professionalProfiles[uid];
    const goal =
      targetGoal?.trim() ||
      (accountType === 'student' ? studentProf?.careerGoal : proProf?.desiredJobRole) ||
      (accountType === 'student' ? 'Software Engineering Intern' : 'Senior Software Engineer');

    const bg =
      accountType === 'student'
        ? `${studentProf?.educationType || 'Undergraduate'} at ${studentProf?.institution || 'University'}, ${studentProf?.specialization || ''}`
        : `${proProf?.currentDesignation || 'Professional'} with ${proProf?.yearsExperience ?? 0} years of experience in ${proProf?.industry || 'Tech'}`;

    const stages = await generateLearningRoadmapWithGemini({
      accountType,
      targetGoal: goal,
      currentSkills: state.skills[uid] || [],
      educationOrExperience: bg,
    });

    const now = new Date().toISOString();
    const roadmapId = `rm-${Date.now()}`;
    const roadmap = {
      id: roadmapId,
      userId: uid,
      targetGoal: goal,
      stages,
      createdAt: now,
      updatedAt: now,
    };

    const existingRoadmaps = state.learningRoadmaps[uid] || [];
    existingRoadmaps.unshift(roadmap);
    state.learningRoadmaps[uid] = existingRoadmaps.slice(0, 5);

    const newTasks = stages.map((st, idx) => ({
      id: `task-${Date.now()}-${idx}`,
      userId: uid,
      roadmapId,
      skillName: st.skillToLearn,
      stage: st.stage,
      title: st.practicalTask,
      resourceTitle: st.recommendedResourceTitle,
      resourceUrl: st.recommendedResourceUrl,
      estimatedDuration: st.estimatedDuration,
      status: 'not_started' as const,
      notes: '',
      evidenceSummary: '',
      createdAt: now,
      updatedAt: now,
    }));

    const allTasks = [...newTasks, ...(state.learningTasks[uid] || [])].slice(0, 30);
    state.learningTasks[uid] = allTasks;

    const completedCount = allTasks.filter((t) => t.status === 'completed').length;
    state.learningProgress[uid] = {
      userId: uid,
      completedTasksCount: completedCount,
      totalTasksCount: allTasks.length,
      completedHours: state.learningProgress[uid]?.completedHours || 0,
      lastActiveTopic: stages[0]?.skillToLearn || goal,
      updatedAt: now,
    };

    updateCareerTwin(uid, {
      action: 'Learning Roadmap Generated',
      detail: `Created ${stages.length}-step roadmap for "${goal}"`,
      impactScoreDelta: 2,
      evidenceType: 'ai-extracted',
    });
    addNotification(uid, 'Learning Roadmap Updated', `Personalized ${stages.length}-step roadmap generated for ${goal}.`, 'roadmap');
    dbStore.save();
    res.json({ roadmap, workspace: dbStore.getFullWorkspace(uid) });
  } catch (err) {
    const info = classifyGeminiError(err);
    res.status(info.status).json({ error: info.message, code: info.code });
  }
});

app.patch('/api/learning/tasks/:taskId', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const state = dbStore.getState();
  const tasks = state.learningTasks[uid] || [];
  const task = tasks.find((t) => t.id === req.params.taskId);
  if (!task) {
    res.status(404).json({ error: 'Learning task not found.' });
    return;
  }

  const { status, notes, evidenceSummary } = req.body as {
    status?: 'not_started' | 'in_progress' | 'completed';
    notes?: string;
    evidenceSummary?: string;
  };
  const wasCompleted = task.status === 'completed';
  const now = new Date().toISOString();

  if (status && ['not_started', 'in_progress', 'completed'].includes(status)) {
    task.status = status;
  }
  if (typeof notes === 'string') task.notes = notes.slice(0, 2000);
  if (typeof evidenceSummary === 'string') task.evidenceSummary = evidenceSummary.slice(0, 1000);
  task.updatedAt = now;

  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const prevHours = state.learningProgress[uid]?.completedHours || 0;
  let addedHours = 0;
  if (!wasCompleted && task.status === 'completed') {
    const match = task.estimatedDuration.match(/(\d+)/);
    addedHours = match ? Math.min(20, parseInt(match[1], 10)) : 4;
    // Update Career Twin skill if task completed with evidence or confirmation
    upsertUserSkill(uid, task.skillName, task.evidenceSummary ? 'verified-evidence' : 'user-entered', 72);
    updateCareerTwin(uid, {
      action: 'Learning Task Completed',
      detail: `Completed "${task.skillName}" (${task.stage} stage)`,
      impactScoreDelta: 4,
      evidenceType: task.evidenceSummary ? 'verified-evidence' : 'user-entered',
    });
    addNotification(uid, 'Learning Task Completed', `Great work completing "${task.skillName}". Your Career Twin has been updated.`, 'learning');
  }

  state.learningProgress[uid] = {
    userId: uid,
    completedTasksCount: completedTasks.length,
    totalTasksCount: tasks.length,
    completedHours: prevHours + addedHours,
    lastActiveTopic: task.skillName,
    updatedAt: now,
  };

  dbStore.save();
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

app.post('/api/learning/monitor', requireAuth, async (req, res) => {
  try {
    const uid = (req as express.Request & { uid: string }).uid;
    const state = dbStore.getState();
    const user = state.users[uid];
    const tasks = state.learningTasks[uid] || [];
    const completed = tasks.filter((t) => t.status === 'completed').map((t) => `${t.skillName} (${t.stage})`);
    const incomplete = tasks.filter((t) => t.status !== 'completed').map((t) => `${t.skillName} (${t.stage})`);
    const goal =
      state.studentProfiles[uid]?.careerGoal ||
      state.professionalProfiles[uid]?.desiredJobRole ||
      'Software Engineering';

    const advice = await generateLearningMonitorAdvice({
      userName: user.fullName,
      careerGoal: goal,
      completedCount: completed.length,
      totalCount: tasks.length,
      incompleteTasks: incomplete,
      completedTasks: completed,
      skills: state.skills[uid] || [],
    });
    res.json({ advice });
  } catch (err) {
    const info = classifyGeminiError(err);
    res.status(info.status).json({ error: info.message, code: info.code });
  }
});

// ---------- STUDENT INTERNSHIPS & APPLICATIONS ----------

app.get('/api/internships', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const state = dbStore.getState();
  const userSkills = state.skills[uid] || [];
  const feeFilter = String(req.query.fee || 'all'); // all | no | yes
  const stipendFilter = String(req.query.stipend || 'all'); // all | no | yes
  const workMode = String(req.query.workMode || 'all');
  const q = String(req.query.q || '').trim().toLowerCase();

  const evaluated = CURATED_INTERNSHIPS.map((intern) => {
    const match = evaluateInternshipEligibility(intern, userSkills);
    return { ...intern, ...match };
  }).filter((item) => {
    if (feeFilter === 'no' && item.hasApplicationFee) return false;
    if (feeFilter === 'yes' && !item.hasApplicationFee) return false;
    if (stipendFilter === 'no' && item.hasStipend) return false;
    if (stipendFilter === 'yes' && !item.hasStipend) return false;
    if (workMode !== 'all' && item.workMode.toLowerCase() !== workMode.toLowerCase()) return false;
    if (
      q &&
      !item.title.toLowerCase().includes(q) &&
      !item.company.toLowerCase().includes(q) &&
      !item.requiredSkills.some((s) => s.toLowerCase().includes(q))
    ) {
      return false;
    }
    return true;
  });

  res.json({ internships: evaluated });
});

app.post('/api/applications', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const { internshipId, title, company, status, matchPercentage, resumeVersion, applicationLink } = req.body as {
    internshipId?: string;
    title?: string;
    company?: string;
    status?: ApplicationStatus;
    matchPercentage?: number;
    resumeVersion?: string;
    applicationLink?: string;
  };
  if (!internshipId || !title || !company) {
    res.status(400).json({ error: 'Internship details are required.' });
    return;
  }
  const allowedStatuses: ApplicationStatus[] = ['Saved', 'Ready to Apply', 'Applied', 'In Review', 'Interview', 'Selected', 'Rejected', 'Withdrawn'];
  const cleanStatus: ApplicationStatus = status && allowedStatuses.includes(status) ? status : 'Saved';
  const state = dbStore.getState();
  const apps = state.internshipApplications[uid] || [];
  const now = new Date().toISOString();
  const existing = apps.find((a) => a.internshipId === internshipId);
  if (existing) {
    existing.status = cleanStatus;
    if (resumeVersion) existing.resumeVersion = resumeVersion;
    if (typeof matchPercentage === 'number') existing.matchPercentage = matchPercentage;
    existing.updatedAt = now;
  } else {
    apps.unshift({
      id: `app-${Date.now()}`,
      userId: uid,
      internshipId,
      title,
      company,
      status: cleanStatus,
      matchPercentage: typeof matchPercentage === 'number' ? matchPercentage : 0,
      resumeVersion: resumeVersion || 'Default Student Profile',
      applicationLink: applicationLink || '',
      createdAt: now,
      updatedAt: now,
    });
  }
  state.internshipApplications[uid] = apps;
  addNotification(uid, 'Application Status Updated', `${title} at ${company} marked as "${cleanStatus}".`, 'application');
  dbStore.save();
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

// ---------- PROFESSIONAL RESUME INTELLIGENCE ----------

app.post('/api/resumes/analyze', requireAuth, upload.single('file'), async (req, res) => {
  try {
    const uid = (req as express.Request & { uid: string }).uid;
    const state = dbStore.getState();
    const user = state.users[uid];
    if (!user.aiConsentAccepted && req.body.consentConfirmed !== 'true') {
      res.status(400).json({ error: 'Please confirm AI resume processing consent first.' });
      return;
    }
    if (req.body.consentConfirmed === 'true') user.aiConsentAccepted = true;

    const targetRole = String(req.body.targetRole || state.professionalProfiles[uid]?.desiredJobRole || 'Software Engineer').trim();
    const file = req.file;
    const pastedText = typeof req.body.resumeText === 'string' ? req.body.resumeText.trim() : '';
    if (!file && !pastedText) {
      res.status(400).json({ error: 'Upload a PDF/DOCX/TXT resume or paste resume content.' });
      return;
    }

    let rawText = pastedText;
    let base64Data: string | undefined;
    let mimeType = 'text/plain';
    const fileName = file ? file.originalname : 'Pasted_Resume.txt';

    if (file) {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!['.pdf', '.docx', '.txt'].includes(ext)) {
        res.status(400).json({ error: 'Unsupported resume format. Upload PDF, DOCX, or TXT.' });
        return;
      }
      if (ext === '.docx') {
        const parsed = await mammoth.extractRawText({ buffer: file.buffer });
        rawText = parsed.value;
        mimeType = 'text/plain';
      } else if (ext === '.txt') {
        rawText = file.buffer.toString('utf-8');
        mimeType = 'text/plain';
      } else {
        base64Data = file.buffer.toString('base64');
        mimeType = 'application/pdf';
      }
    }

    const { extracted, analysis } = await extractAndAnalyzeResumeWithGemini({
      fileName,
      mimeType,
      base64Data,
      rawText,
      targetRole,
    });

    const now = new Date().toISOString();
    const resumeId = `res-${Date.now()}`;
    const resumeRecord: ResumeRecord = {
      id: resumeId,
      userId: uid,
      versionName: String(req.body.versionName || `${targetRole.replace(/\s+/g, '_')}_v1`),
      fileName,
      rawText: rawText || JSON.stringify(extracted),
      extractedData: extracted,
      targetRole,
      createdAt: now,
      updatedAt: now,
    };

    const fullAnalysis = {
      id: `ra-${Date.now()}`,
      userId: uid,
      resumeId,
      ...analysis,
      createdAt: now,
      updatedAt: now,
    };

    const resumes = state.resumes[uid] || [];
    resumes.unshift(resumeRecord);
    state.resumes[uid] = resumes;

    const analyses = state.resumeAnalyses[uid] || [];
    analyses.unshift(fullAnalysis);
    state.resumeAnalyses[uid] = analyses;

    updateCareerTwin(uid, {
      action: 'Resume Analyzed',
      detail: `Analyzed "${fileName}" — Completeness: ${fullAnalysis.completenessScore}%, Role Match (${targetRole}): ${fullAnalysis.compatibilityScore}%`,
      impactScoreDelta: 5,
      evidenceType: 'ai-extracted',
    });
    addNotification(
      uid,
      'Resume Intelligence Report Ready',
      `Completeness: ${fullAnalysis.completenessScore}% | ${targetRole} Compatibility: ${fullAnalysis.compatibilityScore}%`,
      'profile'
    );
    dbStore.save();
    res.json({ resume: resumeRecord, analysis: fullAnalysis, workspace: dbStore.getFullWorkspace(uid) });
  } catch (err) {
    const info = classifyGeminiError(err);
    res.status(info.status).json({ error: info.message, code: info.code });
  }
});

app.put('/api/resumes/:resumeId', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const state = dbStore.getState();
  const resumes = state.resumes[uid] || [];
  const resume = resumes.find((r) => r.id === req.params.resumeId);
  if (!resume) {
    res.status(404).json({ error: 'Resume not found.' });
    return;
  }
  const { extractedData, syncToProfile } = req.body as { extractedData?: ExtractedResumeData; syncToProfile?: boolean };
  if (!extractedData) {
    res.status(400).json({ error: 'Updated resume data is required.' });
    return;
  }

  const now = new Date().toISOString();
  resume.extractedData = extractedData;
  resume.updatedAt = now;

  // Recompute transparent scores on existing analysis without discarding user edits
  const analyses = state.resumeAnalyses[uid] || [];
  const existingAnalysis = analyses.find((a) => a.resumeId === resume.id);
  if (existingAnalysis) {
    const recomputed = computeExplainableResumeScores({
      extracted: extractedData,
      targetRole: existingAnalysis.targetRole,
      matchedSkills: existingAnalysis.matchedSkills,
      missingMandatorySkills: existingAnalysis.missingMandatorySkills,
      missingOptionalSkills: existingAnalysis.missingOptionalSkills,
      gaps: existingAnalysis.gaps,
      improvements: existingAnalysis.improvements,
      keywordSuggestions: existingAnalysis.keywordSuggestions,
      formattingRecommendations: existingAnalysis.formattingRecommendations,
      reportSummary: existingAnalysis.reportSummary,
    });
    Object.assign(existingAnalysis, recomputed, { updatedAt: now });
  }

  if (syncToProfile) {
    for (const sk of extractedData.skills) {
      upsertUserSkill(uid, sk, 'user-entered', 75);
    }
    if (state.professionalProfiles[uid]) {
      state.professionalProfiles[uid].yearsExperience = extractedData.totalExperienceYears;
      state.professionalProfiles[uid].updatedAt = now;
    }
  }

  updateCareerTwin(uid, {
    action: 'Resume Manually Refined',
    detail: `Confirmed edits to "${resume.versionName}"`,
    impactScoreDelta: 2,
    evidenceType: 'user-entered',
  });
  dbStore.save();
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

app.post('/api/resumes/:resumeId/apply-improvement', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const state = dbStore.getState();
  const resume = (state.resumes[uid] || []).find((r) => r.id === req.params.resumeId);
  const analysis = (state.resumeAnalyses[uid] || []).find((a) => a.resumeId === req.params.resumeId);
  const { improvementId } = req.body as { improvementId?: string };
  if (!resume || !analysis || !improvementId) {
    res.status(404).json({ error: 'Resume improvement suggestion not found.' });
    return;
  }
  const imp = analysis.improvements.find((i) => i.id === improvementId);
  if (!imp) {
    res.status(404).json({ error: 'Improvement item not found.' });
    return;
  }
  imp.applied = true;
  if (imp.section.toLowerCase().includes('summary')) {
    resume.extractedData.summary = imp.suggestedText;
  }
  resume.updatedAt = new Date().toISOString();
  updateCareerTwin(uid, {
    action: 'Resume Improvement Confirmed',
    detail: `Applied user-approved wording update to ${imp.section}`,
    impactScoreDelta: 2,
    evidenceType: 'user-entered',
  });
  dbStore.save();
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

// ---------- PROFESSIONAL REAL-TIME JOBS & MARKETPLACE ----------

app.get('/api/jobs/discover', requireAuth, async (req, res) => {
  try {
    const uid = (req as express.Request & { uid: string }).uid;
    const state = dbStore.getState();
    const userSkills = state.skills[uid] || [];
    const proProf = state.professionalProfiles[uid];
    const yearsExp = proProf?.yearsExperience ?? 0;

    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const locationFilter = typeof req.query.location === 'string' ? req.query.location.trim().toLowerCase() : '';
    const workModeFilter = typeof req.query.workMode === 'string' ? req.query.workMode.trim().toLowerCase() : 'all';
    const maxExpFilter = typeof req.query.maxExp === 'string' && req.query.maxExp ? parseFloat(req.query.maxExp) : null;

    const feed = await getRealTimeJobs(q || undefined);

    const filterAndScore = (list: typeof feed.listings) =>
      list
        .map((job) => ({
          ...job,
          ...scoreJobAgainstProfile(job, userSkills, yearsExp, proProf?.workModePreference),
        }))
        .filter((job) => {
          if (locationFilter && !job.location.toLowerCase().includes(locationFilter)) return false;
          if (workModeFilter !== 'all' && job.workMode.toLowerCase() !== workModeFilter) return false;
          if (maxExpFilter !== null && !Number.isNaN(maxExpFilter) && job.experienceRequiredYears > maxExpFilter) return false;
          if (
            q &&
            !job.title.toLowerCase().includes(q.toLowerCase()) &&
            !job.company.toLowerCase().includes(q.toLowerCase()) &&
            !job.requiredSkills.some((s) => s.toLowerCase().includes(q.toLowerCase()))
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.compatibilityScore - a.compatibilityScore);

    res.json({
      liveAvailable: feed.liveAvailable,
      listings: filterAndScore(feed.listings),
      demoListings: filterAndScore(feed.demoListings),
      sourcesStatus: feed.sourcesStatus,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to fetch job listings' });
  }
});

app.get('/api/jobs/marketplace', requireAuth, async (req, res) => {
  try {
    const uid = (req as express.Request & { uid: string }).uid;
    const state = dbStore.getState();
    const userSkills = state.skills[uid] || [];
    const proProf = state.professionalProfiles[uid];
    const yearsExp = proProf?.yearsExperience ?? 0;

    const feed = await getRealTimeJobs();
    const sourceList = feed.liveAvailable ? feed.listings : feed.demoListings;

    const scored = sourceList.map((job) => ({
      ...job,
      ...scoreJobAgainstProfile(job, userSkills, yearsExp, proProf?.workModePreference),
    }));

    const matchingCurrentSkills = scored
      .filter((j) => j.compatibilityScore >= 60 || j.missingSkills.length <= 1)
      .sort((a, b) => b.compatibilityScore - a.compatibilityScore)
      .slice(0, 15);

    const potentialFutureOpportunities = scored
      .filter((j) => j.missingSkills.length >= 1 && j.compatibilityScore < 85)
      .sort((a, b) => b.compatibilityScore - a.compatibilityScore)
      .slice(0, 15)
      .map((j) => ({
        ...j,
        gapExplanation: `You currently match ${j.matchedSkills.length} required skill(s). Closing ${j.missingSkills.slice(0, 3).join(', ')} increases your alignment with this role's stated stack.`,
        recommendedResources: j.missingSkills.slice(0, 3).map((sk) => ({
          skill: sk,
          courseTitle: `${sk} Hands-On Learning Path (Free)`,
          url: `https://www.youtube.com/results?search_query=${encodeURIComponent(sk + ' full course tutorial')}`,
        })),
      }));

    res.json({
      liveAvailable: feed.liveAvailable,
      matchingCurrentSkills,
      potentialFutureOpportunities,
      sourcesStatus: feed.sourcesStatus,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load job marketplace' });
  }
});

app.post('/api/jobs/matches', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const { externalJobId, title, company, source, compatibilityScore, status } = req.body as {
    externalJobId?: string;
    title?: string;
    company?: string;
    source?: string;
    compatibilityScore?: number;
    status?: 'Saved' | 'Ready' | 'Applied';
  };
  if (!externalJobId || !title || !company) {
    res.status(400).json({ error: 'Job details required.' });
    return;
  }
  const state = dbStore.getState();
  const matches = state.jobMatches[uid] || [];
  const now = new Date().toISOString();
  const existing = matches.find((m) => m.externalJobId === externalJobId);
  if (existing) {
    existing.status = status || existing.status;
    existing.updatedAt = now;
  } else {
    matches.unshift({
      id: `jm-${Date.now()}`,
      userId: uid,
      externalJobId,
      title,
      company,
      source: source || 'Live Job API',
      compatibilityScore: compatibilityScore || 0,
      status: status || 'Saved',
      createdAt: now,
      updatedAt: now,
    });
  }
  state.jobMatches[uid] = matches;
  dbStore.save();
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

// ---------- WEBSITE-BOUND CHATBOT & NOTIFICATIONS ----------

app.post('/api/chat', requireAuth, async (req, res) => {
  try {
    const uid = (req as express.Request & { uid: string }).uid;
    const { message, currentPage } = req.body as { message?: string; currentPage?: string };
    if (!message?.trim()) {
      res.status(400).json({ error: 'Please type a message.' });
      return;
    }

    const state = dbStore.getState();
    const user = state.users[uid];
    const accountType = user.accountType === 'professional' ? 'professional' : 'student';
    const skills = (state.skills[uid] || []).map((s) => `${s.name} (${s.proficiency}%, ${s.source})`).join(', ');
    const certs = (state.certificates[uid] || []).map((c) => `${c.title} [${c.verificationStatus}]`).join('; ');
    const latestAnalysis = (state.resumeAnalyses[uid] || [])[0];
    const progress = state.learningProgress[uid];

    const profileContextSummary =
      accountType === 'student'
        ? `Name: ${user.fullName}
Education: ${state.studentProfiles[uid]?.educationType || 'Not set'} at ${state.studentProfiles[uid]?.institution || 'Not set'}
Career Goal: ${state.studentProfiles[uid]?.careerGoal || 'Not set'}
Tracked Skills: ${skills || 'None yet'}
Certificates: ${certs || 'None yet'}
GitHub Repos: ${(state.githubRepositories[uid] || []).map((g) => `${g.repoName} [${g.verificationStatus}]`).join('; ') || 'None yet'}
Learning Progress: ${progress?.completedTasksCount || 0}/${progress?.totalTasksCount || 0} tasks completed
Career Twin Readiness: ${state.careerTwins[uid]?.readinessScore || 0}%`
        : `Name: ${user.fullName}
Designation: ${state.professionalProfiles[uid]?.currentDesignation || 'Not set'} (${state.professionalProfiles[uid]?.yearsExperience ?? 0} yrs)
Desired Role: ${state.professionalProfiles[uid]?.desiredJobRole || 'Not set'}
Tracked Skills: ${skills || 'None yet'}
Latest Resume Analysis: ${
            latestAnalysis
              ? `Completeness ${latestAnalysis.completenessScore}%, Compatibility (${latestAnalysis.targetRole}) ${latestAnalysis.compatibilityScore}%, Missing Mandatory: ${latestAnalysis.missingMandatorySkills.join(', ') || 'None'}`
              : 'No resume analyzed yet'
          }
Certificates: ${certs || 'None yet'}
Career Twin Readiness: ${state.careerTwins[uid]?.readinessScore || 0}%`;

    const history = state.conversations[uid] || [];
    const aiResp = await chatWithSkillTwinAssistant({
      accountType,
      userName: user.fullName,
      currentPage: currentPage || 'Overview',
      profileContextSummary,
      history: history.map((m) => ({ role: m.role, content: m.content })),
      userMessage: message.trim(),
    });

    const now = new Date().toISOString();
    const updated = [
      ...history,
      { id: `msg-${Date.now()}-u`, role: 'user' as const, content: message.trim(), timestamp: now },
      {
        id: `msg-${Date.now()}-a`,
        role: 'assistant' as const,
        content: aiResp.reply,
        timestamp: now,
        suggestedFollowUps: aiResp.suggestedFollowUps,
      },
    ].slice(-40);
    state.conversations[uid] = updated;
    dbStore.save();
    res.json({ messages: updated });
  } catch (err) {
    const info = classifyGeminiError(err);
    res.status(info.status).json({ error: info.message, code: info.code });
  }
});

app.delete('/api/chat', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const state = dbStore.getState();
  state.conversations[uid] = [];
  dbStore.save();
  res.json({ messages: [] });
});

app.post('/api/notifications/read-all', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const state = dbStore.getState();
  for (const n of state.notifications[uid] || []) {
    n.read = true;
  }
  dbStore.save();
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

app.patch('/api/notifications/:notifId/read', requireAuth, (req, res) => {
  const uid = (req as express.Request & { uid: string }).uid;
  const state = dbStore.getState();
  const notif = (state.notifications[uid] || []).find((n) => n.id === req.params.notifId);
  if (notif) notif.read = true;
  dbStore.save();
  res.json({ workspace: dbStore.getFullWorkspace(uid) });
});

// Integration configuration guide metadata (never exposes secret values)
app.get('/api/integrations/status', (_req, res) => {
  res.json({
    integrations: [
      {
        name: 'Gemini AI (@google/genai)',
        purpose: 'Certificate analysis, GitHub repo evidence review, resume extraction, roadmaps, learning monitor, and SkillTwin AI Assistant.',
        apiKeyRequired: true,
        whereToEnter: 'AI Studio Settings > Secrets (GEMINI_API_KEY)',
        freeTier: true,
        limitations: 'Free-tier rate limits apply (requests/minute & daily quota). Displays clear quota alert if reached.',
        worksWithoutConfig: false,
        configured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      },
      {
        name: 'Firebase Auth & Cloud Firestore',
        purpose: 'Google Sign-In authentication and persistent cloud Firestore database on the Spark free plan.',
        apiKeyRequired: false,
        whereToEnter: 'Pre-provisioned in firebase-applet-config.json (Spark plan)',
        freeTier: true,
        limitations: 'Spark free tier: 50k reads/day, 20k-40k writes/day. Email/Password & Phone SMS require enabling in Firebase Console (SMS uses Blaze beyond free quota; SkillTwin provides free OTP fallback).',
        worksWithoutConfig: true,
        configured: Boolean(firebaseConfig.projectId),
      },
      {
        name: 'Remotive & Arbeitnow Public Job APIs',
        purpose: 'Live real-time technology & remote job listings for Discover Jobs and Personalized Job Marketplace.',
        apiKeyRequired: false,
        whereToEnter: 'No key required (public endpoints)',
        freeTier: true,
        limitations: 'Subject to public API rate limits; cached politely on server for 10 minutes.',
        worksWithoutConfig: true,
        configured: true,
      },
      {
        name: 'Adzuna Job Search API (Optional)',
        purpose: 'Additional regional job listings with salary ranges.',
        apiKeyRequired: true,
        whereToEnter: 'Server environment variables ADZUNA_APP_ID and ADZUNA_APP_KEY',
        freeTier: true,
        limitations: 'Free developer tier has monthly call caps; Discover Jobs works via Remotive & Arbeitnow without it.',
        worksWithoutConfig: true,
        configured: Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY),
      },
      {
        name: 'GitHub REST API (Public Repos)',
        purpose: 'Live inspection of public repository metadata, languages, file structure, and README.',
        apiKeyRequired: false,
        whereToEnter: 'Optional GITHUB_TOKEN in server environment for higher rate limits',
        freeTier: true,
        limitations: '60 unauthenticated requests/hour per IP for public repositories only.',
        worksWithoutConfig: true,
        configured: true,
      },
    ],
  });
});

// Global Multer / Express error handler
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File exceeds the 5 MB upload limit.' : err.message });
    return;
  }
  res.status(500).json({ error: err instanceof Error ? err.message : 'Unexpected server error' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SkillTwin server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
