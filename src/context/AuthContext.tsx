"use client";

import { logout as endSession } from '@/services/authService';
import { isSignedIn, markSignedIn, markSignedOut } from '@/utils/session';
import { clearOtherAttempts } from '@/utils/paperAttemptStorage';
import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { User } from '@/types';
import { getMe } from '@/services/authService';

interface AuthContextType {
  user: User | null;
  /** true until the initial /api/auth/me resolves (distinguishes "loading" from "logged out"). */
  loading: boolean;
  /** Stores the token, then loads the server-validated profile. Resolves to the user (or null). */
  /** after the server has set the session cookie */
  login: () => Promise<User | null>;
  logout: () => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // FE-A1.1: identity comes from the server, never from a client-decoded JWT.
  const loadProfile = useCallback(async (): Promise<User | null> => {
    if (typeof window !== 'undefined') localStorage.removeItem('token'); // left by versions before AUTH-1
    if (typeof window === 'undefined' || !isSignedIn()) {
      setUser(null);
      return null;
    }
    try {
      const me = await getMe();
      const u: User = {
        id: me.id,
        role: me.role,
        email: me.email,
        name: me.name,
        schoolId: me.schoolId,
        referralCode: me.referralCode,
      };
      clearOtherAttempts(Number(u.id));
      setUser(u);
      return u;
    } catch (err) {
      // the session has ended → forget it; a network failure does not sign anyone out for good
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 401 || status === 403) markSignedOut();
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    loadProfile().finally(() => setLoading(false));
  }, [loadProfile]);

  const login = useCallback(async (): Promise<User | null> => {
    markSignedIn();
    setLoading(true);
    try {
      return await loadProfile();
    } finally {
      setLoading(false);
    }
  }, [loadProfile]);

  const logout = useCallback(() => {
    void endSession();
    clearOtherAttempts();
    markSignedOut();
    setUser(null);
  }, []);

  const refresh = useCallback(async () => {
    await loadProfile();
  }, [loadProfile]);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
};
