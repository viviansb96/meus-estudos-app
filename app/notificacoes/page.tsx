"use client";

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Bell, Check, CheckCheck, Hand, Sparkles, Loader2, Trophy, ArrowRight } from 'lucide-react';
import WhatsNewFeatureList from '../components/WhatsNewFeatureList';

interface NotificationItem {
  _id: string;
  type: 'poke' | 'feature';
  pokeTone?: 'praise' | 'nudge' | 'fire';
  senderName?: string;
  title: string;
  message: string;
  createdAt: string;
}

export default function NotificacoesPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [referenceNow, setReferenceNow] = useState<number | null>(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications');
      if (res.ok) {
        const data = await res.json();
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
        setReferenceNow(Date.now());
      }
    } catch (error) {
      console.warn('Aviso ao carregar notificações:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchNotifications());
  }, [fetchNotifications]);

  const markAsRead = async (id: string | 'all') => {
    if (processingId) return;
    setProcessingId(id);
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        if (id === 'all') {
          setNotifications([]);
        } else {
          setNotifications((prev) => prev.filter((item) => item._id !== id));
        }
        window.dispatchEvent(new Event('studytracker:notifications-updated'));
      }
    } catch (error) {
      console.warn('Erro ao marcar como lida:', error);
    } finally {
      setProcessingId(null);
    }
  };

  const formatRelativeDate = (iso: string) => {
    const fmtBR = () =>
      new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    if (!referenceNow) {
      return fmtBR();
    }
    const diffMs = referenceNow - new Date(iso).getTime();
    const diffMin = Math.max(1, Math.floor(diffMs / 60000));
    if (diffMin < 60) return `há ${diffMin} min`;
    const diffHrs = Math.floor(diffMin / 60);
    if (diffHrs < 24) return `há ${diffHrs}h`;
    return fmtBR();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* CABEÇALHO */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0d1c16]/90 border border-[#193329] rounded-3xl px-6 py-5 shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Bell size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Central de <span className="text-emerald-400">Notificações</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Cutucadas dos colegas da Liga e comunicados de novas funcionalidades.
            </p>
          </div>
        </div>

        {notifications.length > 0 && (
          <button
            type="button"
            onClick={() => markAsRead('all')}
            disabled={processingId !== null}
            className="inline-flex items-center justify-center gap-2 bg-emerald-500/15 hover:bg-emerald-500 text-emerald-300 hover:text-[#05110d] border border-emerald-500/30 font-bold text-xs sm:text-sm px-4 py-2.5 rounded-2xl transition-all shrink-0 cursor-pointer"
          >
            <CheckCheck size={16} />
            Marcar todas como lidas ({notifications.length})
          </button>
        )}
      </div>

      {/* LISTA DE NOTIFICAÇÕES NÃO LIDAS */}
      <section className="bg-[#0d1c16]/90 border border-[#193329] rounded-3xl p-6 shadow-xl">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Loader2 className="animate-spin text-emerald-400" size={30} />
            <p className="text-xs text-slate-500">Carregando notificações...</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-14 h-14 rounded-2xl bg-[#07110e] border border-[#193329] flex items-center justify-center mx-auto mb-4 text-emerald-400">
              <Check size={26} />
            </div>
            <h3 className="text-base font-bold text-white">Tudo em dia por aqui!</h3>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-md mx-auto">
              Você não possui notificações pendentes. Que tal visitar o Ranking e mandar um incentivo para um colega?
            </p>
            <Link
              href="/ranking"
              className="inline-flex items-center gap-2 mt-5 px-4 py-2.5 rounded-xl bg-[#07110e] hover:bg-emerald-500/15 border border-[#193329] hover:border-emerald-500/35 text-xs font-bold text-emerald-300 transition-all"
            >
              <Trophy size={15} /> Ir para o Ranking <ArrowRight size={14} />
            </Link>
          </div>
        ) : (
          <div className="space-y-3.5">
            {notifications.map((item) => {
              const isFeature = item.type === 'feature';
              const isNudge = item.pokeTone === 'nudge';

              return (
                <div
                  key={item._id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border transition-all ${
                    isFeature
                      ? 'bg-emerald-500/[0.06] border-emerald-500/30'
                      : 'bg-[#07110e] border-[#162d24] hover:border-emerald-500/25'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 mt-0.5 ${
                        isFeature
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          : isNudge
                          ? 'bg-orange-500/15 border-orange-500/30 text-orange-300'
                          : 'bg-teal-500/15 border-teal-500/30 text-teal-300'
                      }`}
                    >
                      {isFeature ? <Sparkles size={18} /> : <Hand size={18} />}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="text-sm sm:text-base font-bold text-white">{item.title}</span>
                        <span className="text-[11px] font-medium text-slate-500">
                          {formatRelativeDate(item.createdAt)}
                        </span>
                      </div>
                      {isFeature ? (
                        <WhatsNewFeatureList />
                      ) : (
                        <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">{item.message}</p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => markAsRead(item._id)}
                    disabled={processingId === item._id}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-300 hover:text-[#05110d] border border-emerald-500/30 text-xs font-bold transition-all shrink-0 self-end sm:self-center cursor-pointer"
                  >
                    <Check size={14} />
                    {processingId === item._id ? 'Removendo...' : 'Marcar como lida'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
