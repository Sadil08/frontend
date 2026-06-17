"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { User } from '@/types';
import { getMe } from '@/services/authService';

interface AuthContextType {
  user: User | null;
  /** true until the initial /api/auth/me resolves (distinguishes "loading" from "logged out"). */
  loading: boolean;
  /** Stores the token, then loads the server-validated profile. Resolves to the user (or null). */
  login: (token: string) => Promise<User | null>;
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
    if (typeof window === 'undefined' || !localStorage.getItem('token')) {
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
      setUser(u);
      return u;
    } catch {
      // invalid/expired token → clear it; treat as logged out.
      localStorage.removeItem('token');
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    loadProfile().finally(() => setLoading(false));
  }, [loadProfile]);

  const login = useCallback(async (token: string): Promise<User | null> => {
    localStorage.setItem('token', token);
    setLoading(true);
    try {
      return await loadProfile();
    } finally {
      setLoading(false);
    }
  }, [loadProfile]);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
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
