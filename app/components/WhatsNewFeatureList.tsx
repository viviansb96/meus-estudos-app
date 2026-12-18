"use client";

import {
  Compass,
  PlusCircle,
  Info,
  Trophy,
  UserCheck,
  Hand,
  Award,
  type LucideIcon,
} from 'lucide-react';

interface FeatureHighlight {
  icon: LucideIcon;
  iconStyle: string;
  title: string;
  description: string;
  fullWidth?: boolean;
}

const FEATURE_HIGHLIGHTS: FeatureHighlight[] = [
  {
    icon: UserCheck,
    iconStyle: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
    title: 'Participação Opcional no Ranking',
    description: 'Você decide livremente se quer entrar ou sair da classificação da Liga Semanal quando quiser.',
  },
  {
    icon: Award,
    iconStyle: 'bg-violet-500/15 border-violet-500/35 text-violet-300',
    title: 'Perfil Público de Concluídas + Privacidade',
    description: 'Exibe somente certificações concluídas e permite privar qualquer conquista individualmente.',
  },
  {
    icon: Trophy,
    iconStyle: 'bg-yellow-500/15 border-yellow-500/30 text-yellow-300',
    title: 'Liga Semanal (Segunda a Domingo)',
    description: 'Ciclo ágil renovado toda semana com pódio Top 3 e histórico do Campeão da Semana Anterior.',
  },
  {
    icon: Hand,
    iconStyle: 'bg-orange-500/15 border-orange-500/30 text-orange-300',
    title: 'Cutucadas & Aba Notificações',
    description: 'Mande incentivos ou desafios aos colegas no Ranking e acompanhe tudo na Central de Notificações.',
  },
  {
    icon: Compass,
    iconStyle: 'bg-teal-500/15 border-teal-500/30 text-teal-300',
    title: 'Estudo Livre (Sem Certificação)',
    description: 'Registre sessões avulsas no cronômetro ou manualmente sem precisar vincular a uma certificação.',
  },
  {
    icon: PlusCircle,
    iconStyle: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
    title: 'Lançamento Manual de Horas',
    description: 'Adicione horas e minutos estudados (inclusive de dias anteriores) direto pelo Dashboard.',
  },
  {
    icon: Info,
    iconStyle: 'bg-sky-500/15 border-sky-500/30 text-sky-300',
    title: 'Guia de Campos & Novas Categorias (i)',
    description: 'Ícones explicativos (i) em todos os campos e categorias profissionais, com foco em Meta da Trilha.',
    fullWidth: true,
  },
];

export default function WhatsNewFeatureList() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
      {FEATURE_HIGHLIGHTS.map((feat) => {
        const Icon = feat.icon;
        return (
          <div
            key={feat.title}
            className={`flex items-start gap-3 p-3 rounded-xl bg-[#06100c]/85 border border-[#173026] hover:border-emerald-500/25 transition-colors ${
              feat.fullWidth ? 'sm:col-span-2' : ''
            }`}
          >
            <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${feat.iconStyle}`}>
              <Icon size={15} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-100 leading-snug">{feat.title}</p>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{feat.description}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
