import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { PortalProvider } from '@/components/PortalProvider';
import { Navbar } from '@/components/Navbar';
import { AppShell } from '@/components/AppShell';
import { GlobalModals } from '@/components/GlobalModals';
import { CommandPalette } from '@/components/CommandPalette';
import { BridgeCardModal } from '@/components/BridgeCardModal';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-jetbrains-mono',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: {
    default: 'Math → AI — Standalone Student Learning Portal',
    template: '%s · Math → AI',
  },
  description:
    'Interactive Sem 1–7 mathematics-to-machine-learning student workspace featuring 28 connected concepts, multi-parameter 2D/3D simulations, equation-to-NumPy breakdowns, and a style-aware AI tutor.',
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('mathtoml:theme')||'system';var dark=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(dark){document.documentElement.classList.add('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased min-h-dvh flex flex-col bg-[var(--canvas)] text-[var(--text-primary)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-blue-600 focus:text-white focus:text-xs focus:font-semibold"
        >
          Skip to main content
        </a>
        <PortalProvider>
          <Navbar />
          <AppShell>{children}</AppShell>
          <GlobalModals />
          <CommandPalette />
          <BridgeCardModal />
        </PortalProvider>
      </body>
    </html>
  );
}
