'use client';

import React, { createContext, useCallback, useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { ApiClientError, apiFetch, clearAuthToken } from '@/lib/api';
import { UserDto } from '@/types/api';

interface AuthContextValue {
  user: UserDto | null;
  isLoading: boolean;
  refreshUser: () => Promise<UserDto | null>;
  setAuthenticatedUser: (user: UserDto | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const isRecoveryRoute =
    pathname === '/forgot-password' || pathname === '/reset-password';

  const { data: user = null, isLoading, refetch } = useQuery<UserDto | null>({
    queryKey: ['auth-me'],
    enabled: !isRecoveryRoute,
    queryFn: async () => {
      try {
        const res = await apiFetch<{ user: UserDto }>('/auth/me');
        return res.data.user;
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          clearAuthToken();
        }
        return null;
      }
    },
    staleTime: 60 * 1000,
    retry: false,
  });

  const refreshUser = useCallback(async (): Promise<UserDto | null> => {
    const result = await refetch();
    return result.data ?? null;
  }, [refetch]);

  const setAuthenticatedUser = useCallback(
    (nextUser: UserDto | null) => {
      queryClient.setQueryData(['auth-me'], nextUser);
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session state even if network fails
    } finally {
      clearAuthToken();
      queryClient.setQueryData(['auth-me'], null);
      queryClient.clear();
      router.push('/login');
      router.refresh();
    }
  }, [queryClient, router]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        refreshUser,
        setAuthenticatedUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
