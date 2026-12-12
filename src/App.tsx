/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { apiRequest, setSessionToken } from './api';
import { AuthPortal } from './components/AuthPortal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { ProfessionalWorkspace } from './components/ProfessionalWorkspace';
import { StudentWorkspace } from './components/StudentWorkspace';
import { ToastProvider, useToast } from './components/Toast';
import { signOutFirebase, syncWorkspaceToFirestore } from './firebase';
import type { WorkspaceData } from './types';

function SkillTwinAppShell() {
  const { notify } = useToast();
  const [booting, setBooting] = useState(true);
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [authView, setAuthView] = useState<'landing' | 'login' | 'register'>('landing');

  useEffect(() => {
    let active = true;
    apiRequest<{ workspace: WorkspaceData | null }>('/api/auth/me')
      .then((res) => {
        if (!active) return;
        setWorkspace(res.workspace);
      })
      .catch(() => {
        if (!active) return;
        setWorkspace(null);
      })
      .finally(() => {
        if (active) setBooting(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleWorkspaceUpdate = (ws: WorkspaceData) => {
    setWorkspace(ws);
    void syncWorkspaceToFirestore(ws);
  };

  const handleQuickDemoLaunch = async (accountType: 'student' | 'professional') => {
    try {
      const res = await apiRequest<{ sessionToken: string; workspace: WorkspaceData }>('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ accountType }),
      });
      setSessionToken(res.sessionToken);
      setWorkspace(res.workspace);
      notify(
        `Opened ${accountType === 'student' ? 'Student / Intern Demo' : 'Working Professional Demo'} workspace.`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to launch demo workspace.', 'error');
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {}
    try {
      await signOutFirebase();
    } catch {}
    setSessionToken(null);
    setWorkspace(null);
    setAuthView('landing');
    notify('Signed out safely.', 'info');
  };

  const handleAccountDeleted = async () => {
    try {
      await signOutFirebase();
    } catch {}
    setSessionToken(null);
    setWorkspace(null);
    setAuthView('landing');
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-[#FAFBFD] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <p className="text-xl font-bold text-slate-900 font-display tracking-tight">SkillTwin</p>
          <p className="text-xs text-slate-500">Restoring your Career Twin session...</p>
        </div>
      </div>
    );
  }

  // Strictly route authenticated users with completed onboarding to their isolated dashboard
  if (workspace && workspace.user.accountType === 'student' && workspace.user.onboardingCompleted) {
    return (
      <StudentWorkspace
        key={workspace.user.uid}
        workspace={workspace}
        onWorkspaceUpdate={handleWorkspaceUpdate}
        onLogout={handleLogout}
        onAccountDeleted={handleAccountDeleted}
      />
    );
  }

  if (workspace && workspace.user.accountType === 'professional' && workspace.user.onboardingCompleted) {
    return (
      <ProfessionalWorkspace
        key={workspace.user.uid}
        workspace={workspace}
        onWorkspaceUpdate={handleWorkspaceUpdate}
        onLogout={handleLogout}
        onAccountDeleted={handleAccountDeleted}
      />
    );
  }

  // Account type selection or onboarding wizard for newly registered / Google-authenticated accounts
  if (workspace) {
    return (
      <AuthPortal
        key={`onboarding-${workspace.user.uid}-${workspace.user.accountType}`}
        initialMode="login"
        existingWorkspace={workspace}
        onAuthenticated={handleWorkspaceUpdate}
        onBackToLanding={handleLogout}
      />
    );
  }

  if (authView === 'login' || authView === 'register') {
    return (
      <AuthPortal
        key={`auth-${authView}`}
        initialMode={authView}
        existingWorkspace={null}
        onAuthenticated={handleWorkspaceUpdate}
        onBackToLanding={() => setAuthView('landing')}
      />
    );
  }

  return (
    <LandingPage
      onGetStarted={() => setAuthView('register')}
      onLogin={() => setAuthView('login')}
      onDemoLogin={handleQuickDemoLaunch}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <SkillTwinAppShell />
      </ToastProvider>
    </ErrorBoundary>
  );
}
