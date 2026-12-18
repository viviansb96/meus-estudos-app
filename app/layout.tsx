import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import { ptBR } from '@clerk/localizations';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import Navbar from './components/Navbar';
import { TimerProvider } from './context/TimerContext';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'StudyTracker — Gestão de Estudos & Certificações',
  description: 'Acompanhe seu foco diário, certificações e ranking de estudos.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider localization={ptBR}>
      <html
        lang="pt-BR"
        className={`dark ${jakarta.variable} ${jetbrainsMono.variable}`}
        style={{ colorScheme: 'dark' }}
      >
        <body className="bg-[#060e0b] text-slate-200 min-h-screen flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-200">
          <TimerProvider>
            <Navbar />
            <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6 md:py-8">
              {children}
            </main>
          </TimerProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
