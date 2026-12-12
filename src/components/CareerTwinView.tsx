import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { History, ShieldCheck, UserCheck } from 'lucide-react';
import type { WorkspaceData } from '../types';

interface CareerTwinViewProps {
  workspace: WorkspaceData;
  variant: 'student' | 'professional';
}

export function CareerTwinView({ workspace, variant }: CareerTwinViewProps) {
  const twin = workspace.careerTwin;
  const isPro = variant === 'professional';

  const verifiedSkills = workspace.skills.filter((s) => s.source === 'verified-evidence');
  const aiExtractedSkills = workspace.skills.filter((s) => s.source === 'ai-extracted');
  const userEnteredSkills = workspace.skills.filter((s) => s.source === 'user-entered');

  const chartData = workspace.skills.slice(0, 8).map((s) => ({
    name: s.name.length > 14 ? s.name.slice(0, 13) + '…' : s.name,
    proficiency: s.proficiency,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-display">AI Career Twin</h1>
          <p className="text-sm text-slate-600 mt-1">
            Continuously updated representation of your skills, verified evidence, learning milestones, and career readiness.
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-500">Current Readiness Index</p>
          <p className={`text-3xl font-bold font-mono tabular-nums ${isPro ? 'text-amber-700' : 'text-blue-600'}`}>
            {twin?.readinessScore ?? 25}%
          </p>
        </div>
      </div>

      {/* Twin Summary */}
      <div className={`border rounded-xl p-6 ${isPro ? 'bg-slate-900 text-slate-100 border-slate-800' : 'bg-white border-slate-200'}`}>
        <div className="flex items-center justify-between gap-4 border-b border-slate-200/15 pb-3 mb-3">
          <span className="text-sm font-semibold">Twin Snapshot</span>
          <span className="text-xs opacity-70 font-mono tabular-nums">
            Updated {twin?.updatedAt ? new Date(twin.updatedAt).toLocaleString() : 'Just now'}
          </span>
        </div>
        <p className={`text-sm leading-relaxed ${isPro ? 'text-slate-200' : 'text-slate-700'}`}>
          {twin?.summary || 'Your Career Twin updates automatically as you add skills, certificates, repositories, or resumes.'}
        </p>
      </div>

      {/* Provenance Breakdown (User-Entered vs AI-Extracted vs Verified Evidence) */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Verified by Source / Evidence
            </span>
            <span className="text-sm font-mono font-bold tabular-nums text-slate-900">{verifiedSkills.length}</span>
          </div>
          <p className="text-xs text-slate-500">Backed by public GitHub code inspection or completed evidence tasks.</p>
          <p className="text-xs text-slate-800 pt-1">
            {verifiedSkills.map((s) => s.name).join(' · ') || 'None yet — link a GitHub repo or submit task evidence'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-700 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4" />
              User-Entered Information
            </span>
            <span className="text-sm font-mono font-bold tabular-nums text-slate-900">{userEnteredSkills.length}</span>
          </div>
          <p className="text-xs text-slate-500">Directly confirmed by you in profile, skills, or resume edits.</p>
          <p className="text-xs text-slate-800 pt-1">
            {userEnteredSkills.map((s) => s.name).join(' · ') || 'None added yet'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700">AI-Extracted (Unverified)</span>
            <span className="text-sm font-mono font-bold tabular-nums text-slate-900">{aiExtractedSkills.length}</span>
          </div>
          <p className="text-xs text-slate-500">Extracted from uploaded certificates or resumes; never overwrites confirmed data.</p>
          <p className="text-xs text-slate-800 pt-1">
            {aiExtractedSkills.map((s) => s.name).join(' · ') || 'None pending'}
          </p>
        </div>
      </div>

      {/* Chart + Change History */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Skill Proficiency Profile</h2>
          {chartData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} interval={0} angle={-18} textAnchor="end" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="proficiency" fill={isPro ? '#B45309' : '#2563EB'} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-10 text-center">Add skills or analyze a certificate/resume to visualize proficiency.</p>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900 font-semibold">
            <History className="w-4 h-4 text-slate-500" />
            <h2>Change History Log</h2>
          </div>
          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {(twin?.changeHistory || []).length === 0 ? (
              <p className="text-sm text-slate-500">No evolution events recorded yet.</p>
            ) : (
              twin!.changeHistory.map((ev) => (
                <div key={ev.id} className="border-b border-slate-100 pb-3 last:border-0">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">{ev.action}</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {ev.impactScoreDelta >= 0 ? `+${ev.impactScoreDelta}` : ev.impactScoreDelta} pts
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{ev.detail}</p>
                  <p className="text-[11px] text-slate-400 mt-1 font-mono">
                    {new Date(ev.timestamp).toLocaleString()} · {ev.evidenceType}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
