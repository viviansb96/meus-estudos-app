"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  BookOpen,
  Plus,
  Save,
  X,
  Edit2,
  Trash2,
  Loader2,
  ChevronDown,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Award,
  Wallet,
  Layers,
  Search,
  Info,
  Globe,
  Lock,
  HelpCircle,
  Trophy,
  EyeOff,
  Eye,
} from 'lucide-react';
import { PROFESSIONAL_CATEGORIES } from '@/lib/categories';
import DateInputBR, { formatISOToBR } from '../components/DateInputBR';

interface EstudoItem {
  _id: string;
  name: string;
  categoryId?: { _id?: string; name?: string };
  status?: string;
  investment?: number;
  manualHours?: number;
  startDate?: string;
  endDate?: string;
  certificationDate?: string;
  expirationDate?: string;
  isPrivateOnProfile?: boolean;
}

// Formata número para notação monetária brasileira sem prefixo (ex: 1650.5 -> "1.650,50")
function numberToBRLInput(val?: number): string {
  if (!val || !Number.isFinite(val) || val <= 0) return '';
  return val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Converte string em notação brasileira (ex: "1.650,50" ou "850,00" ou "850") para Number
function parseBRLInputToNumber(raw: string): number {
  const cleaned = raw.replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return 0;

  if (cleaned.includes(',')) {
    // Notação brasileira com vírgula decimal: remove pontos de milhar e troca vírgula por ponto
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    const parsed = parseFloat(normalized);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }

  // Sem vírgula: verifica se os pontos são separadores de milhar (ex: "1.500")
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    const parsed = parseFloat(cleaned.replace(/\./g, ''));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }

  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function sanitizeBRLTyping(raw: string): string {
  // Permite apenas dígitos, ponto e uma única vírgula com até 2 casas decimais
  const onlyAllowed = raw.replace(/[^\d.,]/g, '');
  const commaParts = onlyAllowed.split(',');
  if (commaParts.length <= 1) {
    return onlyAllowed;
  }
  const integerPart = commaParts[0];
  const decimalPart = commaParts.slice(1).join('').replace(/\./g, '').slice(0, 2);
  return `${integerPart},${decimalPart}`;
}

function FieldInfo({ text }: { text: string }) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex items-center ml-1.5 align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label="Informação sobre este campo"
        className="w-4 h-4 rounded-full bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/35 text-emerald-300 inline-flex items-center justify-center transition-colors cursor-pointer"
      >
        <Info size={10} />
      </button>
      {open && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-2.5 rounded-xl bg-[#07140f] border border-emerald-500/35 text-[11px] font-normal normal-case tracking-normal text-slate-200 leading-relaxed shadow-2xl z-50 pointer-events-none">
          {text}
        </span>
      )}
    </span>
  );
}

