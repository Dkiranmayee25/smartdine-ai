import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserPreferences } from '../types/index.js';
import { api } from '../api/client.js';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  guestLogin: () => Promise<void>;
  updatePreferences: (prefs: Partial<UserPreferences>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => {
    return typeof window !== 'undefined' ? localStorage.getItem('smartdine_token') : null;
  });
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadUser() {
      // Do not call getMe() if there is no token (e.g. after logout or for guest visitors)
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }
      try {
        const currentUser = await api.getMe();
        setUser(currentUser);
      } catch {
        // Token invalid or revoked - clear client-side state
        if (typeof window !== 'undefined') {
          localStorage.removeItem('smartdine_token');
        }
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    loadUser();
  }, [token]);

  const login = async (email: string, password: string) => {
    const data = await api.login(email, password);
    localStorage.setItem('smartdine_token', data.token);
    setToken(data.token);
    setUser(data.user);
  };

  const register = async (name: string, email: string, password: string) => {
    const data = await api.register(name, email, password);
    localStorage.setItem('smartdine_token', data.token);
    setToken(data.token);
    setUser(data.user);
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // Network failure on logout should not prevent local cleanup
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('smartdine_token');
      }
      setToken(null);
      setUser(null);
    }
  };

  const guestLogin = async () => {
    try {
      const data = await api.demoLogin();
      localStorage.setItem('smartdine_token', data.token);
      setToken(data.token);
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
        token,
        loading,
        login,
        register,
        logout,
        guestLogin,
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
