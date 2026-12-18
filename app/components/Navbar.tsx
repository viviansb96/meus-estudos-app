"use client";

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserButton } from '@clerk/nextjs';
import { LayoutDashboard, BookOpen, Trophy, GraduationCap, Bell } from 'lucide-react';
import { useTimer } from '../context/TimerContext';

const navItems = [
  { href: '/', label: 'Dashboard', shortLabel: 'Dash', icon: LayoutDashboard },
  { href: '/estudos', label: 'Estudos', shortLabel: 'Estudos', icon: BookOpen },
  { href: '/ranking', label: 'Ranking', shortLabel: 'Rank', icon: Trophy },
  { href: '/notificacoes', label: 'Notificações', shortLabel: 'Avisos', icon: Bell, showBadge: true },
];

export default function Navbar() {
  const pathname = usePathname();
  const isAuthRoute = pathname?.startsWith('/sign-in') || pathname?.startsWith('/sign-up');
  const { isActive, time, timerMode, customPomodoroMinutes, formatTime } = useTimer();
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const fetchUnreadCount = useCallback(async () => {
    if (isAuthRoute) return;
    try {
      const res = await fetch('/api/notifications');
      if (res.ok) {
        const data = await res.json();
        setUnreadCount(Number(data.unreadCount) || 0);
      }
    } catch {
      // Silencia falha de rede eventual
    }
  }, [isAuthRoute]);

  useEffect(() => {
    void Promise.resolve().then(() => fetchUnreadCount());
  }, [fetchUnreadCount, pathname]);

  useEffect(() => {
    const onUpdated = () => {
      void fetchUnreadCount();
    };
    window.addEventListener('studytracker:notifications-updated', onUpdated);
    return () => window.removeEventListener('studytracker:notifications-updated', onUpdated);
  }, [fetchUnreadCount]);

  const hasElapsedProgress =
    isActive ||
    (timerMode === 'stopwatch' && time > 0) ||
    (timerMode === 'pomodoro' && time < customPomodoroMinutes * 60 && time > 0);

  const showMiniTimer = !isAuthRoute && pathname !== '/' && hasElapsedProgress;

  return (
    <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#07120e]/80 border-b border-emerald-500/12">
      <div className="max-w-7xl mx-auto flex items-center justify-between px-4 sm:px-6 py-3.5">
        {/* Marca + Navegação Desktop */}
        <div className="flex items-center gap-5 sm:gap-8">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-[#04110c] shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
              <GraduationCap size={20} strokeWidth={2.4} />
            </div>
            <div className="flex flex-col">
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-white leading-none">
                Study<span className="text-emerald-400">Tracker</span>
              </span>
              <span className="text-[10px] font-medium text-slate-500 tracking-wider uppercase mt-0.5 hidden md:block">
                Focus & Certifications
              </span>
            </div>
          </Link>

          {!isAuthRoute && (
            <nav className="hidden sm:flex items-center gap-1.5 bg-[#0a1813] p-1 rounded-2xl border border-[#173026]">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActiveTab = item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold transition-all ${
                      isActiveTab
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-sm'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.03] border border-transparent'
                    }`}
                  >
                    <Icon size={16} className={isActiveTab ? 'text-emerald-400' : 'text-slate-500'} />
                    {item.label}
                    {item.showBadge && unreadCount > 0 && (
                      <span className="ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-400 text-[#04110c] text-[10px] font-extrabold inline-flex items-center justify-center">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        {/* Mini-indicador do Cronômetro + Navegação Mobile + Perfil Clerk */}
        {!isAuthRoute && (
          <div className="flex items-center gap-2">
            {showMiniTimer && (
              <Link
                href="/"
                title="Voltar ao cronômetro no Dashboard"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-mono font-bold transition-all ${
                  isActive
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.12)]'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isActive ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                  }`}
                />
                {formatTime(time)}
              </Link>
            )}

            <nav className="flex sm:hidden items-center gap-1 bg-[#0a1813] p-1 rounded-xl border border-[#173026]">
              {navItems.map((item) => {
                const isActiveTab = item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                      isActiveTab
                        ? 'text-emerald-300 bg-emerald-500/15 border border-emerald-500/30'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {item.shortLabel}
                    {item.showBadge && unreadCount > 0 && (
                      <span className="ml-1 px-1 rounded-full bg-emerald-400 text-[#04110c] text-[9px] font-extrabold">
                        {unreadCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="pl-1 flex items-center">
              <UserButton />
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