export default function EstudosPage() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [showFormGuide, setShowFormGuide] = useState(false);
  const [expandedCatInfo, setExpandedCatInfo] = useState<string | null>(null);

  const [estudos, setEstudos] = useState<EstudoItem[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState('');

  // Configurações globais do usuário (Perfil Público + Participação no Ranking)
  const [isPublicProfile, setIsPublicProfile] = useState(false);
  const [participateInRanking, setParticipateInRanking] = useState(false);
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [togglingCertPrivacyId, setTogglingCertPrivacyId] = useState<string | null>(null);

  // Estados do Formulário Principal
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState(false);
  const [status, setStatus] = useState('Em Andamento');
  const [isPrivateOnProfile, setIsPrivateOnProfile] = useState(false);
  const [investmentText, setInvestmentText] = useState(''); // Em notação brasileira (ex: "1.650,00")
  const [formHours, setFormHours] = useState('');           // Horas inteiras
  const [formMinutes, setFormMinutes] = useState('');       // Minutos inteiros (0 a 59)
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [certificationDate, setCertificationDate] = useState('');
  const [expirationDate, setExpirationDate] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Modal de Adicionar Horas Rápido (Horas + Minutos intuitivos)
  const [addHoursPopup, setAddHoursPopup] = useState<{
    isOpen: boolean;
    estudo: EstudoItem | null;
    hours: string;
    minutes: string;
  }>({
    isOpen: false,
    estudo: null,
    hours: '',
    minutes: '',
  });
  const [deleteTarget, setDeleteTarget] = useState<EstudoItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const categoryMenuRef = useRef<HTMLDivElement>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3500);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (categoryMenuRef.current && !categoryMenuRef.current.contains(e.target as Node)) {
        setIsCategoryMenuOpen(false);
        setExpandedCatInfo(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchEstudos = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsLoadingData(true);
    try {
      const [resContents, resProfile] = await Promise.all([
        fetch('/api/contents'),
        fetch('/api/public-profile'),
      ]);

      const data = await resContents.json();
      if (Array.isArray(data.contents)) {
        const getPriority = (st?: string) => {
          if (st === 'Em Andamento') return 1;
          if (st === 'Pausada') return 2;
          if (st === 'Concluída') return 3;
          return 4;
        };
        const sortedContents = [...data.contents].sort((a, b) => getPriority(a.status) - getPriority(b.status));
        setEstudos(sortedContents);
      }

      if (resProfile.ok) {
        const profData = await resProfile.json();
        setIsPublicProfile(Boolean(profData.isPublic));
        setParticipateInRanking(Boolean(profData.participateInRanking));
      }
    } catch (error) {
      console.warn('Aviso ao carregar estudos:', error);
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchEstudos(false));
  }, [fetchEstudos]);

  const toggleProfileVisibility = async () => {
    if (isUpdatingSettings) return;
    setIsUpdatingSettings(true);
    const nextVal = !isPublicProfile;
    try {
      const res = await fetch('/api/public-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublic: nextVal }),
      });
      if (res.ok) {
        setIsPublicProfile(nextVal);
        showToast(
          nextVal
            ? 'Perfil Público ativado! Apenas certificações concluídas não privadas e suas horas ficam visíveis.'
            : 'Seu perfil voltou a ficar Privado.',
          'success'
        );
      } else {
        showToast('Não foi possível alterar a visibilidade do perfil.', 'error');
      }
    } catch {
      showToast('Erro de conexão ao atualizar perfil.', 'error');
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  const toggleRankingParticipation = async () => {
    if (isUpdatingSettings) return;
    setIsUpdatingSettings(true);
    const nextVal = !participateInRanking;
    try {
      const res = await fetch('/api/public-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participateInRanking: nextVal }),
      });
      if (res.ok) {
        setParticipateInRanking(nextVal);
        showToast(
          nextVal
            ? 'Você entrou na Liga Semanal do Ranking!'
            : 'Você saiu da classificação do Ranking.',
          'success'
        );
      } else {
        showToast('Não foi possível atualizar participação no Ranking.', 'error');
      }
    } catch {
      showToast('Erro de conexão.', 'error');
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  const handleToggleCertPrivacy = async (estudo: EstudoItem) => {
    if (togglingCertPrivacyId) return;
    setTogglingCertPrivacyId(estudo._id);
    const nextPrivate = !estudo.isPrivateOnProfile;

    try {
      const res = await fetch('/api/contents', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: estudo._id,
          isPrivateOnProfile: nextPrivate,
        }),
      });
      if (res.ok) {
        setEstudos((prev) =>
          prev.map((item) =>
            item._id === estudo._id ? { ...item, isPrivateOnProfile: nextPrivate } : item
          )
        );
        showToast(
          nextPrivate
            ? `"${estudo.name}" agora está privada e oculta do seu Perfil Público.`
            : `"${estudo.name}" agora está visível no seu Perfil Público!`,
          'success'
        );
      } else {
        showToast('Erro ao atualizar privacidade da certificação.', 'error');
      }
    } catch {
      showToast('Erro de conexão.', 'error');
    } finally {
      setTogglingCertPrivacyId(null);
    }
  };

  // Exibe datas sempre em dd/mm/yyyy
  const formatDate = (dateString?: string) => {
    if (!dateString) return '—';
    const br = formatISOToBR(dateString);
    return br || '—';
  };

  const formatCurrencyBRL = (value = 0) =>
    Number(value || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatHoursMinutes = (decimalHours = 0) => {
    const totalMinutes = Math.round(decimalHours * 60);
    const hrs = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return `${hrs}h ${mins.toString().padStart(2, '0')}m`;
  };

  const getExpirationAlert = (dateString?: string) => {
    if (!dateString) return null;

    const today = new Date();
    const expDate = new Date(dateString);
    const diffTime = expDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return (
        <span className="text-red-400 font-bold inline-flex items-center gap-1 text-[10px] mt-1.5 bg-red-500/10 px-2 py-0.5 rounded-md border border-red-500/25 w-fit animate-pulse">
          <AlertTriangle size={11} /> EXPIRADA
        </span>
      );
    } else if (diffDays <= 90) {
      return (
        <span className="text-amber-400 font-bold inline-flex items-center gap-1 text-[10px] mt-1.5 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/25 w-fit">
          <AlertTriangle size={11} /> EXPIRA EM BREVE
        </span>
      );
    }
    return null;
  };

  const getStatusBadgeStyle = (st?: string) => {
    if (st === 'Concluída') {
      return 'text-sky-300 bg-sky-500/10 border-sky-500/25';
    }
    if (st === 'Pausada') {
      return 'text-amber-300 bg-amber-500/10 border-amber-500/25';
    }
    return 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25';
  };

  const handleEdit = (estudo: EstudoItem) => {
    setEditingId(estudo._id);
    setName(estudo.name);
    setCategoryName(estudo.categoryId?.name || '');
    setStatus(estudo.status || 'Em Andamento');
    setIsPrivateOnProfile(Boolean(estudo.isPrivateOnProfile));
    setInvestmentText(numberToBRLInput(estudo.investment));

    const totalMins = Math.round((estudo.manualHours || 0) * 60);
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    setFormHours(hrs > 0 ? String(hrs) : mins > 0 ? '0' : '');
    setFormMinutes(mins > 0 ? String(mins) : '');

    setStartDate(estudo.startDate ? estudo.startDate.split('T')[0] : '');
    setEndDate(estudo.endDate ? estudo.endDate.split('T')[0] : '');
    setCertificationDate(estudo.certificationDate ? estudo.certificationDate.split('T')[0] : '');
    setExpirationDate(estudo.expirationDate ? estudo.expirationDate.split('T')[0] : '');
    setIsFormOpen(true);
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCategoryName('');
    setStatus('Em Andamento');
    setIsPrivateOnProfile(false);
    setInvestmentText('');
    setFormHours('');
    setFormMinutes('');
    setStartDate('');
    setEndDate('');
    setCertificationDate('');
    setExpirationDate('');
    setIsFormOpen(false);
    setIsCategoryMenuOpen(false);
    setExpandedCatInfo(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('O nome do estudo/trilha é obrigatório.', 'error');
      return;
    }

    const hrsInt = Math.max(0, parseInt(formHours || '0', 10) || 0);
    const minsInt = Math.max(0, parseInt(formMinutes || '0', 10) || 0);
    const computedManualHours = hrsInt + minsInt / 60;
    const parsedInvestment = parseBRLInputToNumber(investmentText);

    setIsSaving(true);

    const bodyData = {
      id: editingId,
      name: name.trim(),
      categoryName: categoryName || 'Estudo Livre & Geral',
      status,
      isPrivateOnProfile: status === 'Concluída' ? isPrivateOnProfile : false,
      investment: parsedInvestment,
      manualHours: computedManualHours,
      startDate,
      endDate,
      certificationDate,
      expirationDate,
    };

    try {
      const res = await fetch('/api/contents', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData),
      });
      if (res.ok) {
        showToast(editingId ? 'Registro atualizado com sucesso!' : 'Nova trilha cadastrada!', 'success');
        resetForm();
        fetchEstudos();
      } else {
        const errData = await res.json().catch(() => null);
        showToast(errData?.error || 'Erro ao salvar registro.', 'error');
      }
    } catch (error) {
      console.error(error);
      showToast('Erro de conexão ao salvar.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/contents?id=${deleteTarget._id}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('Registro excluído com sucesso.', 'success');
        setDeleteTarget(null);
        fetchEstudos();
      } else {
        const errData = await res.json().catch(() => null);
        showToast(errData?.error || 'Erro ao excluir registro.', 'error');
      }
    } catch (error) {
      console.error(error);
      showToast('Erro de conexão ao excluir.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleAddHoursSubmit = async () => {
    const h = Math.max(0, parseInt(addHoursPopup.hours || '0', 10) || 0);
    const m = Math.max(0, parseInt(addHoursPopup.minutes || '0', 10) || 0);
    const hoursToAdd = h + m / 60;

    if (!addHoursPopup.estudo || hoursToAdd <= 0) {
      showToast('Informe ao menos horas ou minutos para somar.', 'error');
      return;
    }

    setIsSaving(true);
    const currentTotal = addHoursPopup.estudo.manualHours || 0;
    const newTotal = currentTotal + hoursToAdd;

    try {
      const res = await fetch('/api/contents', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: addHoursPopup.estudo._id,
          manualHours: newTotal,
        }),
      });
      if (res.ok) {
        const addedLabel = `${h > 0 ? `${h}h ` : ''}${m > 0 ? `${m}m` : ''}`.trim();
        showToast(`+${addedLabel} adicionadas em "${addHoursPopup.estudo.name}"!`, 'success');
        setAddHoursPopup({ isOpen: false, estudo: null, hours: '', minutes: '' });
        fetchEstudos();
      } else {
        const errData = await res.json().catch(() => null);
        showToast(errData?.error || 'Erro ao adicionar horas.', 'error');
      }
    } catch (error) {
      console.error(error);
      showToast('Erro de conexão.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const addQuickPopupMinutes = (minsToAdd: number) => {
    setAddHoursPopup((prev) => {
      const currTotalMins =
        Math.max(0, parseInt(prev.hours || '0', 10) || 0) * 60 +
        Math.max(0, parseInt(prev.minutes || '0', 10) || 0);
      const nextMins = currTotalMins + minsToAdd;
      return {
        ...prev,
        hours: String(Math.floor(nextMins / 60)),
        minutes: String(nextMins % 60),
      };
    });
  };

  const totalInProgress = estudos.filter((e) => (e.status || 'Em Andamento') === 'Em Andamento').length;
  const totalCompleted = estudos.filter((e) => e.status === 'Concluída').length;
  const totalHoursAll = estudos.reduce((acc, curr) => acc + (curr.manualHours || 0), 0);
  const totalInvestment = estudos.reduce((acc, curr) => acc + (curr.investment || 0), 0);

  const filteredEstudos = estudos.filter((item) => {
    const matchesStatus = statusFilter === 'Todos' || (item.status || 'Em Andamento') === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      (item.categoryId?.name || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const selectedCategoryMeta = PROFESSIONAL_CATEGORIES.find((c) => c.name === categoryName);

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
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

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="bg-[#0d1d17] border border-red-500/20 p-6 rounded-3xl w-full max-w-sm shadow-2xl relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 bg-red-500" />
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400">
                <Trash2 size={20} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Excluir Registro?</h3>
                <p className="text-xs text-slate-400 truncate max-w-[210px]">{deleteTarget.name}</p>
              </div>
            </div>
            <p className="text-sm text-slate-300/90 mb-6 leading-relaxed">
              Tem certeza que deseja remover este estudo permanentemente da sua lista?
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-300 bg-[#08120e] border border-[#1b362c] hover:bg-[#132820] hover:text-white transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-500 transition-all shadow-lg shadow-red-600/20 cursor-pointer"
              >
                {isDeleting ? 'Excluindo...' : 'Excluir'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POPUP DE ADICIONAR HORAS E MINUTOS INTUITIVO */}
      {addHoursPopup.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="bg-[#0d1d17] border border-emerald-500/20 p-6 rounded-3xl w-full max-w-[360px] shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 to-teal-400" />

            <div className="flex items-start justify-between gap-2 mb-1">
              <h3 className="text-lg font-bold text-white">Somar Tempo na Trilha</h3>
              <button
                type="button"
                onClick={() => setAddHoursPopup({ isOpen: false, estudo: null, hours: '', minutes: '' })}
                className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-5">
              Em <strong className="text-emerald-400 block truncate mt-0.5 text-sm">{addHoursPopup.estudo?.name}</strong>
            </p>

            <div className="grid grid-cols-4 gap-2 mb-4">
              {[
                { label: '+30m', mins: 30 },
                { label: '+1h', mins: 60 },
                { label: '+2h', mins: 120 },
                { label: '+5h', mins: 300 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => addQuickPopupMinutes(preset.mins)}
                  className="bg-[#07110e] border border-[#193329] hover:border-emerald-500/50 hover:bg-emerald-500/10 text-emerald-300 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="flex items-center gap-2 bg-[#07110e] border border-[#193329] rounded-2xl px-3.5 py-2.5 focus-within:border-emerald-500/60 transition-colors">
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={addHoursPopup.hours}
                  onChange={(e) => setAddHoursPopup({ ...addHoursPopup, hours: e.target.value })}
                  className="w-full bg-transparent text-white text-center text-2xl font-mono font-bold outline-none"
                  placeholder="0"
                  autoFocus
                />
                <span className="text-slate-500 font-bold text-xs uppercase">hrs</span>
              </div>

              <div className="flex items-center gap-2 bg-[#07110e] border border-[#193329] rounded-2xl px-3.5 py-2.5 focus-within:border-emerald-500/60 transition-colors">
                <input
                  type="number"
                  min="0"
                  max="59"
                  step="1"
                  value={addHoursPopup.minutes}
                  onChange={(e) => setAddHoursPopup({ ...addHoursPopup, minutes: e.target.value })}
                  className="w-full bg-transparent text-white text-center text-2xl font-mono font-bold outline-none"
                  placeholder="0"
                />
                <span className="text-slate-500 font-bold text-xs uppercase">min</span>
              </div>
            </div>

            <div className="flex justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setAddHoursPopup({ isOpen: false, estudo: null, hours: '', minutes: '' })}
                className="flex-1 py-2.5 text-slate-400 hover:text-white hover:bg-white/5 rounded-xl transition-colors font-medium text-sm cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleAddHoursSubmit}
                disabled={isSaving}
                className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-[#05110d] font-bold py-2.5 rounded-xl transition-all shadow-lg shadow-emerald-500/20 text-sm cursor-pointer"
              >
                {isSaving ? 'Salvando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CABEÇALHO + CONTROLES DE RANKING OPCIONAL & PERFIL PÚBLICO */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-[#0d1c16]/90 border border-[#193329] rounded-3xl px-6 py-5 shadow-lg">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Trilhas & <span className="text-emerald-400">Certificações</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Gerencie suas trilhas e escolha quais certificações concluídas deseja exibir no seu Perfil Público.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Toggle de Participação no Ranking */}
          <div className="flex items-center gap-2 bg-[#07110e] border border-[#193329] px-3.5 py-2 rounded-2xl">
            <button
              type="button"
              onClick={toggleRankingParticipation}
              disabled={isUpdatingSettings}
              className="flex items-center gap-2 text-xs font-semibold cursor-pointer"
            >
              <Trophy size={14} className={participateInRanking ? 'text-yellow-400' : 'text-slate-500'} />
              <span className={participateInRanking ? 'text-yellow-300' : 'text-slate-300'}>
                Ranking: {participateInRanking ? 'Participando' : 'Fora'}
              </span>
              <span
                className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                  participateInRanking ? 'bg-emerald-500 justify-end' : 'bg-slate-700 justify-start'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
              </span>
            </button>
            <FieldInfo text="Participar do Ranking é opcional. Quando desativado, seu nome e suas horas não aparecem na classificação da Liga Semanal." />
          </div>

          {/* Toggle de Perfil Público */}
          <div className="flex items-center gap-2 bg-[#07110e] border border-[#193329] px-3.5 py-2 rounded-2xl">
            <button
              type="button"
              onClick={toggleProfileVisibility}
              disabled={isUpdatingSettings}
              className="flex items-center gap-2 text-xs font-semibold cursor-pointer"
            >
              {isPublicProfile ? (
                <Globe size={15} className="text-emerald-400" />
              ) : (
                <Lock size={15} className="text-slate-400" />
              )}
              <span className={isPublicProfile ? 'text-emerald-300' : 'text-slate-300'}>
                Perfil {isPublicProfile ? 'Público' : 'Privado'}
              </span>
              <span
                className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                  isPublicProfile ? 'bg-emerald-500 justify-end' : 'bg-slate-700 justify-start'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
              </span>
            </button>
            <FieldInfo text="Quando Público, outros membros veem SOMENTE suas certificações concluídas que não estiverem marcadas como privadas, além de ofensiva e horas. Estudos em andamento, pausados, valores e datas jamais aparecem." />
          </div>

          {!isFormOpen ? (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setIsFormOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-[#05110d] font-bold text-sm px-5 py-2.5 rounded-2xl shadow-lg shadow-emerald-500/20 transition-all shrink-0 cursor-pointer"
            >
              <Plus size={18} /> Novo Registro
            </button>
          ) : (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center justify-center gap-2 bg-[#0a1813] hover:bg-[#132920] text-slate-300 font-semibold text-sm px-5 py-2.5 rounded-2xl border border-[#1d3a2f] transition-all shrink-0 cursor-pointer"
            >
              <X size={18} /> Fechar Formulário
            </button>
          )}
        </div>
      </div>

      {/* CARDS DE RESUMO (KPIs) */}
      {!isFormOpen && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#0d1c16]/90 border border-[#193329] rounded-3xl p-4 sm:p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Em Andamento</p>
              <p className="text-2xl font-bold text-white mt-1">{totalInProgress}</p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Layers size={20} />
            </div>
          </div>

          <div className="bg-[#0d1c16]/90 border border-[#193329] rounded-3xl p-4 sm:p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Concluídas</p>
              <p className="text-2xl font-bold text-white mt-1">{totalCompleted}</p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
              <Award size={20} />
            </div>
          </div>

          <div className="bg-[#0d1c16]/90 border border-[#193329] rounded-3xl p-4 sm:p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Carga nas Trilhas</p>
              <p className="text-2xl font-bold text-white mt-1">{formatHoursMinutes(totalHoursAll)}</p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
              <Clock size={20} />
            </div>
          </div>

          <div className="bg-[#0d1c16]/90 border border-[#193329] rounded-3xl p-4 sm:p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Investimento Privado</p>
              <p className="text-xl sm:text-2xl font-bold text-white mt-1">
                {formatCurrencyBRL(totalInvestment)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Wallet size={20} />
            </div>
          </div>
        </div>
      )}

      {/* ÁREA PRINCIPAL: FORMULÁRIO OU TABELA */}
      {isFormOpen ? (
        <section className="bg-[#0d1c16]/95 border border-emerald-500/20 rounded-3xl p-6 sm:p-8 shadow-2xl max-w-4xl mx-auto relative">
          <div className="absolute inset-x-0 top-0 h-1 rounded-t-3xl bg-gradient-to-r from-emerald-400 via-teal-400 to-emerald-500" />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
                <BookOpen size={18} />
              </div>
              {editingId ? 'Editar Trilha / Certificação' : 'Cadastrar Trilha / Certificação'}
            </h2>

            <button
              type="button"
              onClick={() => setShowFormGuide((v) => !v)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer self-start sm:self-auto ${
                showFormGuide
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  : 'bg-[#07110e] border-[#193329] text-slate-300 hover:border-emerald-500/35'
              }`}
            >
              <HelpCircle size={15} className="text-emerald-400" />
              {showFormGuide ? 'Ocultar guia dos campos' : 'Como preencher cada campo?'}
            </button>
          </div>

          {showFormGuide && (
            <div className="mb-6 p-4 rounded-2xl bg-emerald-500/[0.06] border border-emerald-500/25 text-xs text-slate-300 space-y-2 animate-in fade-in duration-200">
              <p className="font-bold text-emerald-300 flex items-center gap-1.5">
                <Info size={14} /> Dicas rápidas de preenchimento:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-slate-300/90 leading-relaxed">
                <li>
                  <strong>Apenas o Nome é obrigatório.</strong> Todas as datas seguem o formato brasileiro <code>dd/mm/aaaa</code> (clique em qualquer área do campo para abrir o calendário ou digite os números).
                </li>
                <li>
                  <strong>Horas e Minutos separados:</strong> informe horas e minutos livremente, sem precisar calcular casas decimais.
                </li>
                <li>
                  <strong>Investimento em Reais (R$):</strong> utilize vírgula para os centavos (ex: <code>1.650,00</code> ou <code>850,50</code>).
                </li>
              </ul>
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center">
                Nome da Certificação ou Trilha *
                <FieldInfo text="Título do exame, curso, idioma ou trilha de estudo (ex: Zscaler ZTDE, CompTIA Security+, Inglês Técnico)." />
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: CompTIA Security+, Zscaler ZTDE..."
                className="w-full bg-[#07110e] border border-[#193329] focus:border-emerald-500/60 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 outline-none transition-colors"
                required
              />
            </div>

            {/* CATEGORIA COM ÍCONE DE INFO EM CADA OPÇÃO */}
            <div ref={categoryMenuRef} className="space-y-1.5 relative">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center">
                Categoria
                <FieldInfo text="Classifica a modalidade do estudo. Abra a lista e clique no ícone (i) de cada categoria para ver exemplos." />
              </label>
              <button
                type="button"
                onClick={() => setIsCategoryMenuOpen(!isCategoryMenuOpen)}
                className="flex items-center justify-between w-full bg-[#07110e] border border-[#193329] hover:border-emerald-500/40 px-4 py-2.5 rounded-xl text-left outline-none transition-colors cursor-pointer"
              >
                <span className={`text-sm truncate pr-2 ${categoryName ? 'text-slate-100' : 'text-slate-500'}`}>
                  {categoryName || 'Selecione uma categoria...'}
                </span>
                <ChevronDown
                  size={16}
                  className={`text-slate-400 shrink-0 transition-transform ${isCategoryMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {selectedCategoryMeta && !isCategoryMenuOpen && (
                <p className="text-[11px] text-slate-400 leading-snug pt-0.5">
                  {selectedCategoryMeta.description}
                </p>
              )}

              {isCategoryMenuOpen && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-[#08130f] border border-emerald-500/30 rounded-2xl shadow-2xl overflow-hidden z-40 max-h-80 overflow-y-auto">
                  {PROFESSIONAL_CATEGORIES.map((cat) => {
                    const isInfoOpen = expandedCatInfo === cat.name;
                    return (
                      <div key={cat.name} className="border-b border-[#142921] last:border-b-0">
                        <div className="flex items-center justify-between hover:bg-emerald-500/10 transition-colors">
                          <button
                            type="button"
                            onClick={() => {
                              setCategoryName(cat.name);
                              setIsCategoryMenuOpen(false);
                              setExpandedCatInfo(null);
                            }}
                            className="flex-1 px-4 py-3 text-sm text-left text-slate-200 font-medium cursor-pointer"
                          >
                            {cat.name}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedCatInfo(isInfoOpen ? null : cat.name);
                            }}
                            title="Para que serve esta categoria?"
                            className={`mr-3 w-6 h-6 rounded-full border inline-flex items-center justify-center transition-colors cursor-pointer ${
                              isInfoOpen
                                ? 'bg-emerald-500 text-[#05110d] border-emerald-400'
                                : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                            }`}
                          >
                            <Info size={12} />
                          </button>
                        </div>

                        {isInfoOpen && (
                          <div className="px-4 pb-3 pt-1 bg-[#060f0c] text-[11px] text-slate-300 space-y-1">
                            <p>{cat.description}</p>
                            <p className="text-emerald-400/90 font-medium">{cat.examples}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center">
                Status
                <FieldInfo text="'Em Andamento' disponibiliza no cronômetro do Dashboard (privado). 'Concluída' habilita para exibição no seu Perfil Público (podendo ser privada individualmente)." />
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full bg-[#07110e] border border-[#193329] focus:border-emerald-500/60 rounded-xl px-4 py-2.5 text-sm text-slate-100 outline-none transition-colors"
              >
                <option value="Em Andamento">Em Andamento</option>
                <option value="Concluída">Concluída</option>
                <option value="Pausada">Pausada</option>
              </select>
            </div>

            {/* HORAS E MINUTOS SEPARADOS E INTUITIVOS (sem validação decimal travada!) */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center">
                Tempo Acumulado na Trilha
                <FieldInfo text="Informe horas e minutos separadamente (ex: 48 horas e 15 minutos). As sessões do cronômetro e lançamentos manuais vinculados também somam aqui automaticamente." />
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex items-center bg-[#07110e] border border-[#193329] focus-within:border-emerald-500/60 rounded-xl px-3.5 py-2.5 transition-colors">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={formHours}
                    onChange={(e) => setFormHours(e.target.value)}
                    className="w-full bg-transparent text-sm font-mono text-slate-100 placeholder:text-slate-600 outline-none"
                    placeholder="0"
                  />
                  <span className="text-xs font-bold text-slate-500 ml-1.5">horas</span>
                </div>
                <div className="flex items-center bg-[#07110e] border border-[#193329] focus-within:border-emerald-500/60 rounded-xl px-3.5 py-2.5 transition-colors">
                  <input
                    type="number"
                    min="0"
                    max="59"
                    step="1"
                    value={formMinutes}
                    onChange={(e) => setFormMinutes(e.target.value)}
                    className="w-full bg-transparent text-sm font-mono text-slate-100 placeholder:text-slate-600 outline-none"
                    placeholder="0"
                  />
                  <span className="text-xs font-bold text-slate-500 ml-1.5">min</span>
                </div>
              </div>
            </div>

            {/* Opção de privar individualmente quando o status é Concluída */}
            {status === 'Concluída' && (
              <div className="md:col-span-2 flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#07110e] border border-sky-500/25">
                <div className="flex items-start gap-3">
                  <div
                    className={`p-2 rounded-xl border mt-0.5 ${
                      isPrivateOnProfile
                        ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                        : 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                    }`}
                  >
                    {isPrivateOnProfile ? <EyeOff size={16} /> : <Eye size={16} />}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">
                      {isPrivateOnProfile
                        ? 'Certificação Privada (oculta do seu Perfil Público)'
                        : 'Visível no seu Perfil Público (se o perfil estiver público)'}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Somente certificações concluídas aparecem no seu Perfil Público. Ative ao lado caso queira ocultar especificamente esta conquista.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsPrivateOnProfile((v) => !v)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border shrink-0 transition-all cursor-pointer ${
                    isPrivateOnProfile
                      ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                      : 'bg-sky-500/15 border-sky-500/35 text-sky-300'
                  }`}
                >
                  {isPrivateOnProfile ? 'Privada no Perfil' : 'Privar no Perfil'}
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center">
                Data de Início
                <FieldInfo text="Data em que você começou a estudar para esta trilha ou certificação (formato dd/mm/aaaa)." />
              </label>
              <DateInputBR value={startDate} onChange={setStartDate} />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center">
                Meta de Conclusão da Trilha
                <FieldInfo text="Sua meta pessoal para finalizar o estudo desta trilha ou realizar a prova. Essa data também fica visível para consulta no seu Dashboard." />
              </label>
              <DateInputBR value={endDate} onChange={setEndDate} />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center">
                Data da Certificação (Aprovação)
                <FieldInfo text="Opcional. Preencha quando conquistar a aprovação na prova oficial ou emitir o certificado final (dd/mm/aaaa)." />
              </label>
              <DateInputBR value={certificationDate} onChange={setCertificationDate} />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center">
                Validade / Data de Expiração
                <FieldInfo text="Opcional. Informe quando a certificação expira (dd/mm/aaaa) para receber um alerta automático de renovação com 90 dias de antecedência." />
              </label>
              <DateInputBR value={expirationDate} onChange={setExpirationDate} />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center">
                Investimento Total (R$) — Privado
                <FieldInfo text="Informe em notação brasileira usando vírgula para centavos (ex: 850,00 ou 1.650,50). Este dado é estritamente privado." />
              </label>
              <div className="flex items-center w-full md:w-1/2 bg-[#07110e] border border-[#193329] focus-within:border-emerald-500/60 rounded-xl px-4 py-2.5 transition-colors">
                <span className="text-sm font-bold text-emerald-400/90 mr-2 select-none">R$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={investmentText}
                  onChange={(e) => setInvestmentText(sanitizeBRLTyping(e.target.value))}
                  onBlur={() => {
                    const num = parseBRLInputToNumber(investmentText);
                    setInvestmentText(num > 0 ? numberToBRLInput(num) : '');
                  }}
                  className="w-full bg-transparent text-sm font-mono text-slate-100 placeholder:text-slate-600 outline-none"
                  placeholder="Ex: 850,00 ou 1.650,50"
                />
              </div>
            </div>

            <div className="md:col-span-2 flex justify-end gap-3 pt-3 border-t border-[#162d24]">
              <button
                type="button"
                onClick={resetForm}
                className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-[#05110d] font-bold text-sm px-6 py-2.5 rounded-xl shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
              >
                <Save size={17} /> {isSaving ? 'Salvando...' : 'Salvar Registro'}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section className="bg-[#0d1c16]/90 border border-[#193329] rounded-3xl shadow-xl overflow-hidden">
          {/* BARRA DE FILTROS & BUSCA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:px-6 border-b border-[#162d24] bg-[#091510]/60">
            <div className="flex flex-wrap items-center gap-1.5">
              {['Todos', 'Em Andamento', 'Pausada', 'Concluída'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    statusFilter === tab
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent hover:bg-white/[0.03]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar trilha ou categoria..."
                className="w-full bg-[#07110e] border border-[#193329] focus:border-emerald-500/50 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 outline-none transition-colors"
              />
            </div>
          </div>

          {isLoadingData ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 className="animate-spin text-emerald-400" size={32} />
              <p className="text-xs text-slate-500">Carregando suas trilhas...</p>
            </div>
          ) : filteredEstudos.length === 0 ? (
            <div className="text-center py-16 px-4">
              <p className="text-slate-400 text-sm font-medium">
                {estudos.length === 0
                  ? 'Nenhuma trilha cadastrada ainda. Clique em "Novo Registro" para começar.'
                  : 'Nenhum registro encontrado para este filtro.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-[#08120e] border-b border-[#162d24] text-[11px] uppercase text-slate-500 font-bold tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Trilha & Categoria</th>
                    <th className="px-6 py-4">Status & Perfil</th>
                    <th className="px-6 py-4">Início & Meta</th>
                    <th className="px-6 py-4">Certificação / Validade</th>
                    <th className="px-6 py-4 text-center">Investimento</th>
                    <th className="px-6 py-4 text-center">Horas</th>
                    <th className="px-6 py-4 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#152b22]">
                  {filteredEstudos.map((estudo) => {
                    const isCompleted = estudo.status === 'Concluída';
                    const isPrivateCert = Boolean(estudo.isPrivateOnProfile);

                    return (
                      <tr key={estudo._id} className="hover:bg-emerald-500/[0.03] transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-bold text-slate-100 text-base">{estudo.name}</p>
                          <p className="text-xs text-emerald-400/80 mt-0.5">{estudo.categoryId?.name || '—'}</p>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1.5">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${getStatusBadgeStyle(
                                estudo.status
                              )}`}
                            >
                              {estudo.status || 'Em Andamento'}
                            </span>

                            {isCompleted && (
                              <button
                                type="button"
                                onClick={() => handleToggleCertPrivacy(estudo)}
                                disabled={togglingCertPrivacyId === estudo._id}
                                title={
                                  isPrivateCert
                                    ? 'Oculta do seu Perfil Público. Clique para tornar visível.'
                                    : 'Visível no seu Perfil Público. Clique para privar esta certificação.'
                                }
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-all cursor-pointer ${
                                  isPrivateCert
                                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
                                    : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/20'
                                }`}
                              >
                                {isPrivateCert ? (
                                  <>
                                    <Lock size={10} /> Privada no Perfil
                                  </>
                                ) : (
                                  <>
                                    <Globe size={10} /> Visível no Perfil
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-xs font-mono">
                          <div className="text-slate-300">
                            <span className="font-sans text-slate-500">Início: </span>
                            {formatDate(estudo.startDate)}
                          </div>
                          <div className="text-slate-300 mt-1">
                            <span className="font-sans text-slate-500">Meta: </span>
                            {formatDate(estudo.endDate)}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-xs font-mono">
                          <div className="text-slate-300">
                            <span className="font-sans text-slate-500">Cert.: </span>
                            {formatDate(estudo.certificationDate)}
                          </div>
                          <div className="text-slate-300 mt-1">
                            <span className="font-sans text-slate-500">Exp.: </span>
                            {formatDate(estudo.expirationDate)}
                          </div>
                          <div className="font-sans">{getExpirationAlert(estudo.expirationDate)}</div>
                        </td>
                        <td className="px-6 py-4 text-center font-mono font-medium whitespace-nowrap">
                          {estudo.investment ? formatCurrencyBRL(estudo.investment) : '—'}
                        </td>
                        <td className="px-6 py-4 text-center whitespace-nowrap">
                          <span className="bg-[#07110e] px-3 py-1.5 rounded-xl border border-[#193329] text-emerald-300 font-mono font-bold text-xs inline-flex items-center gap-1">
                            {formatHoursMinutes(estudo.manualHours || 0)}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => setAddHoursPopup({ isOpen: true, estudo, hours: '', minutes: '' })}
                              className="bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500 hover:text-[#06110d] p-2 rounded-xl border border-emerald-500/25 transition-all cursor-pointer"
                              title="Somar Horas e Minutos"
                            >
                              <Plus size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEdit(estudo)}
                              className="text-slate-400 hover:text-emerald-300 bg-[#07110e] hover:border-emerald-500/35 p-2 rounded-xl border border-[#193329] transition-all cursor-pointer"
                              title="Editar"
                            >
                              <Edit2 size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(estudo)}
                              className="text-slate-400 hover:text-red-400 bg-[#07110e] hover:border-red-500/35 p-2 rounded-xl border border-[#193329] transition-all cursor-pointer"
                              title="Excluir"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
