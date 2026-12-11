import { useState } from 'react';
import { AlertCircle, ArrowLeft, Lock } from 'lucide-react';
import { authApi } from '../../lib/api';
import { PUBLIC_SITE_URL } from '../../lib/config';
import type { AdminUser } from '../../types';
import { AcademyLogo } from '../../components/AcademyLogo';

export function AdminLogin({ onSuccess }: { onSuccess: (admin: AdminUser) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await authApi.login(email.trim(), password);
      onSuccess(res.admin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFF8E5] px-4 py-12">
      <div className="w-full max-w-md rounded-[2rem] border-2 border-[#FFD34E] bg-[#FFFFFF] p-8 shadow-lg">
        <div className="text-center">
          <div className="flex justify-center">
            <AcademyLogo variant="login" />
          </div>
          <h1 className="font-serif-display mt-4 text-3xl font-semibold text-[#075B32]">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-xs text-[#1E3A2A]/80">
            Agilam Yoga Centre · Authorized Management Portal
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2 rounded-xl border border-red-600/35 bg-red-50 p-3.5 text-xs text-red-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-xs font-semibold uppercase tracking-wider text-[#075B32]">
              Administrator Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter administrator email"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-4 py-2.5 text-sm text-[#1E3A2A] focus:border-[#00843D] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs font-semibold uppercase tracking-wider text-[#075B32]">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter administrator password"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-4 py-2.5 text-sm text-[#1E3A2A] focus:border-[#00843D] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#00843D] px-6 py-3 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#075B32] disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            <span>{loading ? 'Signing In...' : 'Sign In Securely'}</span>
          </button>
        </form>

        <div className="mt-6 border-t border-[#FFD34E] pt-4 text-center">
          <a
            href={PUBLIC_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00843D] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Open Public Website</span>
          </a>
        </div>
      </div>
    </div>
  );
}
