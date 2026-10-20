import React, { useState } from 'react';
import { LogIn, Sparkles, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';

interface LoginPageProps {
  onSuccess: () => void;
  onNavigateToRegister: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onSuccess, onNavigateToRegister }) => {
  const { login, guestLogin } = useAuth();
  const isDev = !import.meta.env.PROD;
  const [email, setEmail] = useState(isDev ? 'kiran413kiranmayee@gmail.com' : '');
  const [password, setPassword] = useState(isDev ? 'password123' : '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      await login(email, password);
      onSuccess();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Login failed. Please check credentials.';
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

  return (
    <div className="max-w-md mx-auto px-4 py-16 space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-amber-600 mx-auto flex items-center justify-center text-white shadow-lg shadow-amber-600/30">
          <Sparkles className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white">Welcome Back</h1>
        <p className="text-xs text-stone-400">Sign in to SmartDine AI to access your saved preferences and favourites</p>
      </div>

      <div className="p-8 rounded-3xl bg-stone-900 border border-stone-800 shadow-2xl space-y-5">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-300 mb-1.5">Email Address</label>
            <input
              type="email"
              required
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-stone-850 border border-stone-700 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-300 mb-1.5">Password</label>
            <input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-stone-850 border border-stone-700 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500 transition-colors"
            />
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

        {isDev && (
          <>
            <div className="relative border-t border-stone-800 my-4 text-center">
              <span className="bg-stone-900 px-3 text-[10px] text-stone-500 uppercase tracking-wider relative -top-2">
                Or Quick Academic Testing
              </span>
            </div>
            <button
              onClick={handleDemoSignIn}
              type="button"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-stone-800 hover:bg-stone-750 text-stone-200 font-semibold text-xs border border-stone-700 transition-colors flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>One-Click Scholar Demo Login</span>
            </button>
          </>
        )}

        <p className="text-center text-xs text-stone-400 pt-2">
          Don&apos;t have an account?{' '}
          <button
            onClick={onNavigateToRegister}
            className="text-amber-400 font-semibold hover:underline ml-1"
          >
            Create an Account
          </button>
        </p>
      </div>
    </div>
  );
};
