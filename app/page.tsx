"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  Clock,
  BookOpen,
  Flame,
  Play,
  Pause,
  RotateCcw,
  ChevronDown,
  CheckCircle2,
  Timer,
  ArrowUpRight,
  Award,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  BarChart3,
  Calendar,
  PlusCircle,
  X,
  Sparkles,
  Target,
  Save,
  Bell,
  Hand,
  Check,
  Info,
  Compass,
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Filler,
  type ChartOptions,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { useTimer } from './context/TimerContext';
import { GENERIC_STUDY_TASK_NAME } from '@/lib/categories';
import WhatsNewFeatureList from './components/WhatsNewFeatureList';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Filler);

interface StudyContent {
  _id: string;
  name: string;
  status?: string;
  endDate?: string;
  manualHours?: number;
  categoryId?: { _id: string; name: string };
}

interface StudySessionItem {
  _id: string;
  durationInSeconds: number;
  createdAt: string;
  isGeneric?: boolean;
  taskLabel?: string;
  contentId?: { _id: string; name: string } | string | null;
}

interface DashboardNotification {
  _id: string;
  type: 'poke' | 'feature';
  pokeTone?: 'praise' | 'nudge' | 'fire';
  senderName?: string;
  title: string;
  message: string;
  createdAt: string;
}

const SNOOZE_SESSION_KEY = 'studytracker_home_notif_snoozed_v3';

