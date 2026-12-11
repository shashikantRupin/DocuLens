import type { Metadata } from 'next';
import { AppProviders } from '@/components/providers/AppProviders';
import './globals.css';

export const metadata: Metadata = {
  title: 'ViralLens — Private AI Document Intelligence',
  description:
    'Upload PDF, DOCX, and TXT documents into your isolated workspace and ask natural-language questions backed by verifiable page citations.',
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('virallens-theme');var m=t==='light'?'light':'dark';var r=document.documentElement;if(m==='dark'){r.classList.add('dark');}else{r.classList.remove('dark');}r.style.colorScheme=m;}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] font-sans">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
