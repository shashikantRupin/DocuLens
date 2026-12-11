'use client';

import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/hooks/useAuth';
import { ThemeProvider, useTheme } from '@/hooks/useTheme';

function ThemedToaster() {
  const { theme } = useTheme();
  return (
    <Toaster
      position="top-right"
      theme={theme}
      richColors
      closeButton
      toastOptions={{
        style:
          theme === 'dark'
            ? {
                background: 'rgba(13, 15, 34, 0.92)',
                border: '1px solid rgba(99, 102, 241, 0.22)',
                color: '#F8FAFC',
                backdropFilter: 'blur(16px)',
              }
            : {
                background: 'rgba(255, 255, 255, 0.96)',
                border: '1px solid rgba(15, 23, 42, 0.1)',
                color: '#0F172A',
                backdropFilter: 'blur(16px)',
              },
      }}
    />
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20 * 1000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          {children}
          <ThemedToaster />
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
