"use client";

import { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface DateInputBRProps {
  value: string; // Formato ISO: YYYY-MM-DD ou ""
  onChange: (isoDate: string) => void;
  max?: string; // Formato ISO opcional: YYYY-MM-DD
  placeholder?: string;
  required?: boolean;
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const WEEK_DAYS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

export function formatISOToBR(iso?: string | null): string {
  if (!iso) return '';
  const clean = iso.split('T')[0];
  const parts = clean.split('-');
  if (parts.length !== 3) return '';
  const [y, m, d] = parts;
  if (!y || !m || !d) return '';
  return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
}

function parseValidDigitsToISO(digits: string): string | null {
  if (digits.length !== 8) return null;
  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4, 8));

  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1) return null;
  const maxDayInMonth = new Date(year, month, 0).getDate();
  if (day > maxDayInMonth) return null;

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function maskDigitsBR(digits: string): string {
  const clean = digits.replace(/\D/g, '').slice(0, 8);
  if (clean.length <= 2) return clean;
  if (clean.length <= 4) return `${clean.slice(0, 2)}/${clean.slice(2)}`;
  return `${clean.slice(0, 2)}/${clean.slice(2, 4)}/${clean.slice(4)}`;
}

export default function DateInputBR({
  value,
  onChange,
  max,
  placeholder = 'dd/mm/aaaa',
  required = false,
}: DateInputBRProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [draftText, setDraftText] = useState<string | null>(null);

  // Mês e ano exibidos no calendário aberto
  const getInitialView = (isoValue: string) => {
    const clean = isoValue ? isoValue.split('T')[0] : '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      const [y, m] = clean.split('-').map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  };

  const [viewDate, setViewDate] = useState(() => getInitialView(value));

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setDraftText(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const openPicker = () => {
    setViewDate(getInitialView(value));
    setIsOpen(true);
  };

  const displayedText = draftText !== null ? draftText : formatISOToBR(value);

  const handleTextChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    const masked = maskDigitsBR(digits);
    setDraftText(masked);

    if (digits.length === 0) {
      onChange('');
      return;
    }

    if (digits.length === 8) {
      const parsedISO = parseValidDigitsToISO(digits);
      if (parsedISO && (!max || parsedISO <= max)) {
        onChange(parsedISO);
        const [y, m] = parsedISO.split('-').map(Number);
        setViewDate({ year: y, month: m - 1 });
      }
    }
  };

  const handleSelectDay = (day: number) => {
    const iso = `${String(viewDate.year).padStart(4, '0')}-${String(viewDate.month + 1).padStart(2, '0')}-${String(
      day
    ).padStart(2, '0')}`;
    if (max && iso > max) return;
    onChange(iso);
    setDraftText(null);
    setIsOpen(false);
  };

  const handleSelectToday = () => {
    const todayISO = new Date().toLocaleDateString('en-CA');
    if (max && todayISO > max) return;
    onChange(todayISO);
    setDraftText(null);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setDraftText(null);
    setIsOpen(false);
  };

  const prevMonth = () => {
    setViewDate((prev) =>
      prev.month === 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: prev.month - 1 }
    );
  };

  const nextMonth = () => {
    setViewDate((prev) =>
      prev.month === 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: prev.month + 1 }
    );
  };

  const firstDayOfWeek = new Date(viewDate.year, viewDate.month, 1).getDay();
  const startBlankCount = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
  const daysInMonth = new Date(viewDate.year, viewDate.month + 1, 0).getDate();
  const todayISO = new Date().toLocaleDateString('en-CA');
  const cleanSelectedISO = value ? value.split('T')[0] : '';

  const currentYearNow = new Date().getFullYear();
  const yearOptions = Array.from({ length: 22 }, (_, i) => currentYearNow - 8 + i);

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Área inteira clicável: abre o calendário em 1 clique E permite digitar dd/mm/aaaa livremente */}
      <div
        onClick={() => {
          openPicker();
          inputRef.current?.focus();
        }}
        className={`flex items-center justify-between w-full bg-[#07110e] border rounded-xl px-3.5 py-2.5 transition-colors cursor-pointer ${
          isOpen ? 'border-emerald-500/70' : 'border-[#193329] hover:border-emerald-500/40'
        }`}
      >
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          value={displayedText}
          onFocus={openPicker}
          onBlur={() => {
            // Se saiu do foco sem completar uma data válida, restaura a exibição consistente
            setTimeout(() => {
              if (!containerRef.current?.contains(document.activeElement)) {
                setDraftText(null);
              }
            }, 120);
          }}
          onChange={(e) => handleTextChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-600 outline-none font-mono tracking-wide cursor-pointer"
        />

        <div className="flex items-center gap-1.5 shrink-0 ml-2">
          {value && !required && (
            <button
              type="button"
              onClick={handleClear}
              title="Limpar data"
              className="p-0.5 rounded-md text-slate-500 hover:text-slate-200 hover:bg-white/5 transition-colors cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
          <Calendar size={16} className={isOpen ? 'text-emerald-400' : 'text-slate-400'} />
        </div>
      </div>

      {/* Popover do Calendário em Português (dd/mm/yyyy) */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 z-50 w-72 bg-[#081510] border border-emerald-500/35 rounded-2xl p-3.5 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
          {/* Navegação rápida de Mês e Ano */}
          <div className="flex items-center justify-between gap-1 mb-3">
            <button
              type="button"
              onClick={prevMonth}
              className="p-1.5 rounded-xl bg-[#0d1f18] hover:bg-emerald-500/15 text-slate-300 hover:text-emerald-300 transition-colors cursor-pointer"
            >
              <ChevronLeft size={15} />
            </button>

            <div className="flex items-center gap-1">
              <select
                value={viewDate.month}
                onChange={(e) => setViewDate((v) => ({ ...v, month: Number(e.target.value) }))}
                className="bg-[#0d1f18] border border-[#193329] rounded-lg px-2 py-1 text-xs font-bold text-slate-200 outline-none cursor-pointer"
              >
                {MONTH_NAMES.map((mName, idx) => (
                  <option key={mName} value={idx}>
                    {mName}
                  </option>
                ))}
              </select>

              <select
                value={viewDate.year}
                onChange={(e) => setViewDate((v) => ({ ...v, year: Number(e.target.value) }))}
                className="bg-[#0d1f18] border border-[#193329] rounded-lg px-1.5 py-1 text-xs font-mono font-bold text-emerald-300 outline-none cursor-pointer"
              >
                {yearOptions.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={nextMonth}
              className="p-1.5 rounded-xl bg-[#0d1f18] hover:bg-emerald-500/15 text-slate-300 hover:text-emerald-300 transition-colors cursor-pointer"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          {/* Grade de Dias (Seg a Dom) */}
          <div className="grid grid-cols-7 gap-1 mb-2">
            {WEEK_DAYS.map((wd, i) => (
              <div key={`wd-${i}`} className="text-center text-[10px] font-bold text-slate-500 py-0.5">
                {wd}
              </div>
            ))}

            {Array.from({ length: startBlankCount }, (_, i) => (
              <div key={`blank-${i}`} className="h-8" />
            ))}

            {Array.from({ length: daysInMonth }, (_, i) => {
              const dayNum = i + 1;
              const iso = `${String(viewDate.year).padStart(4, '0')}-${String(viewDate.month + 1).padStart(
                2,
                '0'
              )}-${String(dayNum).padStart(2, '0')}`;
              const isSelected = iso === cleanSelectedISO;
              const isToday = iso === todayISO;
              const isDisabled = Boolean(max && iso > max);

              return (
                <button
                  key={dayNum}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => handleSelectDay(dayNum)}
                  className={`h-8 rounded-lg text-xs font-semibold transition-all flex items-center justify-center ${
                    isDisabled
                      ? 'text-slate-700 cursor-not-allowed'
                      : isSelected
                      ? 'bg-emerald-500 text-[#05110d] font-extrabold shadow-md shadow-emerald-500/25 cursor-pointer'
                      : isToday
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/25 cursor-pointer'
                      : 'text-slate-300 hover:bg-emerald-500/15 hover:text-emerald-200 cursor-pointer'
                  }`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>

          {/* Rodapé rápido: Hoje / Limpar */}
          <div className="flex items-center justify-between pt-2 border-t border-[#162d24] text-xs">
            <button
              type="button"
              onClick={handleSelectToday}
              className="font-bold text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
            >
              Hoje ({formatISOToBR(todayISO)})
            </button>
            {value && (
              <button
                type="button"
                onClick={handleClear}
                className="font-medium text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
              >
                Limpar
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
