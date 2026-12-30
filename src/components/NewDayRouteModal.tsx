import React, { useState, useEffect } from 'react';
import { X, Calendar, ArrowRight, CheckSquare, Sparkles, Truck } from 'lucide-react';
import { Vehicle, CrewMember, MissionStop } from '../types/route';

interface NewDayRouteModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentDate: string;
  vehicles: Vehicle[];
  crew: CrewMember[];
  currentMissions: MissionStop[];
  onCreateNewDayRoute: (
    newDate: string,
    options: {
      cloneTeams: boolean;
      carryOverPending: boolean;
      initialTemplate?: string;
    }
  ) => void;
}

const getNextDayString = (dateStr: string): string => {
  const parts = dateStr.split('-').map(Number);
  const dt =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2] + 1)
      : (() => {
          const fallback = new Date();
          fallback.setDate(fallback.getDate() + 1);
          return fallback;
        })();
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const NewDayRouteModal: React.FC<NewDayRouteModalProps> = ({
  isOpen,
  onClose,
  currentDate,
  currentMissions,
  onCreateNewDayRoute,
}) => {
  const [nextDate, setNextDate] = useState(() => getNextDayString(currentDate));
  const [cloneTeams, setCloneTeams] = useState(true);
  const [carryOverPending, setCarryOverPending] = useState(true);

  useEffect(() => {
    if (isOpen) {
      setNextDate(getNextDayString(currentDate));
    }
  }, [isOpen, currentDate]);

  if (!isOpen) return null;

  const pendingCount = currentMissions.filter(
    (m) => m.status === 'pendente' || m.status === 'a_caminho'
  ).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nextDate) return;

    onCreateNewDayRoute(nextDate, {
      cloneTeams,
      carryOverPending,
    });
    onClose();
  };

  const formatDateDisplay = (dateStr: string) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-emerald-600 flex items-center justify-center">
              <Calendar className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold">Registrar Nova Rota (Dia Posterior)</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Planejamento e escala do próximo dia operacional
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Transition Visual Strip */}
          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg p-3.5 flex items-center justify-between text-xs">
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                Rota Atual
              </div>
              <div className="font-bold text-slate-800 dark:text-slate-200 text-sm font-mono-numbers">
                {formatDateDisplay(currentDate)}
              </div>
            </div>

            <ArrowRight className="w-5 h-5 text-blue-600 dark:text-blue-400" />

            <div>
              <div className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 tracking-wider">
                Nova Rota Planejada
              </div>
              <div className="font-bold text-emerald-800 dark:text-emerald-300 text-sm font-mono-numbers">
                {formatDateDisplay(nextDate)}
              </div>
            </div>
          </div>

          {/* Date Picker */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Data da Nova Rota *
            </label>
            <input
              type="date"
              value={nextDate}
              onChange={(e) => setNextDate(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-1 focus:ring-blue-500 font-medium text-slate-900 dark:text-slate-100 font-mono-numbers"
              required
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Predefinido para o dia subsequente. Você pode alterar para qualquer data futura.
            </p>
          </div>

          {/* Options */}
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              Opções de Inicialização da Nova Rota
            </div>

            {/* Option 1: Carry over crew */}
            <label className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={cloneTeams}
                onChange={(e) => setCloneTeams(e.target.checked)}
                className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
              />
              <div className="text-xs">
                <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Manter escala de veículos e equipes ativas</span>
                </div>
                <div className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                  Preserva as equipes de João Marcelo, Marcos, Carlos Henrique e reservas prontas na Garagem Central.
                </div>
              </div>
            </label>

            {/* Option 2: Move pending missions */}
            <label className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={carryOverPending}
                onChange={(e) => setCarryOverPending(e.target.checked)}
                className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500"
              />
              <div className="text-xs">
                <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <CheckSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Transferir atendimentos não concluídos de hoje</span>
                </div>
                <div className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                  {pendingCount > 0 ? (
                    <span className="text-amber-700 dark:text-amber-400 font-semibold">
                      {pendingCount} atendimentos pendentes serão reprogramados para a nova data.
                    </span>
                  ) : (
                    <span>Nenhum atendimento pendente para transferir.</span>
                  )}
                </div>
              </div>
            </label>
          </div>

          {/* Modal Actions */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded shadow-xs transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Registrar Nova Rota do Dia</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
