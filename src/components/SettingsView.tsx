import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, KeyRound, LogOut, RotateCcw, Shield, Trash2 } from 'lucide-react';
import { apiRequest } from '../api';
import type { WorkspaceData } from '../types';
import { AVATAR_OPTIONS, AvatarBadge } from './AvatarBadge';
import { useToast } from './Toast';

interface IntegrationGuideItem {
  name: string;
  purpose: string;
  apiKeyRequired: boolean;
  whereToEnter: string;
  freeTier: boolean;
  limitations: string;
  worksWithoutConfig: boolean;
  configured: boolean;
}

interface SettingsViewProps {
  workspace: WorkspaceData;
  onWorkspaceUpdate: (ws: WorkspaceData) => void;
  onLogout: () => void;
  onAccountDeleted: () => void;
}

export function SettingsView({
  workspace,
  onWorkspaceUpdate,
  onLogout,
  onAccountDeleted,
}: SettingsViewProps) {
  const { notify } = useToast();
  const { user } = workspace;

  const [fullName, setFullName] = useState(user.fullName);
  const [avatarId, setAvatarId] = useState(user.avatarId);
  const [avatarDataUrl, setAvatarDataUrl] = useState(user.avatarDataUrl);
  const [aiConsent, setAiConsent] = useState(user.aiConsentAccepted);
  const [prefs, setPrefs] = useState(user.notificationPreferences);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [integrations, setIntegrations] = useState<IntegrationGuideItem[]>([]);

  useEffect(() => {
    apiRequest<{ integrations: IntegrationGuideItem[] }>('/api/integrations/status')
      .then((res) => setIntegrations(res.integrations))
      .catch(() => {});
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/account/settings', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          avatarId,
          avatarDataUrl,
          aiConsentAccepted: aiConsent,
          notificationPreferences: prefs,
        }),
      });
      onWorkspaceUpdate(res.workspace);
      notify('Settings and privacy preferences saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      notify('New password must be at least 8 characters.', 'error');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/api/account/settings', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      notify('Password updated successfully.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to change password.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDemo = async () => {
    setSaving(true);
    try {
      const res = await apiRequest<{ workspace: WorkspaceData }>('/api/demo/reset', { method: 'POST' });
      onWorkspaceUpdate(res.workspace);
      notify('Demo account reset to clean initial sample data.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to reset demo.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteData = async () => {
    setSaving(true);
    try {
      const res = await apiRequest<{ deleted?: boolean; reset?: boolean; workspace?: WorkspaceData }>('/api/account/data', {
        method: 'DELETE',
      });
      if (res.reset && res.workspace) {
        onWorkspaceUpdate(res.workspace);
        notify('Demo account data reset.', 'info');
        setConfirmDelete(false);
      } else {
        notify('Account and personal data deleted.', 'info');
        onAccountDeleted();
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Deletion failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-display">Settings &amp; Privacy</h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage account details, document processing consent, notifications, and free-tier integrations.
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {/* Account Info & Profile Preferences */}
      <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 pb-4">
          <AvatarBadge fullName={fullName} avatarId={avatarId} avatarDataUrl={avatarDataUrl} size="lg" />
          <div>
            <p className="text-base font-semibold text-slate-900">{user.fullName}</p>
            <p className="text-xs text-slate-500">
              Account Type: {user.accountType === 'student' ? 'Student / Intern' : 'Working Professional'} ·{' '}
              {user.email} {user.isDemo ? '· Hackathon Demo Sandbox' : ''}
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Avatar Style</label>
            <div className="flex items-center gap-2 pt-1">
              {AVATAR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setAvatarId(opt.id);
                    setAvatarDataUrl(undefined);
                  }}
                  className={`w-8 h-8 rounded-lg ${opt.bg} text-white text-xs font-semibold cursor-pointer ${
                    avatarId === opt.id && !avatarDataUrl ? `ring-2 ${opt.ring} ring-offset-2` : 'opacity-75'
                  }`}
                  title={opt.label}
                >
                  {fullName.slice(0, 2).toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">In-App Notification Preferences</h2>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            {[
              { key: 'certificates', label: 'Certificate & GitHub reviews' },
              { key: 'learning', label: 'Learning task & roadmap updates' },
              { key: 'opportunities', label: 'New matching jobs & internships' },
              { key: 'applications', label: 'Application status changes' },
            ].map((item) => (
              <label key={item.key} className="flex items-center gap-2.5 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs[item.key as keyof typeof prefs]}
                  onChange={(e) => setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))}
                  className="rounded border-slate-300"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Shield className="w-4 h-4 text-emerald-600" />
            <span>Privacy &amp; AI Document Processing Consent</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Uploaded resumes and certificates are stored strictly within your isolated user account and are never made
            publicly visible to other users. When you click Analyze, document text/content is sent over an encrypted
            server-side route to Google Gemini solely to extract structured skills and provide feedback.
          </p>
          <label className="flex items-center gap-2.5 text-sm text-slate-800 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={aiConsent}
              onChange={(e) => setAiConsent(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>I consent to server-side AI analysis of my uploaded resumes and certificates.</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>

      {/* Password Change */}
      {user.authProvider === 'password' && !user.isDemo && (
        <form onSubmit={handlePasswordChange} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
            <KeyRound className="w-4 h-4 text-slate-500" />
            <span>Change Password</span>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <input
              type="password"
              placeholder="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              required
            />
            <input
              type="password"
              placeholder="New password (8+ characters)"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              required
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-white border border-slate-300 text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Update Password
          </button>
        </form>
      )}

      {/* Integration & Configuration Guide (Section 24) */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Integration &amp; Free-Tier Configuration Guide</h2>
          <p className="text-xs text-slate-600 mt-1">
            SkillTwin operates on a ₹0 free-first architecture. Secret keys are kept strictly on the server.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-semibold">Service</th>
                <th className="py-2 pr-4 font-semibold">Purpose &amp; Limitations</th>
                <th className="py-2 pr-4 font-semibold">Where Configured</th>
                <th className="py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {integrations.map((item) => (
                <tr key={item.name}>
                  <td className="py-3 pr-4 font-medium text-slate-900 align-top">
                    {item.name}
                    <div className="text-[11px] text-slate-500 font-normal mt-0.5">
                      {item.freeTier ? 'Free tier supported' : 'Paid'} ·{' '}
                      {item.apiKeyRequired ? 'Key required' : 'No key required'}
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-slate-600 align-top max-w-xs">
                    <p>{item.purpose}</p>
                    <p className="text-[11px] text-slate-500 mt-1">{item.limitations}</p>
                  </td>
                  <td className="py-3 pr-4 font-mono text-[11px] text-slate-700 align-top">{item.whereToEnter}</td>
                  <td className="py-3 align-top whitespace-nowrap">
                    {item.configured ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Ready
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {item.worksWithoutConfig ? 'Optional' : 'Needs Key'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Demo Reset & Data Deletion */}
      <div className="bg-white border border-red-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Data Controls</h2>
        <div className="flex flex-wrap items-center gap-3">
          {user.isDemo && (
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Demo Account to Initial Sample State
            </button>
          )}

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              {user.isDemo ? 'Clear & Reset Sandbox Data' : 'Delete My Account & Data'}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDeleteData}
                disabled={saving}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 cursor-pointer"
              >
                Confirm Deletion
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-2 text-sm text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
