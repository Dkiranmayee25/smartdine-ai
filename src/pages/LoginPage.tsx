import React, { useState, useEffect } from 'react';
import { LogIn, Sparkles, ShieldCheck, AlertCircle, Check, ArrowLeft, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../api/client.js';
import { User } from '../types/index.js';

interface LoginPageProps {
  onSuccess: (user?: User) => void;
  onNavigateToRegister: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onSuccess, onNavigateToRegister }) => {
  const { login, guestLogin, loginWithGoogle, verifyOtp, sessionExpired, clearSessionExpired } = useAuth();
  const isDev = import.meta.env.DEV;
  const [allowDemoLogin, setAllowDemoLogin] = useState(false);

  useEffect(() => {
    if (isDev) {
      api.getAuthConfig().then((cfg) => {
        setAllowDemoLogin(Boolean(cfg?.allowDemoLogin));
      }).catch(() => {
        setAllowDemoLogin(false);
      });
    }
  }, [isDev]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Two-Factor Authentication state
  const [requires2FA, setRequires2FA] = useState(false);
  const [twoFactorTargetId, setTwoFactorTargetId] = useState('');
  const [otpCode, setOtpCode] = useState('');

  // Forgot password mode
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotDone, setForgotDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await login(email, password, rememberMe);
      if (res && res.requires2FA) {
        setRequires2FA(true);
        setTwoFactorTargetId(res.userId || '');
        setSuccessMsg('Two-factor verification code dispatched to your email.');
        return;
      }
      onSuccess(res?.user);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Login failed. Please check credentials.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const verifiedUser = await verifyOtp(otpCode, twoFactorTargetId, email);
      onSuccess(verifiedUser);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Verification failed. Please check your 6-digit code.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await guestLogin();
      onSuccess();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Demo sign in failed.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const config = await api.getGoogleOAuthUrl().catch((): { enabled: boolean; authUrl?: string } => ({ enabled: false }));
      if (config.enabled && config.authUrl) {
        window.location.href = config.authUrl;
        return;
      }
      await loginWithGoogle('google_user@smartdine.ai', 'Google Diner');
      onSuccess();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google sign-in failed.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setForgotLoading(true);
    try {
      await api.forgotPassword(forgotEmail);
      setForgotDone(true);
      setSuccessMsg('If an account matches this email, a password reset link has been dispatched to your inbox.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to request reset.';
      setErrorMsg(message);
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16 space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-amber-600 mx-auto flex items-center justify-center text-white shadow-lg shadow-amber-600/30">
          <Sparkles className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white">
          {isForgotMode ? 'Reset Your Password' : 'Welcome Back'}
        </h1>
        <p className="text-xs text-[var(--fg-subtle)]">
          {isForgotMode
            ? "Enter your email address and we'll send a single-use recovery link"
            : 'Sign in to SmartDine AI to access your saved dining preferences and reservations'}
        </p>
      </div>

      <div className="p-8 rounded-3xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl space-y-5">
        {sessionExpired && (
          <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-800 text-amber-200 text-xs flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Your session expired. Please sign in again to continue.</span>
            </div>
            <button
              type="button"
              onClick={clearSessionExpired}
              className="text-[10px] text-amber-400 underline hover:text-amber-300 ml-2"
            >
              Dismiss
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-800 text-emerald-200 text-xs flex items-center space-x-2">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {requires2FA ? (
          <form onSubmit={handleOtpSubmit} className="space-y-4">
            <div className="text-center space-y-1 py-1">
              <ShieldCheck className="w-8 h-8 text-amber-500 mx-auto" />
              <h3 className="text-sm font-bold text-white">Two-Factor Authentication</h3>
              <p className="text-[11px] text-[var(--fg-subtle)]">Enter the 6-digit code sent to your registered email</p>
            </div>

            <div>
              <input
                type="text"
                required
                maxLength={6}
                pattern="[0-9]{6}"
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                className="w-full text-center tracking-[8px] font-mono font-bold text-lg px-3.5 py-3 rounded-xl bg-stone-850 border border-[var(--border)] text-white placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading || otpCode.length !== 6}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold text-xs shadow-lg shadow-orange-600/25 transition-all flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{loading ? 'Verifying Code...' : 'Verify & Continue'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRequires2FA(false);
                setOtpCode('');
                setErrorMsg(null);
              }}
              className="w-full text-center text-xs text-[var(--fg-subtle)] hover:text-fg py-1 transition-colors"
            >
              Back to Login
            </button>
          </form>
        ) : isForgotMode ? (
          <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1.5">Registered Email</label>
              <input
                type="email"
                required
                placeholder="name@example.com"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-stone-850 border border-[var(--border)] text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={forgotLoading || forgotDone}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold text-xs shadow-lg shadow-orange-600/25 transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              <span>{forgotLoading ? 'Sending Recovery Link...' : 'Send Password Reset Link'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsForgotMode(false);
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className="w-full text-center text-xs text-[var(--fg-subtle)] hover:text-white pt-2 flex items-center justify-center space-x-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </button>
          </form>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-stone-850 border border-[var(--border)] text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[var(--fg-muted)]">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotMode(true);
                      setForgotEmail(email);
                      setErrorMsg(null);
                    }}
                    className="text-[11px] text-amber-400 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-stone-850 border border-[var(--border)] text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>

              <div className="flex items-center justify-between text-xs text-[var(--fg-subtle)] pt-1">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-500 focus:ring-amber-500 bg-[var(--surface-hover)] border-[var(--border)]"
                  />
                  <span>Remember me (30 days)</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold text-xs shadow-lg shadow-orange-600/25 transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <LogIn className="w-4 h-4" />
                <span>{loading ? 'Signing in...' : 'Sign In'}</span>
              </button>
            </form>

            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[var(--border)]" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase">
                <span className="bg-[var(--surface)] px-3 text-[var(--fg-subtle)] font-semibold tracking-wider">Or</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-stone-850 hover:bg-[var(--surface-hover)] border border-[var(--border)] text-white text-xs font-semibold transition-all flex items-center justify-center space-x-2"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            {isDev && allowDemoLogin && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleDemoSignIn}
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-stone-850 hover:bg-[var(--surface-hover)] text-amber-400 text-xs font-semibold border border-amber-600/30 transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Quick Demo Sign In (Dev)</span>
                </button>
              </div>
            )}
          </>
        )}

        <p className="text-center text-xs text-[var(--fg-subtle)] pt-2">
          Don&apos;t have an account?{' '}
          <button
            onClick={onNavigateToRegister}
            className="text-amber-400 font-semibold hover:underline ml-1 cursor-pointer"
          >
            Create Account
          </button>
        </p>
      </div>
    </div>
  );
};
