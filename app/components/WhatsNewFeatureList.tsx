"use client";

import { Compass, PlusCircle, Info, Trophy, Hand, Globe, type LucideIcon } from 'lucide-react';

interface FeatureHighlight {
  icon: LucideIcon;
  iconStyle: string;
  title: string;
  description: string;
}

const FEATURE_HIGHLIGHTS: FeatureHighlight[] = [
  {
    icon: Compass,
    iconStyle: 'bg-teal-500/15 border-teal-500/30 text-teal-300',
    title: 'Estudo Livre (Sem Certificação)',
    description: 'Registre sessões avulsas no cronômetro ou manualmente sem vincular a nenhuma prova.',
  },
  {
    icon: PlusCircle,
    iconStyle: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
    title: 'Lançamento Manual de Horas',
    description: 'Adicione horas e minutos estudados (inclusive de dias anteriores) direto no Dashboard.',
  },
  {
    icon: Info,
    iconStyle: 'bg-sky-500/15 border-sky-500/30 text-sky-300',
    title: 'Guia de Campos & Categorias (i)',
    description: 'Explicações rápidas em cada campo e categoria profissional, com foco em Meta da Trilha.',
  },
  {
    icon: Trophy,
    iconStyle: 'bg-yellow-500/15 border-yellow-500/30 text-yellow-300',
    title: 'Liga Semanal no Ranking',
    description: 'Disputa renovada toda semana (segunda a domingo), substituindo o ciclo antigo de 15 dias.',
  },
  {
    icon: Hand,
    iconStyle: 'bg-orange-500/15 border-orange-500/30 text-orange-300',
    title: 'Cutucadas & Aba Notificações',
    description: 'Envie incentivos ou desafios aos colegas no Ranking e gerencie seus avisos.',
  },
  {
    icon: Globe,
    iconStyle: 'bg-violet-500/15 border-violet-500/30 text-violet-300',
    title: 'Perfil Público com Privacidade',
    description: 'Exiba opcionalmente apenas trilhas ativas, ofensiva e horas — sem valores ou datas.',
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
            className="flex items-start gap-3 p-3 rounded-xl bg-[#06100c]/85 border border-[#173026] hover:border-emerald-500/25 transition-colors"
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
