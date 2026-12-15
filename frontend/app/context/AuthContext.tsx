'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, apiFetch } from '../lib/api';

export interface User {
  id: string;
  username: string;
  email: string;
  avatar?: string | null;
  bio?: string | null;
  isOnline: boolean;
  createdAt: string;
}

interface LoginData { email: string; password: string; }
interface RegisterData extends LoginData { username: string; }
type AuthResponse = User & { accessToken: string };

interface AuthContextType {
  user: User | null;
  loading: boolean;
  sessionError: boolean;
  retrySession: () => void;
  login: (loginData: LoginData) => Promise<void>;
  register: (registerData: RegisterData) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState(false);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const router = useRouter();

  // Validate session on mount
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    const timeout = setTimeout(() => controller.abort(), 90_000);
    async function checkAuth() {
      const token = localStorage.getItem('chatkori_token');
      if (!token) {
        clearTimeout(timeout);
        setLoading(false);
        return;
      }

      try {
        // Fetch current user from backend to verify JWT is still valid
        const userData = await apiFetch<User>('/auth/me', { signal: controller.signal });
        if (!cancelled && localStorage.getItem('chatkori_token') === token) setUser(userData);
      } catch (error) {
        if (cancelled || localStorage.getItem('chatkori_token') !== token) return;
        console.error('Session validation failed:', error);
        if (error instanceof ApiError && error.status === 401) {
          localStorage.removeItem('chatkori_token');
          localStorage.removeItem('chatkori_user');
          setUser(null);
        } else {
          setSessionError(true);
        }
      } finally {
        clearTimeout(timeout);
        if (!cancelled) setLoading(false);
      }
    }

    void checkAuth();
    return () => { cancelled = true; clearTimeout(timeout); controller.abort(); };
  }, [sessionAttempt]);

  const retrySession = () => {
    setSessionError(false);
    setLoading(true);
    setSessionAttempt(attempt => attempt + 1);
  };

  const login = async (loginData: LoginData) => {
    try {
      const data = await apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        body: loginData,
      });

      const { accessToken, ...userProfile } = data;
      localStorage.setItem('chatkori_token', accessToken);
      localStorage.setItem('chatkori_user', JSON.stringify(userProfile));
      setUser(userProfile);
      setSessionError(false);
      setLoading(false);
      router.push('/chat');
    } catch (error: unknown) {
      throw new Error(error instanceof Error ? error.message : 'Login failed');
    }
  };

  const register = async (registerData: RegisterData) => {
    try {
      const data = await apiFetch<AuthResponse>('/auth/register', {
        method: 'POST',
        body: registerData,
      });

      const { accessToken, ...userProfile } = data;
      localStorage.setItem('chatkori_token', accessToken);
      localStorage.setItem('chatkori_user', JSON.stringify(userProfile));
      setUser(userProfile);
      setSessionError(false);
      setLoading(false);
      router.push('/chat');
    } catch (error: unknown) {
      throw new Error(error instanceof Error ? error.message : 'Registration failed');
    }
  };

  const logout = () => {
    localStorage.removeItem('chatkori_token');
    localStorage.removeItem('chatkori_user');
    setUser(null);
    setSessionError(false);
    setLoading(false);
    router.push('/login');
  };

  return (
    <AuthContext.Provider value={{ user, loading, sessionError, retrySession, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
