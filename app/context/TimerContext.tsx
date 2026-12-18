"use client";

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';

type TimerMode = 'pomodoro' | 'stopwatch';

interface PersistedTimerState {
  timerMode: TimerMode;
  customPomodoroMinutes: number;
  isActive: boolean;
  baseTime: number; // Segundos no momento em que iniciou (ou tempo pausado atual)
  startedAt: number | null; // Timestamp (Date.now()) de quando foi iniciado
  activeTask: string;
}

interface TimerContextValue {
  timerMode: TimerMode;
  customPomodoroMinutes: number;
  time: number;
  isActive: boolean;
  isAlarming: boolean;
  activeTask: string;
  setActiveTask: (task: string | ((prev: string) => string)) => void;
  toggleTimer: () => void;
  changeMode: (mode: TimerMode) => void;
  adjustPomodoroMinutes: (minutes: number) => void;
  resetTimer: () => void;
  formatTime: (seconds: number) => string;
}

const STORAGE_KEY = 'studytracker_timer_state_v1';

const TimerContext = createContext<TimerContextValue | null>(null);

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const isAlarmingRef = useRef(false);
  const isHydratedRef = useRef(false);

  const [timerMode, setTimerMode] = useState<TimerMode>('stopwatch');
  const [customPomodoroMinutes, setCustomPomodoroMinutes] = useState<number>(25);
  const [time, setTime] = useState<number>(0);
  const [isActive, setIsActive] = useState<boolean>(false);
  const [isAlarming, setIsAlarming] = useState<boolean>(false);
  const [activeTask, setActiveTaskState] = useState<string>('Selecione uma tarefa...');

  // Referências para cálculo exato via relógio real do sistema (evita congelamento em background no iOS, Android e PC)
  const baseTimeRef = useRef<number>(0);
  const startedAtRef = useRef<number | null>(null);
  const modeRef = useRef<TimerMode>('stopwatch');
  const customMinutesRef = useRef<number>(25);
  const activeTaskRef = useRef<string>('Selecione uma tarefa...');
  const isActiveRef = useRef<boolean>(false);

  const persistState = useCallback((override?: Partial<PersistedTimerState>) => {
    if (typeof window === 'undefined' || !isHydratedRef.current) return;
    try {
      const payload: PersistedTimerState = {
        timerMode: override?.timerMode ?? modeRef.current,
        customPomodoroMinutes: override?.customPomodoroMinutes ?? customMinutesRef.current,
        isActive: override?.isActive ?? isActiveRef.current,
        baseTime: override?.baseTime ?? baseTimeRef.current,
        startedAt: override?.startedAt !== undefined ? override.startedAt : startedAtRef.current,
        activeTask: override?.activeTask ?? activeTaskRef.current,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignora erro caso localStorage esteja indisponível (ex: modo privado restrito)
    }
  }, []);

  const playSound = useCallback(() => {
    if (audioRef.current) {
      isAlarmingRef.current = true;
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch((e) => console.warn('Aviso de áudio:', e));
      setTimeout(() => {
        isAlarmingRef.current = false;
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
        }
      }, 3000);
    }
  }, []);

  const triggerPomodoroAlarm = useCallback(() => {
    isActiveRef.current = false;
    baseTimeRef.current = 0;
    startedAtRef.current = null;

    setIsActive(false);
    setTime(0);
    persistState({ isActive: false, baseTime: 0, startedAt: null });

    playSound();
    setIsAlarming(true);
    setTimeout(() => setIsAlarming(false), 3000);

    // Notificação nativa por cima de outros apps / abas
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('StudyTracker: Tempo Esgotado!', {
          body: 'Sua sessão regressiva de estudos chegou ao fim.',
        });
      } catch {
        // Alguns navegadores mobile exigem ServiceWorker para Notification; o som e o alerta visual continuam funcionando
      }
    }
  }, [persistState, playSound]);

  // Calcula o tempo exato com base em Date.now()
  const syncClockFromWallTime = useCallback(() => {
    if (!isActiveRef.current || startedAtRef.current === null) return;

    const elapsedSeconds = Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000));

    if (modeRef.current === 'pomodoro') {
      const remaining = baseTimeRef.current - elapsedSeconds;
      if (remaining <= 0) {
        triggerPomodoroAlarm();
      } else {
        setTime(remaining);
      }
    } else {
      setTime(baseTimeRef.current + elapsedSeconds);
    }
  }, [triggerPomodoroAlarm]);

  // Reidrata o estado salvo ao abrir ou recarregar o app (protege inclusive contra descarte de aba no iOS/Android)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const hydrate = () => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as Partial<PersistedTimerState>;
          const restoredMode: TimerMode = saved.timerMode === 'pomodoro' ? 'pomodoro' : 'stopwatch';
          const restoredMinutes =
            typeof saved.customPomodoroMinutes === 'number' && saved.customPomodoroMinutes >= 1
              ? saved.customPomodoroMinutes
              : 25;
          const restoredBase = typeof saved.baseTime === 'number' && saved.baseTime >= 0 ? saved.baseTime : 0;
          const restoredTask =
            typeof saved.activeTask === 'string' && saved.activeTask.trim()
              ? saved.activeTask
              : 'Selecione uma tarefa...';

          modeRef.current = restoredMode;
          customMinutesRef.current = restoredMinutes;
          activeTaskRef.current = restoredTask;

          setTimerMode(restoredMode);
          setCustomPomodoroMinutes(restoredMinutes);
          setActiveTaskState(restoredTask);

          if (saved.isActive && typeof saved.startedAt === 'number') {
            const elapsed = Math.max(0, Math.floor((Date.now() - saved.startedAt) / 1000));
            if (restoredMode === 'pomodoro') {
              const remaining = restoredBase - elapsed;
              if (remaining <= 0) {
                isHydratedRef.current = true;
                triggerPomodoroAlarm();
                return;
              }
              baseTimeRef.current = restoredBase;
              startedAtRef.current = saved.startedAt;
              isActiveRef.current = true;
              setTime(remaining);
              setIsActive(true);
            } else {
              baseTimeRef.current = restoredBase;
              startedAtRef.current = saved.startedAt;
              isActiveRef.current = true;
              setTime(restoredBase + elapsed);
              setIsActive(true);
            }
          } else {
            baseTimeRef.current = restoredBase;
            startedAtRef.current = null;
            isActiveRef.current = false;
            setTime(restoredBase);
            setIsActive(false);
          }
        }
      } catch {
        // Estado padrão caso o JSON esteja inválido
      } finally {
        isHydratedRef.current = true;
      }
    };

    void Promise.resolve().then(hydrate);
  }, [triggerPomodoroAlarm]);

  // Intervalo contínuo + listeners de retorno de tela bloqueada / background (Android, iOS e Desktop)
  useEffect(() => {
    if (!isActive) return;

    syncClockFromWallTime();
    const interval = setInterval(syncClockFromWallTime, 500);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        syncClockFromWallTime();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', syncClockFromWallTime);
    window.addEventListener('pageshow', syncClockFromWallTime);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', syncClockFromWallTime);
      window.removeEventListener('pageshow', syncClockFromWallTime);
    };
  }, [isActive, syncClockFromWallTime]);

  const formatTime = useCallback((seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }, []);

  // Atualiza o título da aba do navegador quando o cronômetro está rodando
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isActive) {
      document.title = `${formatTime(time)} • StudyTracker`;
    } else {
      document.title = 'StudyTracker — Gestão de Estudos & Certificações';
    }
  }, [isActive, time, formatTime]);

  const setActiveTask = useCallback(
    (updater: string | ((prev: string) => string)) => {
      setActiveTaskState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        activeTaskRef.current = next;
        persistState({ activeTask: next });
        return next;
      });
    },
    [persistState]
  );

  const toggleTimer = useCallback(() => {
    if (!isActiveRef.current) {
      // 1. Truque essencial para desbloquear áudio no iOS Safari e Android Chrome no clique do usuário
      if (audioRef.current && !isAlarmingRef.current) {
        audioRef.current
          .play()
          .then(() => {
            if (audioRef.current && !isAlarmingRef.current) {
              audioRef.current.pause();
              audioRef.current.currentTime = 0;
            }
          })
          .catch(() => {});
      }

      // 2. Solicita permissão de notificação fora do navegador se ainda não respondida
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        try {
          Notification.requestPermission().catch(() => {});
        } catch {
          // Compatibilidade com Safari antigo sem Promise em requestPermission
        }
      }

      // Se estava em Pomodoro zerado (00:00), reinicia o ciclo com os minutos configurados
      const startingBase =
        modeRef.current === 'pomodoro' && baseTimeRef.current <= 0
          ? customMinutesRef.current * 60
          : baseTimeRef.current;

      const now = Date.now();
      baseTimeRef.current = startingBase;
      startedAtRef.current = now;
      isActiveRef.current = true;

      setTime(startingBase);
      setIsActive(true);
      persistState({ isActive: true, baseTime: startingBase, startedAt: now });
    } else {
      // Pausando: consolida os segundos decorridos exatos até este milissegundo
      const elapsed =
        startedAtRef.current !== null ? Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)) : 0;
      const frozenTime =
        modeRef.current === 'pomodoro'
          ? Math.max(0, baseTimeRef.current - elapsed)
          : baseTimeRef.current + elapsed;

      baseTimeRef.current = frozenTime;
      startedAtRef.current = null;
      isActiveRef.current = false;

      setTime(frozenTime);
      setIsActive(false);
      persistState({ isActive: false, baseTime: frozenTime, startedAt: null });
    }
  }, [persistState]);

  const changeMode = useCallback(
    (mode: TimerMode) => {
      const nextInitial = mode === 'pomodoro' ? customMinutesRef.current * 60 : 0;
      modeRef.current = mode;
      isActiveRef.current = false;
      baseTimeRef.current = nextInitial;
      startedAtRef.current = null;

      setTimerMode(mode);
      setIsActive(false);
      setTime(nextInitial);
      persistState({ timerMode: mode, isActive: false, baseTime: nextInitial, startedAt: null });
    },
    [persistState]
  );

  const adjustPomodoroMinutes = useCallback(
    (minutes: number) => {
      const clamped = Math.max(1, minutes);
      const nextSeconds = clamped * 60;
      customMinutesRef.current = clamped;
      if (!isActiveRef.current && modeRef.current === 'pomodoro') {
        baseTimeRef.current = nextSeconds;
        setTime(nextSeconds);
      }
      setCustomPomodoroMinutes(clamped);
      persistState({
        customPomodoroMinutes: clamped,
        baseTime: !isActiveRef.current && modeRef.current === 'pomodoro' ? nextSeconds : baseTimeRef.current,
      });
    },
    [persistState]
  );

  const resetTimer = useCallback(() => {
    const resetSeconds = modeRef.current === 'pomodoro' ? customMinutesRef.current * 60 : 0;
    isActiveRef.current = false;
    baseTimeRef.current = resetSeconds;
    startedAtRef.current = null;

    setIsActive(false);
    setTime(resetSeconds);
    persistState({ isActive: false, baseTime: resetSeconds, startedAt: null });
  }, [persistState]);

  return (
    <TimerContext.Provider
      value={{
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
      }}
    >
      {/* Elemento de áudio global persistente: nunca é desmontado ao trocar entre Dashboard, Estudos e Ranking */}
      <audio
        ref={audioRef}
        src="https://raw.githubusercontent.com/freeCodeCamp/cdn/master/build/testable-projects-fcc/audio/BeepSound.wav"
        preload="auto"
        playsInline
      />
      {children}
    </TimerContext.Provider>
  );
}

export function useTimer() {
  const ctx = useContext(TimerContext);
  if (!ctx) {
    throw new Error('useTimer deve ser usado dentro de um TimerProvider');
  }
  return ctx;
}
