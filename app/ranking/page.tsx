"use client";

import { useState, useEffect, useCallback } from 'react';
import {
  Trophy,
  Medal,
  Calendar,
  Shield,
  Award,
  Zap,
  RefreshCw,
  Flame,
  Crown,
  Hand,
  Eye,
  Lock,
  Globe,
  X,
  Send,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Loader2,
  UserPlus,
  UserMinus,
} from 'lucide-react';

interface RankUser {
  rank: number;
  userId: string;
  isCurrentUser?: boolean;
  isPublic?: boolean;
  name: string;
  hours: number;
  hoursToday: number;
  streak?: number;
  imageUrl?: string;
}

interface PublicProfileData {
  userId: string;
  name: string;
  imageUrl: string;
  isPublic: boolean;
  completedCertifications: Array<{ name: string; categoryName: string }>;
  streak: number;
  daily: { hours: number; minutes: number };
  weekly: { hours: number; minutes: number };
  monthly: { hours: number; minutes: number };
}

const POKE_PRESETS: Array<{
  id: string;
  label: string;
  tone: 'praise' | 'nudge' | 'fire';
  emoji: string;
  message: string;
}> = [
  {
    id: 'praise',
    label: 'Elogiar ritmo',
    tone: 'praise',
    emoji: '👏',
    message: 'Você está indo muito bem nos estudos! Continue nesse ritmo!',
  },
  {
    id: 'study_more',
    label: 'Estude mais!',
    tone: 'nudge',
    emoji: '🔥',
    message: 'Bora estudar mais! Estou de olho na sua posição no ranking!',
  },
  {
    id: 'streak',
    label: 'Ofensiva braba',
    tone: 'fire',
    emoji: '🚀',
    message: 'Sua ofensiva está excelente! Parabéns pela constância diária!',
  },
  {
    id: 'focus_call',
    label: 'Chamar pro foco',
    tone: 'nudge',
    emoji: '☕',
    message: 'Hora de focar! Já garantiu sua meta de estudos de hoje?',
  },
];

