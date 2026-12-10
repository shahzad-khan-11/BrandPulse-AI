/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import api, { cachedGet, invalidateApiCache } from '../services/api';
import { useTheme } from './ThemeContext';

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: 'user' | 'admin' | 'analyst';
  isVerified: boolean;
  username?: string;
  phoneNumber?: string;
  company?: string;
  bio?: string;
  profileImage?: string;
  lastLogin?: string;
  createdAt?: string;
  organization?: {
    _id?: string;
    name: string;
    slug: string;
  };
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  theme: 'light' | 'dark';
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, orgName?: string) => Promise<void>;
  logout: () => Promise<void>;
  toggleTheme: () => void;
  updateUser: (userData: User) => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(localStorage.getItem('token')));
  const { resolvedTheme, toggleTheme } = useTheme();

  // Verify auth on mount
  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('token');
      if (token) {
        try {
          const res = await api.get('/auth/profile');
          if (res.data.success) {
            setUser(res.data.user);
          }
        } catch {
          // Token expired or invalid
          localStorage.removeItem('token');
          localStorage.removeItem('refreshToken');
        }
      }
      setLoading(false);
    };

    initAuth();

    // Listen to global unauthorized events from API client
    const handleUnauthorized = () => {
      setUser(null);
    };

    window.addEventListener('unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('unauthorized', handleUnauthorized);
    };
  }, []);

  // Sync compact layout on mount
  useEffect(() => {
    const isCompact = localStorage.getItem('compact-layout') === 'true';
    const root = window.document.documentElement;
    if (isCompact) {
      root.classList.add('compact-layout');
    } else {
      root.classList.remove('compact-layout');
    }
  }, []);

  // Fetch settings when user changes (login or boot verified)
  useEffect(() => {
    if (user) {
      cachedGet('/settings', undefined, 15000).then(res => {
        if (res.data?.success) {
          const s = res.data.data.settings;
          // Maintain unified light theme system across sessions
          const root = window.document.documentElement;
          if (s.compactLayout) {
            root.classList.add('compact-layout');
            localStorage.setItem('compact-layout', 'true');
          } else {
            root.classList.remove('compact-layout');
            localStorage.setItem('compact-layout', 'false');
          }
          // Apply sidebar collapsed
          localStorage.setItem('sidebar-collapsed', String(s.sidebarCollapsed ?? false));
          window.dispatchEvent(new CustomEvent('sync-sidebar-collapse', { detail: s.sidebarCollapsed ?? false }));
        }
      }).catch(err => {
        console.error('Failed to load user settings on login:', err);
      });
    }
  }, [user]);

  const login = async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password }, { timeout: 55000 });
    if (res.data.success) {
      localStorage.setItem('token', res.data.accessToken);
      localStorage.setItem('refreshToken', res.data.refreshToken);
      setUser(res.data.user);
    }
  };

  const register = async (name: string, email: string, password: string, orgName?: string) => {
    const trimmedOrgName = orgName?.trim();
    const payload = {
      name,
      email,
      password,
      ...(trimmedOrgName ? { orgName: trimmedOrgName } : {}),
    };
    const res = await api.post('/auth/register', payload, { timeout: 55000 });
    if (res.data.success) {
      localStorage.setItem('token', res.data.accessToken);
      localStorage.setItem('refreshToken', res.data.refreshToken);
      setUser(res.data.user);
    }
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    try {
      if (refreshToken) {
        await api.post('/auth/logout', { token: refreshToken });
      }
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      invalidateApiCache();
      setUser(null);
    }
  };

  const updateUser = (userData: User) => {
    setUser(userData);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, theme: resolvedTheme, login, register, logout, toggleTheme, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};