export default function Home() {
  const {
    timerMode,
    customPomodoroMinutes,
    time,
    isActive,
    isAlarming,
    activeTask,
    setActiveTask,
    toggleTimer,
    changeMode,
    adjustPomodoroMinutes,
    resetTimer,
    formatTime,
  } = useTimer();

  const taskMenuRef = useRef<HTMLDivElement>(null);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [certTaskOptions, setCertTaskOptions] = useState<string[]>([]);
  const [allStudyNames, setAllStudyNames] = useState<string[]>([]);

  // Estados de interface, modais e notificações
  const [showResetModal, setShowResetModal] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Avisos / Novidades / Cutucadas na Tela Inicial
  const [homeNotifications, setHomeNotifications] = useState<DashboardNotification[]>([]);
  const [isHomeNotifSnoozed, setIsHomeNotifSnoozed] = useState(false);

  // Estados do Modal de Registro Manual de Tempo
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualTaskMode, setManualTaskMode] = useState<'generic' | 'select' | 'custom'>('select');
  const [manualGenericTopic, setManualGenericTopic] = useState('');
  const [manualSelectedTask, setManualSelectedTask] = useState('');
  const [manualCustomTask, setManualCustomTask] = useState('');
  const [manualHoursInput, setManualHoursInput] = useState('1');
  const [manualMinutesInput, setManualMinutesInput] = useState('0');
  const [manualDate, setManualDate] = useState(() => new Date().toLocaleDateString('en-CA'));
  const [isSavingManual, setIsSavingManual] = useState(false);

  // Dados do Backend
  const [activeCerts, setActiveCerts] = useState<StudyContent[]>([]);
  const [studySessions, setStudySessions] = useState<StudySessionItem[]>([]);

  const showNotificationToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 3500);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (taskMenuRef.current && !taskMenuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Busca dados do Dashboard e Notificações iniciais
  const fetchDashboardData = useCallback(async () => {
    try {
      const resContents = await fetch('/api/contents');
      if (resContents.ok) {
        const dataContents = await resContents.json();
        if (Array.isArray(dataContents.contents)) {
          const contents: StudyContent[] = dataContents.contents;
          const inProgress = contents.filter((c) => c.status === 'Em Andamento');
          setActiveCerts(inProgress);

          const inProgressNames = inProgress.map((c) => c.name);
          const uniqueCertNames = Array.from(new Set([...inProgressNames, ...contents.map((c) => c.name)]));
          setAllStudyNames(uniqueCertNames);
          setCertTaskOptions(inProgressNames);

          setActiveTask((prev) => {
            if (prev === 'Selecione uma tarefa...') {
              return inProgressNames.length > 0 ? inProgressNames[0] : GENERIC_STUDY_TASK_NAME;
            }
            return prev;
          });

          setManualSelectedTask((prev) => {
            if (!prev && uniqueCertNames.length > 0) {
              return uniqueCertNames[0];
            }
            return prev;
          });
        }
      }

      const resSessions = await fetch('/api/sessions');
      if (resSessions.ok) {
        const dataSessions = await resSessions.json();
        if (Array.isArray(dataSessions.sessions)) {
          setStudySessions(dataSessions.sessions);
        }
      }

      const snoozed = typeof window !== 'undefined' && window.sessionStorage.getItem(SNOOZE_SESSION_KEY) === '1';
      setIsHomeNotifSnoozed(snoozed);

      const resNotifs = await fetch('/api/notifications');
      if (resNotifs.ok) {
        const dataNotifs = await resNotifs.json();
        if (Array.isArray(dataNotifs.notifications)) {
          setHomeNotifications(dataNotifs.notifications);
        }
      }
    } catch (error) {
      console.warn('Aviso na requisição do Dashboard:', error);
    }
  }, [setActiveTask]);

  useEffect(() => {
    let active = true;
    if (active) {
      void Promise.resolve().then(() => fetchDashboardData());
    }
    return () => {
      active = false;
    };
  }, [fetchDashboardData]);

  // Ações de Notificações na Tela Inicial ("Já li" vs "Ler depois")
  const handleMarkNotifRead = async (id: string | 'all') => {
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        if (id === 'all') {
          setHomeNotifications([]);
        } else {
          setHomeNotifications((prev) => prev.filter((n) => n._id !== id));
        }
        window.dispatchEvent(new Event('studytracker:notifications-updated'));
      }
    } catch (err) {
      console.warn('Erro ao marcar notificação:', err);
    }
  };

  const handleSnoozeHomeNotifs = () => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(SNOOZE_SESSION_KEY, '1');
    }
    setIsHomeNotifSnoozed(true);
  };

  // --- NAVEGAÇÃO DE TEMPO ---
  const [weekOffset, setWeekOffset] = useState(0);
  const [currentMonthDate, setCurrentMonthDate] = useState(new Date());

  const prevMonth = () => setCurrentMonthDate(new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth() - 1, 1));
  const nextMonth = () => setCurrentMonthDate(new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth() + 1, 1));
  const monthNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const year = currentMonthDate.getFullYear();
  const month = currentMonthDate.getMonth();

  const firstDayOfMonthRaw = new Date(year, month, 1).getDay();
  const startDayIndex = firstDayOfMonthRaw === 0 ? 6 : firstDayOfMonthRaw - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const blanks = Array.from({ length: startDayIndex }, (_, i) => i);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const prevWeek = () => setWeekOffset((prev) => prev - 1);
  const nextWeek = () => setWeekOffset((prev) => prev + 1);

  const getWeekDays = (offset: number) => {
    const curr = new Date();
    const first = curr.getDate() - curr.getDay() + (curr.getDay() === 0 ? -6 : 1) + offset * 7;
    const week: Date[] = [];

    for (let i = 0; i < 7; i++) {
      const day = new Date(curr.getTime());
      day.setDate(first + i);
      week.push(day);
    }
    return week;
  };

  const weekDays = getWeekDays(weekOffset);
  const weekLabel = `${weekDays[0].getDate().toString().padStart(2, '0')}/${(weekDays[0].getMonth() + 1)
    .toString()
    .padStart(2, '0')} — ${weekDays[6].getDate().toString().padStart(2, '0')}/${(weekDays[6].getMonth() + 1)
    .toString()
    .padStart(2, '0')}`;

  // --- CÁLCULO DE MÉTRICAS REAIS ---
  const getLocalDateStr = (d: Date | string) => new Date(d).toLocaleDateString('en-CA');
  const todayDateObj = new Date();
  const todayStr = todayDateObj.toLocaleDateString('en-CA');
  const isCurrentCalendarMonth = todayDateObj.getFullYear() === year && todayDateObj.getMonth() === month;
  const todayDayNumber = todayDateObj.getDate();

  const todaySecs = studySessions
    .filter((s) => getLocalDateStr(s.createdAt) === todayStr)
    .reduce((acc, curr) => acc + curr.durationInSeconds, 0);
  const todayHours = Math.floor(todaySecs / 3600);
  const todayMinutes = Math.floor((todaySecs % 3600) / 60);

  const weekDStrs = new Set(weekDays.map((d) => getLocalDateStr(d)));
  const weekSecs = studySessions
    .filter((s) => weekDStrs.has(getLocalDateStr(s.createdAt)))
    .reduce((acc, curr) => acc + curr.durationInSeconds, 0);
  const weekHours = Math.floor(weekSecs / 3600);
  const weekMinutes = Math.floor((weekSecs % 3600) / 60);

  const monthSecs = studySessions
    .filter((s) => {
      const d = new Date(s.createdAt);
      return d.getFullYear() === year && d.getMonth() === month;
    })
    .reduce((acc, curr) => acc + curr.durationInSeconds, 0);
  const monthHours = Math.floor(monthSecs / 3600);
  const monthMinutes = Math.floor((monthSecs % 3600) / 60);

  const uniqueDates = new Set(studySessions.map((s) => getLocalDateStr(s.createdAt)));
  let currentStreak = 0;
  const checkDate = new Date();
  while (true) {
    const dStr = checkDate.toLocaleDateString('en-CA');
    if (uniqueDates.has(dStr)) {
      currentStreak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else if (dStr === todayStr) {
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }

  const weeklyData = weekDays.map((dateObj) => {
    const targetDStr = dateObj.toLocaleDateString('en-CA');
    const secs = studySessions
      .filter((s) => getLocalDateStr(s.createdAt) === targetDStr)
      .reduce((acc, curr) => acc + curr.durationInSeconds, 0);
    return Number((secs / 3600).toFixed(2));
  });

  const activeDaysInMonth = new Set(
    studySessions
      .filter((s) => {
        const d = new Date(s.createdAt);
        return d.getFullYear() === year && d.getMonth() === month;
      })
      .map((s) => new Date(s.createdAt).getDate())
  );

  // --- CONTROLE DO CRONÔMETRO ---
  const handleResetClick = () => setShowResetModal(true);

  const confirmReset = () => {
    resetTimer();
    setShowResetModal(false);
  };

  const isCurrentTaskGeneric =
    activeTask === GENERIC_STUDY_TASK_NAME || activeTask === 'Selecione uma tarefa...';

  // --- SALVAR SESSÃO DO CRONÔMETRO ---
  const saveSession = async () => {
    if (isSaving) return;

    const timeSpent = timerMode === 'pomodoro' ? customPomodoroMinutes * 60 - time : time;
    if (timeSpent <= 0) return;

    setIsSaving(true);

    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskName: isCurrentTaskGeneric ? GENERIC_STUDY_TASK_NAME : activeTask,
          isGeneric: isCurrentTaskGeneric,
          durationInSeconds: timeSpent,
        }),
      });

      if (res.ok) {
        showNotificationToast(
          isCurrentTaskGeneric
            ? 'Sessão de Estudo Livre salva (sem vínculo com certificação)!'
            : 'Sessão salva com sucesso!',
          'success'
        );
        resetTimer();
        fetchDashboardData();
      } else {
        const errData = await res.json().catch(() => null);
        showNotificationToast(errData?.error || 'Não foi possível salvar a sessão.', 'error');
      }
    } catch (error) {
      console.error(error);
      showNotificationToast('Erro de conexão ao salvar sessão.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // --- REGISTRO MANUAL DE TEMPO DE ESTUDO ---
  const openManualModal = () => {
    if (activeTask === GENERIC_STUDY_TASK_NAME) {
      setManualTaskMode('generic');
    } else if (activeTask && activeTask !== 'Selecione uma tarefa...' && allStudyNames.includes(activeTask)) {
      setManualTaskMode('select');
      setManualSelectedTask(activeTask);
    } else if (allStudyNames.length === 0) {
      setManualTaskMode('generic');
    }
    setManualDate(new Date().toLocaleDateString('en-CA'));
    setShowManualModal(true);
  };

  const applyManualPresetMinutes = (minutesToAdd: number) => {
    const currentTotalMinutes =
      Math.max(0, parseInt(manualHoursInput || '0', 10) || 0) * 60 +
      Math.max(0, parseInt(manualMinutesInput || '0', 10) || 0);
    const nextTotal = currentTotalMinutes + minutesToAdd;
    setManualHoursInput(String(Math.floor(nextTotal / 60)));
    setManualMinutesInput(String(nextTotal % 60));
  };

  const setExactManualPreset = (hours: number, minutes: number) => {
    setManualHoursInput(String(hours));
    setManualMinutesInput(String(minutes));
  };

  const manualTotalSeconds =
    Math.max(0, parseInt(manualHoursInput || '0', 10) || 0) * 3600 +
    Math.max(0, parseInt(manualMinutesInput || '0', 10) || 0) * 60;

  const handleSaveManualSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingManual) return;

    if (manualTotalSeconds <= 0) {
      showNotificationToast('Informe uma duração maior que zero.', 'error');
      return;
    }

    const isGenericEntry = manualTaskMode === 'generic';
    const chosenTask = isGenericEntry
      ? manualGenericTopic.trim() || GENERIC_STUDY_TASK_NAME
      : manualTaskMode === 'custom'
      ? manualCustomTask.trim()
      : manualSelectedTask.trim();

    if (!chosenTask) {
      showNotificationToast('Informe ou selecione o estudo para registrar.', 'error');
      return;
    }

    setIsSavingManual(true);
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskName: chosenTask,
          isGeneric: isGenericEntry,
          durationInSeconds: manualTotalSeconds,
          date: manualDate,
        }),
      });

      if (res.ok) {
        const hrs = Math.floor(manualTotalSeconds / 3600);
        const mins = Math.floor((manualTotalSeconds % 3600) / 60);
        const formatted = `${hrs > 0 ? `${hrs}h ` : ''}${mins > 0 ? `${mins}m` : ''}`.trim();
        showNotificationToast(
          isGenericEntry
            ? `Estudo Livre (${formatted}) registrado sem vínculo com certificação!`
            : `Tempo manual (${formatted}) registrado em "${chosenTask}"!`,
          'success'
        );
        setShowManualModal(false);
        setManualCustomTask('');
        setManualGenericTopic('');
        setManualHoursInput('1');
        setManualMinutesInput('0');
        fetchDashboardData();
      } else {
        const errData = await res.json().catch(() => null);
        showNotificationToast(errData?.error || 'Não foi possível registrar o tempo manual.', 'error');
      }
    } catch (error) {
      console.error(error);
      showNotificationToast('Erro de conexão ao registrar tempo manual.', 'error');
    } finally {
      setIsSavingManual(false);
    }
  };

  // --- CONFIGURAÇÃO DO GRÁFICO ---
  const chartData = {
    labels: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
    datasets: [
      {
        fill: true,
        label: 'Horas estudadas',
        data: weeklyData,
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.14)',
        pointBackgroundColor: '#10b981',
        pointBorderColor: '#07120e',
        pointBorderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6,
        borderWidth: 2.5,
        tension: 0.38,
      },
    ],
  };

  const chartOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0b1914',
        borderColor: 'rgba(16, 185, 129, 0.3)',
        borderWidth: 1,
        titleColor: '#94a3b8',
        bodyColor: '#34d399',
        padding: 10,
        displayColors: false,
        callbacks: {
          label: (ctx) => {
            const val = Number(ctx.parsed.y || 0);
            const totalMins = Math.round(val * 60);
            const h = Math.floor(totalMins / 60);
            const m = totalMins % 60;
            return `${h}h ${m.toString().padStart(2, '0')}m`;
          },
        },
      },
    },
    scales: {
      x: {
        display: true,
        grid: { color: 'rgba(27, 54, 44, 0.35)' },
        ticks: { color: '#94a3b8', font: { size: 11 } },
      },
      y: {
        display: true,
        beginAtZero: true,
        grid: { color: 'rgba(27, 54, 44, 0.35)' },
        ticks: { color: '#64748b', stepSize: 1, font: { size: 11 } },
      },
    },
  };

  const canSaveTimerSession =
    (timerMode === 'pomodoro' && time < customPomodoroMinutes * 60) ||
    (timerMode === 'stopwatch' && time > 0);

  const pomodoroProgress =
    timerMode === 'pomodoro' && customPomodoroMinutes > 0
      ? Math.min(100, Math.max(0, ((customPomodoroMinutes * 60 - time) / (customPomodoroMinutes * 60)) * 100))
      : 0;

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* TOAST DE FEEDBACK */}
      {toast && (
        <div
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] px-5 py-3 rounded-2xl font-semibold text-sm shadow-2xl flex items-center gap-2.5 border backdrop-blur-xl animate-in slide-in-from-bottom-5 duration-300 ${
            toast.type === 'error'
              ? 'bg-red-950/90 text-red-200 border-red-500/40 shadow-red-950/50'
              : 'bg-emerald-500 text-[#06110d] border-emerald-300/40 shadow-emerald-500/25'
          }`}
        >
          {toast.type === 'error' ? <AlertTriangle size={18} className="text-red-400 shrink-0" /> : <CheckCircle2 size={18} className="shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* CENTRAL DE NOVIDADES & CUTUCADAS NA TELA INICIAL ("Ler depois" / "Já li") */}
      {!isHomeNotifSnoozed && homeNotifications.length > 0 && (
        <section className="relative bg-gradient-to-br from-[#0f241c]/95 via-[#0c1d17]/95 to-[#091511]/95 border border-emerald-500/30 rounded-3xl p-5 sm:p-6 shadow-2xl overflow-hidden animate-in slide-in-from-top-3 duration-300">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-500" />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300 shrink-0">
                <Bell size={19} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-bold text-white">Avisos & Novidades</h3>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    {homeNotifications.length} {homeNotifications.length === 1 ? 'novo' : 'novos'}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Confira as novidades e cutucadas da Liga — marque como lida para remover ou deixe para ler depois.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={handleSnoozeHomeNotifs}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-300 bg-[#07110e] border border-[#1b362c] hover:border-slate-500/40 hover:text-white transition-all cursor-pointer"
              >
                Ler depois
              </button>
              <button
                type="button"
                onClick={() => handleMarkNotifRead('all')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#05110d] bg-emerald-400 hover:bg-emerald-300 transition-all cursor-pointer"
              >
                <Check size={14} /> Já li tudo
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {homeNotifications.slice(0, 4).map((item) => (
              <div
                key={item._id}
                className={`flex flex-col justify-between gap-3 p-4 rounded-2xl border transition-all ${
                  item.type === 'feature'
                    ? 'bg-emerald-500/[0.07] border-emerald-500/25 md:col-span-2'
                    : 'bg-[#07110e]/90 border-[#193329]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`p-2 rounded-xl border shrink-0 mt-0.5 ${
                      item.type === 'feature'
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                        : item.pokeTone === 'nudge'
                        ? 'bg-orange-500/15 border-orange-500/30 text-orange-300'
                        : 'bg-teal-500/15 border-teal-500/30 text-teal-300'
                    }`}
                  >
                    {item.type === 'feature' ? <Sparkles size={16} /> : <Hand size={16} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white">{item.title}</p>
                    {item.type === 'feature' ? (
                      <WhatsNewFeatureList />
                    ) : (
                      <p className="text-xs text-slate-300/90 mt-1 leading-relaxed">{item.message}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/5">
                  <Link
                    href="/notificacoes"
                    className="text-[11px] font-semibold text-slate-400 hover:text-emerald-300 transition-colors"
                  >
                    Ver na aba Notificações
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleMarkNotifRead(item._id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300 hover:text-emerald-200 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 px-3 py-1 rounded-lg transition-all cursor-pointer"
                  >
                    <Check size={13} /> Já li
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* MODAL DE CONFIRMAÇÃO DE ZERAR CRONÔMETRO */}
      {showResetModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-md px-4 animate-in fade-in duration-200">
          <div className="bg-[#0d1d17] border border-emerald-500/15 p-6 rounded-3xl shadow-2xl max-w-sm w-full relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-red-500/80 via-orange-500/80 to-red-500/80" />
            <div className="flex items-center gap-3.5 mb-4">
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Zerar Cronômetro?</h3>
                <p className="text-xs text-slate-400">Ação irreversível para a contagem atual</p>
              </div>
            </div>
            <p className="text-slate-300/90 text-sm mb-6 leading-relaxed">
              Tem certeza que deseja zerar o tempo atual? O progresso que ainda não foi salvo será descartado.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => setShowResetModal(false)}
                className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-300 bg-[#08120e] border border-[#1b362c] hover:bg-[#132820] hover:text-white transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={confirmReset}
                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-500 transition-all shadow-lg shadow-red-600/20 cursor-pointer"
              >
                Sim, Zerar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE REGISTRO MANUAL DE TEMPO DE ESTUDO */}
      {showManualModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="bg-[#0d1d17] border border-emerald-500/20 rounded-3xl shadow-2xl max-w-md w-full relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 via-teal-400 to-emerald-500" />

            <div className="p-6">
              <div className="flex items-start justify-between gap-4 mb-5">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
                    <PlusCircle size={22} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">Registrar Tempo Manual</h3>
                    <p className="text-xs text-slate-400">Soma nas métricas, ofensiva e ranking</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveManualSession} className="space-y-4">
                {/* Seletor de Tipo: Estudo Livre (sem certificação) vs Certificação Existente vs Nova Trilha */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Vínculo do Estudo
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 bg-[#07110e] p-1 rounded-2xl border border-[#193329]">
                    <button
                      type="button"
                      onClick={() => setManualTaskMode('generic')}
                      className={`py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        manualTaskMode === 'generic'
                          ? 'bg-teal-500/20 text-teal-300 border border-teal-500/35'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      Estudo Livre
                    </button>
                    <button
                      type="button"
                      onClick={() => setManualTaskMode('select')}
                      disabled={allStudyNames.length === 0}
                      className={`py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-40 ${
                        manualTaskMode === 'select'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      Minhas Trilhas
                    </button>
                    <button
                      type="button"
                      onClick={() => setManualTaskMode('custom')}
                      className={`py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        manualTaskMode === 'custom'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      + Nova Trilha
                    </button>
                  </div>

                  {manualTaskMode === 'generic' ? (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[11px] text-teal-300/90 bg-teal-500/10 border border-teal-500/20 rounded-xl px-3 py-2 flex items-start gap-2">
                        <Compass size={14} className="shrink-0 mt-0.5 text-teal-400" />
                        <span>
                          Entrada genérica: contabiliza normalmente no seu dia, semana, ofensiva e ranking, <strong>sem criar nem alterar nenhuma certificação</strong>.
                        </span>
                      </div>
                      <input
                        type="text"
                        value={manualGenericTopic}
                        onChange={(e) => setManualGenericTopic(e.target.value)}
                        placeholder="Assunto opcional (ex: Leitura de artigo, Revisão, Lab avulso...)"
                        className="w-full bg-[#07120e] border border-[#1b362c] focus:border-teal-500/60 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 outline-none transition-colors"
                      />
                    </div>
                  ) : manualTaskMode === 'select' ? (
                    <select
                      value={manualSelectedTask}
                      onChange={(e) => setManualSelectedTask(e.target.value)}
                      className="w-full bg-[#07120e] border border-[#1b362c] focus:border-emerald-500/60 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors"
                    >
                      {allStudyNames.map((studyName) => (
                        <option key={studyName} value={studyName}>
                          {studyName}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={manualCustomTask}
                      onChange={(e) => setManualCustomTask(e.target.value)}
                      placeholder="Nome da nova certificação ou trilha..."
                      className="w-full bg-[#07120e] border border-[#1b362c] focus:border-emerald-500/60 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 outline-none transition-colors"
                      autoFocus
                    />
                  )}
                </div>

                {/* Atalhos Rápidos de Tempo */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Atalhos Rápidos
                  </label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[
                      { label: '30m', h: 0, m: 30 },
                      { label: '1h', h: 1, m: 0 },
                      { label: '1h30', h: 1, m: 30 },
                      { label: '2h', h: 2, m: 0 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setExactManualPreset(preset.h, preset.m)}
                        className="py-2 rounded-xl text-xs font-bold bg-[#07120e] border border-[#1b362c] hover:border-emerald-500/50 hover:bg-emerald-500/10 text-emerald-300 transition-all cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => applyManualPresetMinutes(15)}
                      className="py-2 rounded-xl text-xs font-bold bg-emerald-500/10 border border-emerald-500/25 hover:bg-emerald-500/20 text-emerald-400 transition-all cursor-pointer"
                      title="Somar +15 minutos"
                    >
                      +15m
                    </button>
                  </div>
                </div>

                {/* Inputs de Horas e Minutos */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">Horas</label>
                    <div className="flex items-center bg-[#07120e] border border-[#1b362c] focus-within:border-emerald-500/60 rounded-xl px-3.5 py-2.5 transition-colors">
                      <input
                        type="number"
                        min={0}
                        max={24}
                        value={manualHoursInput}
                        onChange={(e) => setManualHoursInput(e.target.value)}
                        className="w-full bg-transparent text-white text-xl font-mono font-bold outline-none"
                      />
                      <span className="text-xs font-bold text-slate-500 uppercase">hrs</span>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">Minutos</label>
                    <div className="flex items-center bg-[#07120e] border border-[#1b362c] focus-within:border-emerald-500/60 rounded-xl px-3.5 py-2.5 transition-colors">
                      <input
                        type="number"
                        min={0}
                        max={59}
                        value={manualMinutesInput}
                        onChange={(e) => setManualMinutesInput(e.target.value)}
                        className="w-full bg-transparent text-white text-xl font-mono font-bold outline-none"
                      />
                      <span className="text-xs font-bold text-slate-500 uppercase">min</span>
                    </div>
                  </div>
                </div>

                {/* Data da Sessão */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Data do Estudo
                  </label>
                  <input
                    type="date"
                    max={todayStr}
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                    className="w-full bg-[#07120e] border border-[#1b362c] focus:border-emerald-500/60 rounded-xl px-3.5 py-2.5 text-sm text-slate-200 outline-none transition-colors [&::-webkit-calendar-picker-indicator]:filter [&::-webkit-calendar-picker-indicator]:invert-[0.8]"
                  />
                </div>

                {/* Botões */}
                <div className="pt-2 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setShowManualModal(false)}
                    className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingManual || manualTotalSeconds <= 0}
                    className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 disabled:opacity-50 disabled:cursor-not-allowed text-[#05110d] font-bold text-sm px-5 py-2.5 rounded-xl shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
                  >
                    <Save size={16} />
                    {isSavingManual ? 'Registrando...' : 'Adicionar Tempo'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* BANNER SUPERIOR / BOAS-VINDAS COMPACTO + AÇÃO RÁPIDA MANUAL */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-[#0e211a]/90 via-[#0c1c16]/90 to-[#0a1713]/90 border border-emerald-500/15 rounded-3xl px-6 py-4 shadow-lg backdrop-blur-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
            <Sparkles size={20} />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">Painel de Foco & Performance</h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Foque em uma trilha de certificação ou use o modo <strong>Estudo Livre</strong> para sessões avulsas.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openManualModal}
          className="inline-flex items-center justify-center gap-2 bg-emerald-500/15 hover:bg-emerald-500 text-emerald-300 hover:text-[#05110d] border border-emerald-500/30 font-bold text-sm px-4 py-2.5 rounded-2xl transition-all shadow-sm hover:shadow-emerald-500/20 shrink-0 cursor-pointer"
        >
          <PlusCircle size={18} />
          Registrar Tempo Manual
        </button>
      </div>

      {/* GRID PRINCIPAL */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* COLUNA ESQUERDA (2/3) */}
        <div className="lg:col-span-2 space-y-6">
          {/* CARD DO CRONÔMETRO */}
          <section
            className={`relative bg-[#0d1c16]/90 backdrop-blur-xl border rounded-3xl p-6 sm:p-8 shadow-xl transition-all overflow-hidden ${
              isAlarming
                ? 'border-emerald-400 shadow-[0_0_40px_rgba(16,185,129,0.3)]'
                : isActive
                ? 'border-emerald-500/35 shadow-[0_0_30px_rgba(16,185,129,0.08)]'
                : 'border-[#193329]'
            }`}
          >
            <div
              className={`pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-48 rounded-full blur-3xl transition-opacity duration-700 ${
                isActive ? 'bg-emerald-500/15 opacity-100' : 'bg-emerald-500/5 opacity-50'
              }`}
            />

            {timerMode === 'pomodoro' && (
              <div className="absolute inset-x-0 top-0 h-1 bg-[#07120e]">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all duration-500"
                  style={{ width: `${pomodoroProgress}%` }}
                />
              </div>
            )}

            {/* Topo do Card: Seletor de Modo + Seletor de Tarefa (com Estudo Livre incluso!) */}
            <div className="relative flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 mb-8">
              <div className="inline-flex bg-[#07110e] p-1.5 rounded-2xl border border-[#193329] self-start">
                <button
                  type="button"
                  onClick={() => changeMode('pomodoro')}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                    timerMode === 'pomodoro'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <Timer size={16} /> Regressivo
                </button>
                <button
                  type="button"
                  onClick={() => changeMode('stopwatch')}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                    timerMode === 'stopwatch'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <ArrowUpRight size={16} /> Livre
                </button>
              </div>

              {/* Dropdown de Tarefa Ativa com opção fixa de Estudo Livre */}
              <div ref={taskMenuRef} className="relative w-full md:w-84 z-20">
                <button
                  type="button"
                  onClick={() => setIsMenuOpen(!isMenuOpen)}
                  className="flex items-center justify-between w-full bg-[#07110e] hover:bg-[#0a1713] border border-[#193329] hover:border-emerald-500/35 px-4 py-2.5 rounded-2xl transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isCurrentTaskGeneric ? (
                      <Compass size={16} className="text-teal-400 shrink-0" />
                    ) : (
                      <BookOpen size={16} className="text-emerald-400 shrink-0" />
                    )}
                    <span className="text-sm font-medium text-slate-200 truncate">{activeTask}</span>
                  </div>
                  <ChevronDown
                    size={16}
                    className={`text-slate-400 shrink-0 ml-2 transition-transform duration-200 ${isMenuOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {isMenuOpen && (
                  <div className="absolute top-full mt-2 w-full bg-[#08130f] border border-emerald-500/25 rounded-2xl shadow-2xl overflow-hidden max-h-72 overflow-y-auto">
                    {/* Opção Genérica sem vínculo com certificação */}
                    <div className="px-3 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-teal-400/80">
                      Entrada Genérica (Avulso)
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTask(GENERIC_STUDY_TASK_NAME);
                        setIsMenuOpen(false);
                      }}
                      className="flex items-center justify-between w-full px-4 py-2.5 text-sm text-left hover:bg-teal-500/10 border-b border-[#142921] text-teal-200 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="font-semibold truncate">{GENERIC_STUDY_TASK_NAME}</p>
                        <p className="text-[11px] text-slate-400">Não vincula a nenhuma certificação</p>
                      </div>
                      {activeTask === GENERIC_STUDY_TASK_NAME && (
                        <CheckCircle2 size={16} className="text-teal-400 shrink-0" />
                      )}
                    </button>

                    {/* Trilhas / Certificações em andamento */}
                    {certTaskOptions.length > 0 && (
                      <>
                        <div className="px-3 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-emerald-400/80">
                          Certificações & Trilhas Ativas
                        </div>
                        {certTaskOptions.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              setActiveTask(t);
                              setIsMenuOpen(false);
                            }}
                            className="flex items-center justify-between w-full px-4 py-3 text-sm text-left hover:bg-emerald-500/10 border-b border-[#142921] last:border-b-0 text-slate-200 transition-colors cursor-pointer"
                          >
                            <span className="truncate pr-2">{t}</span>
                            {activeTask === t && <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />}
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Display Central do Relógio */}
            <div className="relative flex flex-col items-center justify-center py-4">
              <div className="flex items-center justify-center gap-4 sm:gap-8 mb-8 min-h-[110px] sm:min-h-[148px]">
                {timerMode === 'pomodoro' && !isActive && (
                  <button
                    type="button"
                    onClick={() => {
                      const m = Math.max(1, Math.floor((customPomodoroMinutes - 1) / 5) * 5);
                      adjustPomodoroMinutes(m);
                    }}
                    className="text-slate-400 hover:text-emerald-300 bg-[#07110e] border border-[#193329] hover:border-emerald-500/50 w-11 h-11 sm:w-14 sm:h-14 flex items-center justify-center rounded-2xl text-2xl font-light transition-all cursor-pointer"
                    title="Menos 5 minutos"
                  >
                    −
                  </button>
                )}

                <div className="text-center">
                  <div
                    className={`text-6xl sm:text-8xl md:text-[6.5rem] leading-none font-mono font-bold tracking-tight tabular-nums transition-colors ${
                      isActive ? 'text-white drop-shadow-[0_0_24px_rgba(16,185,129,0.22)]' : 'text-slate-100'
                    }`}
                  >
                    {formatTime(time)}
                  </div>
                  <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 mt-3">
                    {isActive
                      ? isCurrentTaskGeneric
                        ? 'Estudo Livre em andamento'
                        : 'Sessão em andamento'
                      : timerMode === 'pomodoro'
                      ? `Meta de ${customPomodoroMinutes} min`
                      : 'Cronômetro livre pronto'}
                  </p>
                </div>

                {timerMode === 'pomodoro' && !isActive && (
                  <button
                    type="button"
                    onClick={() => {
                      const m = Math.ceil((customPomodoroMinutes + 1) / 5) * 5;
                      adjustPomodoroMinutes(m);
                    }}
                    className="text-slate-400 hover:text-emerald-300 bg-[#07110e] border border-[#193329] hover:border-emerald-500/50 w-11 h-11 sm:w-14 sm:h-14 flex items-center justify-center rounded-2xl text-2xl font-light transition-all cursor-pointer"
                    title="Mais 5 minutos"
                  >
                    +
                  </button>
                )}
              </div>

              {/* Botões de Controle do Timer */}
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={toggleTimer}
                  className={`flex items-center gap-2.5 font-bold text-base px-8 py-3.5 rounded-2xl transition-all shadow-lg cursor-pointer ${
                    isActive
                      ? 'bg-amber-400 hover:bg-amber-300 text-[#09130f] shadow-amber-400/20'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-[#05110d] shadow-emerald-500/20'
                  }`}
                >
                  {isActive ? <Pause size={18} /> : <Play size={18} />}
                  {isActive ? 'Pausar' : 'Iniciar'}
                </button>

                <button
                  type="button"
                  onClick={handleResetClick}
                  className="flex items-center gap-2 bg-[#0a1813] hover:bg-[#132920] text-slate-300 font-medium px-5 py-3.5 rounded-2xl border border-[#1d3a2f] transition-all cursor-pointer"
                >
                  <RotateCcw size={16} />
                  Zerar
                </button>

                {canSaveTimerSession && (
                  <button
                    type="button"
                    onClick={saveSession}
                    disabled={isSaving}
                    className={`flex items-center gap-2 font-semibold px-6 py-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isSaving
                        ? 'bg-[#13261f] border-[#1b362c] text-slate-500 cursor-not-allowed'
                        : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/35'
                    }`}
                  >
                    <CheckCircle2 size={17} />
                    {isSaving ? 'Salvando...' : 'Salvar Sessão'}
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* ESTATÍSTICAS RÁPIDAS */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#0d1c16]/90 border border-[#193329] hover:border-orange-500/30 rounded-3xl p-5 flex items-center justify-between transition-all">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Ofensiva Atual</p>
                <p className="text-2xl font-bold text-white mt-1">
                  {currentStreak} {currentStreak === 1 ? 'Dia' : 'Dias'}
                </p>
              </div>
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center border ${
                  currentStreak > 0
                    ? 'bg-orange-500/10 border-orange-500/25 text-orange-400'
                    : 'bg-[#07110e] border-[#193329] text-slate-600'
                }`}
              >
                <Flame size={24} className={currentStreak > 0 ? 'animate-pulse' : ''} />
              </div>
            </div>

            <div className="bg-[#0d1c16]/90 border border-[#193329] hover:border-emerald-500/30 rounded-3xl p-5 flex items-center justify-between transition-all">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Estudo Hoje</p>
                <p className="text-2xl font-bold text-white mt-1">
                  {todayHours}h {todayMinutes.toString().padStart(2, '0')}m
                </p>
              </div>
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center border ${
                  todaySecs > 0
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                    : 'bg-[#07110e] border-[#193329] text-slate-600'
                }`}
              >
                <Clock size={24} />
              </div>
            </div>

            <div className="bg-[#0d1c16]/90 border border-[#193329] hover:border-teal-500/30 rounded-3xl p-5 flex items-center justify-between transition-all">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Acumulado Semana</p>
                <p className="text-2xl font-bold text-white mt-1">
                  {weekHours}h {weekMinutes.toString().padStart(2, '0')}m
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center border bg-teal-500/10 border-teal-500/20 text-teal-400">
                <Target size={24} />
              </div>
            </div>
          </section>

          {/* ESTUDOS & CERTIFICAÇÕES EM ANDAMENTO */}
          <section className="bg-[#0d1c16]/90 border border-[#193329] rounded-3xl p-6 shadow-xl">
            <div className="flex items-center justify-between gap-4 mb-5">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                  <Award size={18} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Trilhas & Certificações Ativas</h3>
                  <p className="text-xs text-slate-400">Defina sua meta de conclusão para cada trilha em andamento</p>
                </div>
              </div>
              <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
                {activeCerts.length} {activeCerts.length === 1 ? 'ativa' : 'ativas'}
              </span>
            </div>

            <div className="space-y-3">
              {activeCerts.length === 0 ? (
                <div className="text-center py-8 bg-[#07110e]/60 rounded-2xl border border-dashed border-[#1b362c]">
                  <p className="text-sm text-slate-400">Nenhuma certificação em andamento no momento.</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Você pode estudar no modo <strong>Estudo Livre</strong> acima ou cadastrar uma trilha na aba Estudos.
                  </p>
                </div>
              ) : (
                activeCerts.map((cert) => {
                  const isFocused = activeTask === cert.name;
                  const totalMins = Math.round((cert.manualHours || 0) * 60);
                  const certHrs = Math.floor(totalMins / 60);
                  const certMins = totalMins % 60;

                  return (
                    <div
                      key={cert._id}
                      className={`flex flex-col md:flex-row md:items-center justify-between p-4 rounded-2xl border transition-all gap-4 ${
                        isFocused
                          ? 'bg-[#091813] border-emerald-500/35 shadow-[0_0_20px_rgba(16,185,129,0.06)]'
                          : 'bg-[#07110e] border-[#162d24] hover:border-emerald-500/25'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="font-bold text-slate-100 text-base truncate">{cert.name}</span>
                          <span className="text-xs font-mono font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-lg">
                            {certHrs}h {certMins.toString().padStart(2, '0')}m
                          </span>
                        </div>
                        {cert.categoryId?.name && (
                          <p className="text-xs text-slate-500 mt-0.5">{cert.categoryId.name}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        {/* Meta para finalizar a trilha */}
                        <div
                          className="flex items-center gap-2 bg-[#0d1c16] px-3 py-2 rounded-xl border border-[#193329] hover:border-emerald-500/40 transition-colors"
                          title="Meta pessoal estimada para finalizar esta trilha de estudos"
                        >
                          <Target size={14} className="text-emerald-400" />
                          <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider flex items-center gap-1">
                            Meta:
                            <Info size={11} className="text-slate-500" />
                          </span>
                          <input
                            type="date"
                            value={cert.endDate ? new Date(cert.endDate).toISOString().split('T')[0] : ''}
                            onChange={async (e) => {
                              try {
                                const res = await fetch('/api/contents', {
                                  method: 'PUT',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ id: cert._id, endDate: e.target.value }),
                                });
                                if (res.ok) {
                                  showNotificationToast('Meta de conclusão da trilha atualizada!', 'success');
                                  fetchDashboardData();
                                } else {
                                  showNotificationToast('Erro ao atualizar meta.', 'error');
                                }
                              } catch (err) {
                                console.error(err);
                              }
                            }}
                            className="bg-transparent text-xs font-medium text-slate-200 outline-none cursor-pointer [&::-webkit-calendar-picker-indicator]:filter [&::-webkit-calendar-picker-indicator]:invert-[0.8]"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveTask(cert.name)}
                          className={`px-3 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider border transition-all cursor-pointer ${
                            isFocused
                              ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/35'
                              : 'text-slate-400 hover:text-emerald-300 bg-[#0d1c16] border-[#193329] hover:border-emerald-500/30'
                          }`}
                        >
                          {isFocused ? 'Em Foco' : 'Selecionar'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* COLUNA DIREITA (1/3) */}
        <div className="space-y-6">
          {/* GRÁFICO DA SEMANA */}
          <section className="bg-[#0d1c16]/90 border border-[#193329] rounded-3xl p-6 shadow-xl">
            <div className="flex flex-col gap-4 mb-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <BarChart3 size={18} className="text-emerald-400" /> Horas na Semana
                </h3>
                <span className="bg-emerald-500/10 border border-emerald-500/25 px-3 py-1 rounded-full text-xs font-bold text-emerald-300">
                  {weekHours}h {weekMinutes.toString().padStart(2, '0')}m
                </span>
              </div>

              <div className="flex items-center justify-between bg-[#07110e] border border-[#193329] rounded-2xl px-2 py-1.5">
                <button
                  type="button"
                  onClick={prevWeek}
                  className="p-1.5 hover:bg-[#132820] rounded-xl transition-colors text-slate-400 hover:text-white cursor-pointer"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="text-xs font-semibold text-slate-300 text-center">{weekLabel}</span>
                <button
                  type="button"
                  onClick={nextWeek}
                  className="p-1.5 hover:bg-[#132820] rounded-xl transition-colors text-slate-400 hover:text-white cursor-pointer"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            <div className="h-44">
              <Line data={chartData} options={chartOptions} />
            </div>
          </section>

          {/* CALENDÁRIO MENSAL */}
          <section className="bg-[#0d1c16]/90 border border-[#193329] rounded-3xl p-6 shadow-xl">
            <div className="flex flex-col gap-4 mb-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Calendar size={18} className="text-emerald-400" /> Atividade do Mês
                </h3>
                <span className="bg-emerald-500/10 border border-emerald-500/25 px-3 py-1 rounded-full text-xs font-bold text-emerald-300">
                  {monthHours}h {monthMinutes.toString().padStart(2, '0')}m
                </span>
              </div>

              <div className="flex items-center justify-between bg-[#07110e] border border-[#193329] rounded-2xl px-2 py-1.5">
                <button
                  type="button"
                  onClick={prevMonth}
                  className="p-1.5 hover:bg-[#132820] rounded-xl transition-colors text-slate-400 hover:text-white cursor-pointer"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="text-xs font-semibold text-slate-300 text-center">
                  {monthNames[month]} {year}
                </span>
                <button
                  type="button"
                  onClick={nextMonth}
                  className="p-1.5 hover:bg-[#132820] rounded-xl transition-colors text-slate-400 hover:text-white cursor-pointer"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2">
              {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, index) => (
                <div key={`header-day-${index}`} className="text-center text-[11px] text-slate-500 font-bold mb-1">
                  {d}
                </div>
              ))}

              {blanks.map((b) => (
                <div key={`blank-${b}`} className="aspect-square" />
              ))}

              {days.map((day) => {
                const isActiveDay = activeDaysInMonth.has(day);
                const isToday = isCurrentCalendarMonth && day === todayDayNumber;

                return (
                  <div
                    key={day}
                    title={isActiveDay ? 'Dia com estudo registrado' : undefined}
                    className={`aspect-square rounded-xl flex items-center justify-center text-xs font-semibold cursor-default transition-all ${
                      isActiveDay
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 shadow-[0_0_12px_rgba(16,185,129,0.14)]'
                        : isToday
                        ? 'bg-[#0b1c16] text-white border border-emerald-400/40'
                        : 'bg-[#07110e] text-slate-500 border border-[#152a22] hover:bg-[#0e2019]'
                    }`}
                  >
                    {day}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-[#162d24] flex items-center justify-between text-[11px] text-slate-500">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/30 border border-emerald-500/60 inline-block" />
                <span>Dia estudado ({activeDaysInMonth.size})</span>
              </div>
              <button
                type="button"
                onClick={openManualModal}
                className="text-emerald-400 hover:text-emerald-300 font-semibold transition-colors cursor-pointer"
              >
                + Lançar dia anterior
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
