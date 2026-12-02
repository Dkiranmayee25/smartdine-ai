import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, UserPreferences } from '../types/index.js';
import { api } from '../api/client.js';

export interface LoginResult {
  token?: string;
  user?: User;
  requires2FA?: boolean;
  userId?: string;
  email?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  sessionExpired: boolean;
  clearSessionExpired: () => void;
  returnUrl: string | null;
  setReturnUrl: (url: string | null) => void;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<LoginResult | void>;
  verifyOtp: (code: string, userId?: string, email?: string) => Promise<User>;
  register: (name: string, email: string, password: string, rememberMe?: boolean) => Promise<{ message?: string }>;
  loginWithGoogle: (mockEmail?: string, mockName?: string) => Promise<User>;
  logout: () => Promise<void>;
  guestLogin: () => Promise<void>;
  reloadUser: () => Promise<void>;
  updatePreferences: (prefs: Partial<UserPreferences>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);
  const [returnUrl, setReturnUrl] = useState<string | null>(null);

  // Clean up any legacy localStorage token from older app versions
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('smartdine_token');
    }
  }, []);

  // Handle global 401 session expiry events dispatched by API client
  useEffect(() => {
    const handleExpired = () => {
      setUser(null);
      setSessionExpired(true);
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('smartdine:session-expired', handleExpired);
      return () => window.removeEventListener('smartdine:session-expired', handleExpired);
    }
  }, []);

  const clearSessionExpired = () => setSessionExpired(false);

  const reloadUser = useCallback(async () => {
    try {
      const currentUser = await api.getMe();
      setUser(currentUser);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reloadUser();
  }, [reloadUser]);

  const login = async (email: string, password: string, rememberMe = false) => {
    const data = await api.login(email, password, rememberMe);
    if ((data as any).requires2FA) {
      return {
        requires2FA: true,
        userId: (data as any).userId,
        email: (data as any).email
      };
    }
    setUser(data.user);
    setSessionExpired(false);
    return data;
  };

  const verifyOtp = async (code: string, userId?: string, email?: string) => {
    const data = await api.verifyOtp(code, userId, email);
    setUser(data.user);
    setSessionExpired(false);
    return data.user;
  };

  const register = async (name: string, email: string, password: string, rememberMe = false) => {
    const data = await api.register(name, email, password, rememberMe);
    setUser(data.user);
    return { message: data.message };
  };

  const loginWithGoogle = async (mockEmail?: string, mockName?: string) => {
    const data = await api.googleOAuthCallback(undefined, mockEmail, mockName);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // Network failure on logout should not prevent local cleanup
    } finally {
      setUser(null);
    }
  };

  const guestLogin = async () => {
    try {
      const data = await api.demoLogin();
      setUser(data.user);
    } catch (err) {
      console.warn('Demo login unavailable:', err);
      setUser(null);
    }
  };

  const updatePreferences = async (prefs: Partial<UserPreferences>) => {
    const updated = await api.updatePreferences(prefs);
    if (user) {
      setUser({ ...user, preferences: updated });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        sessionExpired,
        clearSessionExpired,
        returnUrl,
        setReturnUrl,
        login,
        verifyOtp,
        register,
        loginWithGoogle,
        logout,
        guestLogin,
        reloadUser,
        updatePreferences
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