export default function RankingPage() {
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [leaderboard, setLeaderboard] = useState<RankUser[]>([]);
  const [lastWeekReport, setLastWeekReport] = useState<{
    label: string;
    winner: string;
    standings: RankUser[];
  } | null>(null);
  const [weekInfo, setWeekInfo] = useState({ label: 'Semana Atual', daysLeft: 0 });

  // Configurações do próprio usuário: Perfil Público + Participação Opcional no Ranking
  const [myIsPublic, setMyIsPublic] = useState(false);
  const [myParticipateInRanking, setMyParticipateInRanking] = useState(false);
  const [isTogglingSettings, setIsTogglingSettings] = useState(false);

  // Modal de Cutucar Colega
  const [pokeTarget, setPokeTarget] = useState<RankUser | null>(null);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('praise');
  const [pokeMessage, setPokeMessage] = useState<string>(POKE_PRESETS[0].message);
  const [pokeTone, setPokeTone] = useState<'praise' | 'nudge' | 'fire'>('praise');
  const [isSendingPoke, setIsSendingPoke] = useState(false);

  // Modal de Perfil Público
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<PublicProfileData | null>(null);

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((c) => (c?.message === message ? null : c));
    }, 3500);
  };

  const fetchRankingData = useCallback(async (isManualRefresh = false) => {
    try {
      if (isManualRefresh) setIsRefreshing(true);

      const resRank = await fetch('/api/ranking');
      if (resRank.ok) {
        const data = await resRank.json();
        setCurrentUserId(data.currentUserId || '');
        setLeaderboard(data.leaderboard || []);
        setLastWeekReport(data.lastWeekReport || null);
        setWeekInfo(data.weekInfo || { label: 'Semana Atual', daysLeft: 0 });
        if (data.mySettings) {
          setMyIsPublic(Boolean(data.mySettings.isPublic));
          setMyParticipateInRanking(Boolean(data.mySettings.participateInRanking));
        }
      }
    } catch (err) {
      console.warn('Aviso ao buscar dados do ranking:', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchRankingData(false));
  }, [fetchRankingData]);

  const toggleMyPublicProfile = async () => {
    if (isTogglingSettings) return;
    setIsTogglingSettings(true);
    const nextVal = !myIsPublic;
    try {
      const res = await fetch('/api/public-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublic: nextVal }),
      });
      if (res.ok) {
        setMyIsPublic(nextVal);
        setLeaderboard((prev) =>
          prev.map((u) => (u.isCurrentUser ? { ...u, isPublic: nextVal } : u))
        );
        showToast(
          nextVal
            ? 'Seu Perfil Público foi ativado (exibindo apenas certificações concluídas não privadas e horas)!'
            : 'Seu perfil voltou para o modo Privado.',
          'success'
        );
      }
    } catch {
      showToast('Erro ao alterar visibilidade do perfil.', 'error');
    } finally {
      setIsTogglingSettings(false);
    }
  };

  const toggleMyRankingParticipation = async () => {
    if (isTogglingSettings) return;
    setIsTogglingSettings(true);
    const nextVal = !myParticipateInRanking;
    try {
      const res = await fetch('/api/public-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participateInRanking: nextVal }),
      });
      if (res.ok) {
        setMyParticipateInRanking(nextVal);
        await fetchRankingData(true);
        showToast(
          nextVal
            ? 'Você entrou na classificação da Liga Semanal!'
            : 'Você saiu do Ranking. Seus estudos seguem salvos apenas no seu painel privado.',
          'success'
        );
      }
    } catch {
      showToast('Erro ao atualizar sua participação no Ranking.', 'error');
    } finally {
      setIsTogglingSettings(false);
    }
  };

  const openPokeModal = (user: RankUser) => {
    setPokeTarget(user);
    setSelectedPresetId(POKE_PRESETS[0].id);
    setPokeMessage(POKE_PRESETS[0].message);
    setPokeTone(POKE_PRESETS[0].tone);
  };

  const handleSendPoke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pokeTarget || isSendingPoke || !pokeMessage.trim()) return;

    setIsSendingPoke(true);
    try {
      const res = await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientId: pokeTarget.userId,
          pokeTone,
          message: pokeMessage.trim(),
        }),
      });
      if (res.ok) {
        showToast(`Cutucada enviada para ${pokeTarget.name}!`, 'success');
        setPokeTarget(null);
      } else {
        const err = await res.json().catch(() => null);
        showToast(err?.error || 'Não foi possível enviar a cutucada.', 'error');
      }
    } catch {
      showToast('Erro de conexão ao cutucar.', 'error');
    } finally {
      setIsSendingPoke(false);
    }
  };

  const openPublicProfile = async (userId: string) => {
    if (!userId) return;
    setProfileModalOpen(true);
    setProfileLoading(true);
    setSelectedProfile(null);
    try {
      const res = await fetch(`/api/public-profile?userId=${encodeURIComponent(userId)}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedProfile(data.profile || null);
      } else {
        const err = await res.json().catch(() => null);
        showToast(err?.error || 'Este perfil é privado.', 'error');
        setProfileModalOpen(false);
      }
    } catch {
      showToast('Erro ao carregar perfil público.', 'error');
      setProfileModalOpen(false);
    } finally {
      setProfileLoading(false);
    }
  };

  const formatHM = (hm: { hours: number; minutes: number }) =>
    `${hm.hours}h ${hm.minutes.toString().padStart(2, '0')}m`;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <RefreshCw className="text-emerald-400 animate-spin" size={32} />
        <p className="text-slate-400 text-sm">Computando horas da liga...</p>
      </div>
    );
  }

  const topThree = leaderboard.slice(0, 3);

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-6 animate-in fade-in duration-300">
      {/* TOAST */}
      {toast && (
        <div
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] px-5 py-3 rounded-2xl font-semibold text-sm shadow-2xl flex items-center gap-2.5 border backdrop-blur-xl animate-in slide-in-from-bottom-5 duration-300 ${
            toast.type === 'error'
              ? 'bg-red-950/90 text-red-200 border-red-500/40'
              : 'bg-emerald-500 text-[#06110d] border-emerald-300/40'
          }`}
        >
          {toast.type === 'error' ? <AlertTriangle size={18} className="text-red-400 shrink-0" /> : <CheckCircle2 size={18} className="shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* MODAL DE ENVIAR CUTUCADA */}
      {pokeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="bg-[#0d1d17] border border-emerald-500/25 rounded-3xl p-6 w-full max-w-md shadow-2xl relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 via-teal-400 to-emerald-500" />

            <div className="flex items-start justify-between gap-3 mb-5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                  <Hand size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Cutucar {pokeTarget.name}</h3>
                  <p className="text-xs text-slate-400">Vai aparecer na aba de Notificações e tela inicial dele(a)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPokeTarget(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-xl cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSendPoke} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {POKE_PRESETS.map((preset) => {
                  const active = selectedPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setSelectedPresetId(preset.id);
                        setPokeMessage(`${preset.message} ${preset.emoji}`);
                        setPokeTone(preset.tone);
                      }}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-white'
                          : 'bg-[#07110e] border-[#193329] hover:border-emerald-500/30 text-slate-300'
                      }`}
                    >
                      <span className="text-base mr-1.5">{preset.emoji}</span>
                      <span className="text-xs font-bold">{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Mensagem da Cutucada
                </label>
                <textarea
                  rows={2}
                  maxLength={180}
                  value={pokeMessage}
                  onChange={(e) => setPokeMessage(e.target.value)}
                  className="w-full bg-[#07110e] border border-[#193329] focus:border-emerald-500/60 rounded-2xl p-3.5 text-sm text-slate-100 outline-none resize-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPokeTarget(null)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSendingPoke || !pokeMessage.trim()}
                  className="inline-flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-[#05110d] font-bold text-sm px-5 py-2.5 rounded-xl shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
                >
                  <Send size={15} />
                  {isSendingPoke ? 'Enviando...' : 'Enviar Cutucada'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE PERFIL PÚBLICO DE CERTIFICAÇÕES (SOMENTE CONCLUÍDAS NÃO PRIVADAS) */}
      {profileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="bg-[#0d1d17] border border-emerald-500/25 rounded-3xl p-6 w-full max-w-lg shadow-2xl relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 via-teal-400 to-emerald-500" />

            {profileLoading || !selectedProfile ? (
              <div className="flex flex-col items-center justify-center py-12 gap-3">
                <Loader2 className="animate-spin text-emerald-400" size={28} />
                <p className="text-xs text-slate-400">Carregando perfil de certificações...</p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    {selectedProfile.imageUrl ? (
                      <img
                        src={selectedProfile.imageUrl}
                        alt={selectedProfile.name}
                        className="w-14 h-14 rounded-2xl border-2 border-emerald-500/40 object-cover"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-[#07110e] border-2 border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold text-xl">
                        {selectedProfile.name.charAt(0)}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-lg font-extrabold text-white">{selectedProfile.name}</h3>
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                            selectedProfile.isPublic
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-slate-500/15 text-slate-300 border-slate-500/30'
                          }`}
                        >
                          {selectedProfile.isPublic ? <Globe size={10} /> : <Lock size={10} />}
                          {selectedProfile.isPublic ? 'Perfil Público' : 'Prévia (Atualmente Privado)'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Conquistas concluídas e ritmo de estudos
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProfileModalOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-white rounded-xl cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Métricas Públicas Permitidas: Ofensiva, Diária, Semanal e Mensal */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="bg-[#07110e] border border-[#193329] rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Ofensiva</p>
                    <p className="text-base font-extrabold text-orange-400 mt-1 inline-flex items-center gap-1">
                      <Flame size={14} /> {selectedProfile.streak}d
                    </p>
                  </div>
                  <div className="bg-[#07110e] border border-[#193329] rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Hoje</p>
                    <p className="text-sm font-mono font-bold text-emerald-300 mt-1">
                      {formatHM(selectedProfile.daily)}
                    </p>
                  </div>
                  <div className="bg-[#07110e] border border-[#193329] rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Semana</p>
                    <p className="text-sm font-mono font-bold text-white mt-1">
                      {formatHM(selectedProfile.weekly)}
                    </p>
                  </div>
                  <div className="bg-[#07110e] border border-[#193329] rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Mês</p>
                    <p className="text-sm font-mono font-bold text-white mt-1">
                      {formatHM(selectedProfile.monthly)}
                    </p>
                  </div>
                </div>

                {/* SOMENTE Certificações Concluídas (não privadas) */}
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Award size={14} className="text-sky-400" />
                    Certificações Concluídas ({selectedProfile.completedCertifications.length})
                  </p>

                  {selectedProfile.completedCertifications.length === 0 ? (
                    <div className="p-4 rounded-2xl bg-[#07110e] border border-[#193329] text-xs text-slate-400 text-center">
                      Nenhuma certificação concluída pública exibida neste perfil.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                      {selectedProfile.completedCertifications.map((cert, i) => (
                        <div
                          key={`${cert.name}-${i}`}
                          className="flex items-center justify-between bg-[#07110e] border border-[#193329] px-4 py-3 rounded-2xl"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-100 truncate">{cert.name}</p>
                            <p className="text-[11px] text-emerald-400/80">{cert.categoryName}</p>
                          </div>
                          <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-lg bg-sky-500/10 text-sky-300 border border-sky-500/25 shrink-0 ml-2">
                            Concluída
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-[#162d24] flex items-center justify-between text-[11px] text-slate-500 gap-2">
                  <span className="flex items-center gap-1.5">
                    <Clock size={12} className="text-emerald-500 shrink-0" />
                    Exibe apenas certificações concluídas não privadas. Valores e datas são ocultados.
                  </span>
                  <button
                    type="button"
                    onClick={() => setProfileModalOpen(false)}
                    className="text-xs font-bold text-slate-300 hover:text-white shrink-0 cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* HERO / TÍTULO, PARTICIPAÇÃO OPCIONAL, PERFIL PÚBLICO E PLACAR SEMANAL */}
      <div className="relative overflow-hidden flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 bg-gradient-to-r from-[#0e211a]/95 via-[#0d1c16]/95 to-[#091510]/95 border border-emerald-500/20 p-6 sm:p-7 rounded-3xl shadow-xl">
        <div className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 shadow-lg shadow-emerald-500/10">
            <Shield size={24} />
          </div>
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Liga Semanal dos <span className="text-emerald-400">Especialistas</span>
            </h2>
            <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
              Participação opcional • Disputa renovada toda semana (segunda a domingo)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-stretch xl:self-auto">
          {/* Botão de Participação Opcional no Ranking */}
          <button
            type="button"
            onClick={toggleMyRankingParticipation}
            disabled={isTogglingSettings}
            title={
              myParticipateInRanking
                ? 'Clique caso queira sair da classificação do Ranking'
                : 'Clique para entrar e aparecer na classificação do Ranking'
            }
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border text-xs font-bold transition-all cursor-pointer ${
              myParticipateInRanking
                ? 'bg-yellow-500/12 border-yellow-500/35 text-yellow-300 hover:bg-yellow-500/20'
                : 'bg-[#07110e] border-[#193329] text-slate-300 hover:border-emerald-500/35'
            }`}
          >
            {myParticipateInRanking ? (
              <>
                <UserMinus size={15} className="text-yellow-400" /> Participando (Sair)
              </>
            ) : (
              <>
                <UserPlus size={15} className="text-emerald-400" /> Participar do Ranking
              </>
            )}
          </button>

          {/* Toggle rápido do próprio Perfil Público */}
          <button
            type="button"
            onClick={toggleMyPublicProfile}
            disabled={isTogglingSettings}
            title="Controla se outros membros podem ver suas certificações concluídas não privadas e horas"
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border text-xs font-bold transition-all cursor-pointer ${
              myIsPublic
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                : 'bg-[#07110e] border-[#193329] text-slate-300 hover:border-emerald-500/30'
            }`}
          >
            {myIsPublic ? <Globe size={15} className="text-emerald-400" /> : <Lock size={15} className="text-slate-400" />}
            Perfil: {myIsPublic ? 'Público' : 'Privado'}
          </button>

          {currentUserId && (
            <button
              type="button"
              onClick={() => openPublicProfile(currentUserId)}
              title="Pré-visualizar como seu cartão de certificações concluídas aparece para os colegas"
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-2xl bg-[#07110e] border border-[#193329] hover:border-emerald-500/40 text-xs font-semibold text-slate-300 hover:text-emerald-300 transition-all cursor-pointer"
            >
              <Eye size={15} /> Meu Cartão
            </button>
          )}

          <div className="flex items-center gap-3 bg-[#07110e] border border-[#193329] px-4 py-2 rounded-2xl">
            <Calendar className="text-emerald-400 shrink-0" size={18} />
            <div>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{weekInfo.label}</p>
              <p className="text-xs sm:text-sm font-bold text-slate-100">
                {weekInfo.daysLeft <= 1
                  ? 'Encerra hoje (domingo)'
                  : `Termina em ${weekInfo.daysLeft} dias`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchRankingData(true)}
            disabled={isRefreshing}
            title="Atualizar classificação"
            className="p-3 rounded-2xl bg-[#07110e] border border-[#193329] hover:border-emerald-500/40 text-slate-400 hover:text-emerald-300 transition-all cursor-pointer"
          >
            <RefreshCw size={17} className={isRefreshing ? 'animate-spin text-emerald-400' : ''} />
          </button>
        </div>
      </div>

      {/* AVISO QUANDO O USUÁRIO ESCOLHEU NÃO PARTICIPAR DO RANKING */}
      {!myParticipateInRanking && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0a1813]/90 border border-emerald-500/25 rounded-3xl px-6 py-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300 shrink-0">
              <Trophy size={19} />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Você está fora da classificação do Ranking (modo opcional)</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Seus estudos e cronômetro continuam funcionando normalmente de forma privada. Entre quando quiser competir!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleMyRankingParticipation}
            disabled={isTogglingSettings}
            className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-[#05110d] font-bold text-xs sm:text-sm px-5 py-2.5 rounded-2xl shadow-lg shadow-emerald-500/20 shrink-0 transition-all cursor-pointer"
          >
            <UserPlus size={16} /> Quero Participar do Ranking
          </button>
        </div>
      )}

      {/* DESTAQUE PÓDIO TOP 3 */}
      {topThree.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {topThree.map((user, idx) => {
            const styles =
              idx === 0
                ? {
                    card: 'bg-gradient-to-b from-yellow-500/12 to-[#0d1c16]/90 border-yellow-500/35 shadow-[0_0_25px_rgba(234,179,8,0.08)]',
                    ring: 'border-yellow-400',
                    badge: 'bg-yellow-400 text-[#09130f]',
                    accent: 'text-yellow-400',
                    label: '1º Lugar',
                  }
                : idx === 1
                ? {
                    card: 'bg-gradient-to-b from-slate-300/10 to-[#0d1c16]/90 border-slate-400/25',
                    ring: 'border-slate-300',
                    badge: 'bg-slate-300 text-[#09130f]',
                    accent: 'text-slate-300',
                    label: '2º Lugar',
                  }
                : {
                    card: 'bg-gradient-to-b from-amber-600/10 to-[#0d1c16]/90 border-amber-600/25',
                    ring: 'border-amber-600',
                    badge: 'bg-amber-600 text-white',
                    accent: 'text-amber-500',
                    label: '3º Lugar',
                  };

            return (
              <div
                key={`podium-${user.userId}-${idx}`}
                className={`relative rounded-3xl border p-5 flex flex-col justify-between gap-4 transition-all ${styles.card}`}
              >
                <div className="flex items-center gap-4">
                  <div className="relative shrink-0">
                    {user.imageUrl ? (
                      <img
                        src={user.imageUrl}
                        alt={user.name}
                        className={`w-14 h-14 rounded-2xl border-2 ${styles.ring} object-cover`}
                      />
                    ) : (
                      <div
                        className={`w-14 h-14 rounded-2xl bg-[#07110e] border-2 ${styles.ring} flex items-center justify-center`}
                      >
                        <span className="text-emerald-400 font-bold text-lg">{user.name.charAt(0)}</span>
                      </div>
                    )}
                    <span
                      className={`absolute -top-2 -right-2 w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shadow ${styles.badge}`}
                    >
                      {idx + 1}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[11px] font-bold uppercase tracking-wider ${styles.accent}`}>
                        {styles.label}
                      </span>
                      {idx === 0 && <Crown size={13} className="text-yellow-400" />}
                    </div>
                    <p className="text-base font-bold text-white truncate">{user.name}</p>
                    <div className="flex items-center gap-3 mt-1 text-xs">
                      <span className="font-mono font-bold text-emerald-300">{user.hours}h</span>
                      <span className="text-slate-500">•</span>
                      <span className="inline-flex items-center gap-1 text-orange-400 font-semibold">
                        <Flame size={12} /> {user.streak ?? 0}d
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                  {user.isPublic || user.isCurrentUser ? (
                    <button
                      type="button"
                      onClick={() => openPublicProfile(user.userId)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-[#07110e]/80 hover:bg-emerald-500/15 border border-[#193329] hover:border-emerald-500/35 text-[11px] font-semibold text-slate-200 hover:text-emerald-300 transition-all cursor-pointer"
                    >
                      <Eye size={13} /> {user.isCurrentUser ? 'Meu Cartão' : 'Ver Perfil'}
                    </button>
                  ) : (
                    <span className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl bg-[#07110e]/50 border border-[#162d24] text-[11px] text-slate-500">
                      <Lock size={12} /> Privado
                    </span>
                  )}

                  {!user.isCurrentUser && (
                    <button
                      type="button"
                      onClick={() => openPokeModal(user)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-300 hover:text-[#05110d] border border-emerald-500/30 text-[11px] font-bold transition-all cursor-pointer"
                    >
                      <Hand size={13} /> Cutucar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* QUADROS PRINCIPAIS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* COLUNA ESQUERDA/CENTRO: CLASSIFICAÇÃO COMPLETA */}
        <div className="lg:col-span-2">
          <section className="bg-[#0d1c16]/90 border border-[#193329] rounded-3xl p-6 sm:p-8 shadow-xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                  <Zap size={18} />
                </div>
                Classificação em Tempo Real
              </h3>
              <span className="text-xs font-semibold text-slate-400 bg-[#07110e] border border-[#193329] px-3 py-1 rounded-full">
                {leaderboard.length} {leaderboard.length === 1 ? 'participante' : 'participantes'}
              </span>
            </div>

            <div className="space-y-3">
              {leaderboard.length === 0 ? (
                <div className="text-center py-12 bg-[#07110e]/60 rounded-2xl border border-dashed border-[#1b362c] px-4">
                  <p className="text-slate-400 text-sm">
                    Nenhum membro inscrito na Liga nesta semana ainda. Clique em &quot;Participar do Ranking&quot; acima para estrear!
                  </p>
                </div>
              ) : (
                leaderboard.map((user, idx) => {
                  const userStreak = user.streak ?? 0;

                  return (
                    <div
                      key={user.userId + idx}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border transition-all ${
                        user.isCurrentUser
                          ? 'bg-emerald-500/[0.07] border-emerald-500/35'
                          : idx === 0
                          ? 'bg-yellow-500/[0.06] border-yellow-500/30'
                          : idx === 1
                          ? 'bg-slate-400/[0.05] border-slate-400/20'
                          : idx === 2
                          ? 'bg-amber-700/[0.06] border-amber-700/25'
                          : 'bg-[#07110e] border-[#162d24] hover:border-emerald-500/30'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 flex-1 min-w-0">
                        <span
                          className={`w-6 text-center font-mono text-base sm:text-lg font-black shrink-0 ${
                            idx === 0
                              ? 'text-yellow-400'
                              : idx === 1
                              ? 'text-slate-300'
                              : idx === 2
                              ? 'text-amber-500'
                              : 'text-slate-500'
                          }`}
                        >
                          {idx + 1}
                        </span>

                        {user.imageUrl ? (
                          <img
                            src={user.imageUrl}
                            alt={user.name}
                            className="w-10 h-10 rounded-full border-2 border-[#1b362c] object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-[#0d1c16] border-2 border-[#1b362c] flex items-center justify-center shrink-0">
                            <span className="text-emerald-400 font-bold text-sm">{user.name.charAt(0)}</span>
                          </div>
                        )}

                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-slate-100 text-sm sm:text-base flex items-center gap-1.5 truncate">
                            <span className="truncate">{user.name}</span>
                            {user.isCurrentUser && (
                              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                                Você
                              </span>
                            )}
                            {idx === 0 && <Trophy size={14} className="text-yellow-400 shrink-0" />}
                            {idx === 1 && <Medal size={14} className="text-slate-300 shrink-0" />}
                            {idx === 2 && <Medal size={14} className="text-amber-500 shrink-0" />}
                          </span>

                          <div className="flex items-center gap-2 mt-1">
                            {user.isPublic || user.isCurrentUser ? (
                              <button
                                type="button"
                                onClick={() => openPublicProfile(user.userId)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
                              >
                                <Eye size={12} />
                                {user.isCurrentUser ? 'Ver meu cartão público' : 'Ver certificações'}
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                                <Lock size={11} /> Perfil privado
                              </span>
                            )}

                            {!user.isCurrentUser && (
                              <>
                                <span className="text-slate-700">•</span>
                                <button
                                  type="button"
                                  onClick={() => openPokeModal(user)}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-300 hover:text-emerald-300 transition-colors cursor-pointer"
                                >
                                  <Hand size={12} /> Cutucar
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-5 sm:gap-6 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/5">
                        <div className="flex items-center gap-1.5 w-12 justify-end" title="Dias seguidos de estudo">
                          <Flame size={16} className={userStreak > 0 ? 'text-orange-500' : 'text-slate-600'} />
                          <span className={`font-bold text-sm ${userStreak > 0 ? 'text-orange-400' : 'text-slate-600'}`}>
                            {userStreak}
                          </span>
                        </div>

                        <div className="flex flex-col items-end justify-center w-14" title="Tempo estudado hoje">
                          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">Hoje</span>
                          <span
                            className={`font-mono font-bold text-xs sm:text-sm ${
                              user.hoursToday > 0 ? 'text-emerald-400' : 'text-slate-600'
                            }`}
                          >
                            {user.hoursToday}h
                          </span>
                        </div>

                        <div className="flex flex-col items-end justify-center w-16" title="Total acumulado na semana">
                          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">Semana</span>
                          <span className="font-mono font-black text-slate-100 text-sm sm:text-base">{user.hours}h</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* COLUNA DIREITA: RELATÓRIO DA SEMANA ANTERIOR */}
        <div className="space-y-6">
          <section className="bg-[#0d1c16]/90 border border-[#193329] rounded-3xl p-6 shadow-xl relative overflow-hidden">
            <div className="pointer-events-none absolute top-0 right-0 w-28 h-28 bg-yellow-500/5 rounded-full blur-2xl -mr-6 -mt-6" />

            <h3 className="text-base font-bold text-white flex items-center gap-2 mb-5 border-b border-[#162d24] pb-3.5">
              <Award className="text-yellow-400" size={18} /> Semana Anterior
            </h3>

            {lastWeekReport ? (
              <div className="space-y-5">
                <div className="bg-gradient-to-b from-yellow-500/10 to-[#07110e] border border-yellow-500/25 p-5 rounded-2xl text-center">
                  <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">
                    {lastWeekReport.label}
                  </p>
                  <div className="flex items-center justify-center gap-2 mt-2">
                    <Trophy className="text-yellow-400" size={20} />
                    <h4 className="text-lg font-extrabold text-white">{lastWeekReport.winner}</h4>
                  </div>
                  <p className="text-[11px] text-emerald-300 font-semibold mt-2 bg-emerald-500/10 border border-emerald-500/20 px-3 py-0.5 rounded-full inline-block">
                    🏆 Campeão da Semana
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider px-1">
                    Colocação da Semana Passada
                  </p>
                  <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                    {lastWeekReport.standings.map((user, idx) => (
                      <div
                        key={'rep-' + idx}
                        className="flex items-center justify-between bg-[#07110e] px-3.5 py-2.5 rounded-xl border border-[#162d24] text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-slate-500 font-bold">{idx + 1}º</span>
                          {idx === 0 && <span className="text-sm leading-none">🏆</span>}
                          <span className="text-slate-200 font-medium truncate">{user.name}</span>
                        </div>
                        <span className="font-mono text-emerald-400 font-bold shrink-0">{user.hours}h</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 bg-[#07110e]/60 rounded-2xl border border-dashed border-[#1b362c] px-4">
                <div className="w-12 h-12 bg-[#0d1c16] border border-[#193329] rounded-2xl flex items-center justify-center mx-auto mb-3 text-lg">
                  🏆
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Nenhum relatório emitido ainda. A liga semanal está na primeira rodada!
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
