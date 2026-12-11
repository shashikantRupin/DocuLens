import type { Metadata } from 'next';
import { AppProviders } from '@/components/providers/AppProviders';
import './globals.css';

export const metadata: Metadata = {
  title: 'ViralLens — Private AI Document Intelligence',
  description:
    'Upload documents, extract structured insights, and ask natural-language questions with verifiable page citations.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-slate-50 text-slate-900 font-sans">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
