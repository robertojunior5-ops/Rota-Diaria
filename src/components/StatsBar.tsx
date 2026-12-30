import React from 'react';
import { Truck, CheckCircle2, Clock, Navigation, AlertTriangle } from 'lucide-react';
import { MissionStop, Vehicle } from '../types/route';

interface StatsBarProps {
  vehicles: Vehicle[];
  missions: MissionStop[];
}

export const StatsBar: React.FC<StatsBarProps> = ({ vehicles, missions }) => {
  const activeVehiclesCount = vehicles.filter((v) => v.status === 'ativo').length;
  const totalMissions = missions.length;
  const completedMissions = missions.filter((m) => m.status === 'concluido').length;
  const inProgressMissions = missions.filter((m) => m.status === 'a_caminho' || m.status === 'no_local').length;
  const urgentMissions = missions.filter((m) => m.priority === 'urgente' && m.status !== 'concluido').length;

  const totalKm = missions.reduce((acc, curr) => acc + (curr.distanceKm || 0), 0);
  const totalMinutes = missions.reduce((acc, curr) => acc + (curr.durationMinutes || 0), 0);
  const hours = Math.floor(totalMinutes / 60);
  const remainingMins = totalMinutes % 60;

  return (
    <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 py-3 transition-colors duration-200">
      <div className="max-w-7xl mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-6">
        {/* Veículos em Rota */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-800/60 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Frota em Operação
            </div>
            <div className="text-lg font-bold font-mono-numbers text-slate-900 dark:text-slate-100">
              {activeVehiclesCount}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                / {vehicles.length} veículos
              </span>
            </div>
          </div>
        </div>

        {/* Missões Totais */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 shrink-0">
            <Navigation className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Missões Agendadas
            </div>
            <div className="text-lg font-bold font-mono-numbers text-slate-900 dark:text-slate-100">
              {totalMissions}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                {' '}· {inProgressMissions} em rota
              </span>
            </div>
          </div>
        </div>

        {/* Quilometragem Estimada */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-100 dark:border-emerald-800/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Conclusão do Dia
            </div>
            <div className="text-lg font-bold font-mono-numbers text-slate-900 dark:text-slate-100">
              {completedMissions} / {totalMissions}{' '}
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                ({totalMissions > 0 ? Math.round((completedMissions / totalMissions) * 100) : 0}%)
              </span>
            </div>
          </div>
        </div>

        {/* Tempo de Deslocamento */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-100 dark:border-amber-800/60 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Trajeto Acumulado
            </div>
            <div className="text-lg font-bold font-mono-numbers text-slate-900 dark:text-slate-100">
              {totalKm.toFixed(1)}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                km · {hours > 0 ? `${hours}h ` : ''}{remainingMins}m
              </span>
            </div>
          </div>
        </div>

        {/* Prioridades Urgentes */}
        <div className="col-span-2 sm:col-span-1 flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              urgentMissions > 0
                ? 'bg-red-50 dark:bg-red-950/60 border border-red-100 dark:border-red-800/60 text-red-600 dark:text-red-400'
                : 'bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Chamados Urgentes
            </div>
            <div className="text-lg font-bold font-mono-numbers text-slate-900 dark:text-slate-100">
              {urgentMissions}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                {urgentMissions === 1 ? 'pendente' : 'pendentes'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
