import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { BACKEND_INTEGRATION_STATUS } from '../services/apiClient';
import { useAppStore } from '../store/useAppStore';
import { FRONTEND_CONFIG } from '../utils/env';

export const SettingsPage: React.FC = () => {
  const user = useAppStore((s) => s.user);
  const updateProfile = useAppStore((s) => s.updateProfile);

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile(name, email);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your profile, inspect frontend configuration, and view backend integration
          readiness.
        </p>
      </div>

      {/* User Profile */}
      <form onSubmit={handleSave} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-950">Profile Details</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="settings-name" className="block text-xs font-semibold text-slate-700">
              Full Name
            </label>
            <input
              id="settings-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="settings-email" className="block text-xs font-semibold text-slate-700">
              Email Address
            </label>
            <input
              id="settings-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            Save Profile
          </button>
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              Saved locally
            </span>
          )}
        </div>
      </form>

      {/* Frontend Runtime Config */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-semibold text-slate-950">
          Frontend Runtime Configuration
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Only non-secret public variables are read by the browser. Server-side secrets remain
          strictly excluded from frontend code.
        </p>

        <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <dt className="text-slate-500">VITE_API_BASE_URL</dt>
            <dd className="mt-1 font-mono font-semibold text-slate-900">
              {FRONTEND_CONFIG.apiBaseUrl}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <dt className="text-slate-500">Active Build Phase</dt>
            <dd className="mt-1 font-mono font-semibold text-slate-900">Phase 2 (UI Preview)</dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <dt className="text-slate-500">Auth Session Mode</dt>
            <dd className="mt-1 font-mono font-semibold text-slate-900">
              {user?.authMode ?? 'preview-local'}
            </dd>
          </div>
        </dl>
      </div>

      {/* Mock vs Backend Status Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-base font-semibold text-slate-950">
            Service Integration Status (Preview vs. Pending Backend)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="py-3 px-5 font-semibold">Module</th>
                <th className="py-3 px-4 font-semibold">Target Phase</th>
                <th className="py-3 px-4 font-semibold">Current State</th>
                <th className="py-3 px-5 font-semibold">Endpoint</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {BACKEND_INTEGRATION_STATUS.map((row) => (
                <tr key={row.service}>
                  <td className="py-3 px-5 font-semibold text-slate-900">{row.service}</td>
                  <td className="py-3 px-4 font-mono text-slate-600">{row.phase}</td>
                  <td className="py-3 px-4 text-slate-700">{row.status}</td>
                  <td className="py-3 px-5 font-mono text-slate-500">{row.endpoint}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
