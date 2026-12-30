import React, { useState, useEffect, useMemo } from 'react';
import { X, Zap, CheckCircle2, TrendingDown, Clock, Navigation, ShieldCheck } from 'lucide-react';
import confetti from 'canvas-confetti';
import { MissionStop, Vehicle, OptimizedRouteResult } from '../types/route';
import { optimizeStopsSequence, FLEET_DEPOT } from '../services/routeOptimizer';

interface OptimizeRouteModalProps {
  isOpen: boolean;
  onClose: () => void;
  missions: MissionStop[];
  vehicles: Vehicle[];
  initialVehicleId?: string | null;
  onApplyOptimization: (optimizedStops: MissionStop[]) => void;
}

export const OptimizeRouteModal: React.FC<OptimizeRouteModalProps> = ({
  isOpen,
  onClose,
  missions,
  vehicles,
  initialVehicleId = null,
  onApplyOptimization,
}) => {
  const activeVehicles = useMemo(
    () => vehicles.filter((v) => v.status === 'ativo'),
    [vehicles]
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    initialVehicleId || activeVehicles[0]?.id || ''
  );
  const [isApplied, setIsApplied] = useState(false);

  const activeDepot = FLEET_DEPOT;

  useEffect(() => {
    if (!isOpen) return;
    setIsApplied(false);
    const hasInitial = initialVehicleId && vehicles.some((v) => v.id === initialVehicleId);
    if (hasInitial) {
      setSelectedVehicleId(initialVehicleId);
    } else {
      setSelectedVehicleId((prev) =>
        vehicles.some((v) => v.id === prev) ? prev : activeVehicles[0]?.id || vehicles[0]?.id || ''
      );
    }
    // Intentionally sync only when modal opens or initialVehicleId changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialVehicleId]);

  useEffect(() => {
    if (!isOpen) return;
    if (selectedVehicleId && !vehicles.some((v) => v.id === selectedVehicleId)) {
      setSelectedVehicleId(activeVehicles[0]?.id || vehicles[0]?.id || '');
    }
  }, [isOpen, vehicles, activeVehicles, selectedVehicleId]);

  if (!isOpen) return null;

  // Selected vehicle
  const currentVehicle =
    vehicles.find((v) => v.id === selectedVehicleId) || activeVehicles[0] || vehicles[0];
  const vehicleMissions = currentVehicle
    ? missions.filter((m) => m.vehicleId === currentVehicle.id)
    : [];

  // Compute optimization
  const optimizationResult: OptimizedRouteResult = currentVehicle
    ? optimizeStopsSequence(currentVehicle, vehicleMissions, activeDepot.coordinates)
    : {
        vehicleId: '',
        vehicleModel: '',
        vehiclePlate: '',
        driverName: '',
        stops: [],
        totalDistanceKm: 0,
        totalDurationMinutes: 0,
        savingsDistanceKm: 0,
        savingsMinutes: 0,
      };

  const handleApply = () => {
    if (!currentVehicle || optimizationResult.stops.length === 0) return;

    // Replace current vehicle missions with optimized ones
    const otherMissions = missions.filter((m) => m.vehicleId !== currentVehicle.id);
    const updatedMissions = [...otherMissions, ...optimizationResult.stops];

    onApplyOptimization(updatedMissions);
    setIsApplied(true);

    try {
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.6 },
      });
    } catch {
      // safe fallback
    }

    setTimeout(() => {
      setIsApplied(false);
      onClose();
    }, 1200);
  };

  const handleOptimizeAll = () => {
    if (missions.length === 0) return;
    let allOptimized: MissionStop[] = [];

    activeVehicles.forEach((veh) => {
      const vStops = missions.filter((m) => m.vehicleId === veh.id);
      const res = optimizeStopsSequence(veh, vStops, activeDepot.coordinates);
      allOptimized = [...allOptimized, ...res.stops];
    });

    // Keep missions of inactive vehicles unchanged
    const inactiveMissions = missions.filter((m) => !activeVehicles.some((v) => v.id === m.vehicleId));
    onApplyOptimization([...allOptimized, ...inactiveMissions]);

    try {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.5 },
      });
    } catch {
      // safe fallback
    }

    setIsApplied(true);
    setTimeout(() => {
      setIsApplied(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-emerald-600 flex items-center justify-center">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold">Otimizador de Rotas em Tempo Real</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cálculo de menor trajeto com tráfego e reordenação algorítmica de paradas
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

        {/* Vehicle Selector bar */}
        <div className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Selecione o Veículo:
            </span>
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {activeVehicles.length === 0 ? (
                <span className="text-xs text-slate-500 dark:text-slate-400 italic">
                  Nenhum veículo ativo cadastrado
                </span>
              ) : (
                activeVehicles.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => setSelectedVehicleId(v.id)}
                    className={`px-3 py-1 text-xs font-bold rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                      currentVehicle?.id === v.id
                        ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-2xs'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: v.color }}
                    />
                    <span>{v.defaultDriverName || v.plate}</span>
                  </button>
                ))
              )}
            </div>
          </div>

          <button
            onClick={handleOptimizeAll}
            disabled={activeVehicles.length === 0 || missions.length === 0 || isApplied}
            className="px-3 py-1 text-xs font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70 hover:bg-emerald-200 dark:hover:bg-emerald-900 rounded border border-emerald-300 dark:border-emerald-700/70 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Otimizar Toda a Frota
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Savings Metric Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 rounded-lg p-3">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider mb-1">
                <TrendingDown className="w-4 h-4" />
                <span>Economia de Trajeto</span>
              </div>
              <div className="text-2xl font-extrabold font-mono-numbers text-emerald-900 dark:text-emerald-200">
                {(optimizationResult.savingsDistanceKm ?? 0) > 0 ? `-${optimizationResult.savingsDistanceKm} km` : '0 km'}
              </div>
              <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                {(optimizationResult.savingsDistanceKm ?? 0) > 0
                  ? 'Redução de quilometragem e combustível'
                  : 'Rota já estava na melhor sequência'}
              </div>
            </div>

            <div className="bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70 rounded-lg p-3">
              <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400 text-xs font-bold uppercase tracking-wider mb-1">
                <Clock className="w-4 h-4" />
                <span>Tempo de Viagem Estimado</span>
              </div>
              <div className="text-2xl font-extrabold font-mono-numbers text-blue-900 dark:text-blue-200">
                {optimizationResult.totalDurationMinutes} min
              </div>
              <div className="text-[11px] text-blue-700 dark:text-blue-400 mt-0.5">
                {optimizationResult.savingsMinutes && optimizationResult.savingsMinutes > 0
                  ? `Economia de até ${optimizationResult.savingsMinutes} minutos no trânsito`
                  : 'Tempo estimado considerando vias expressas'}
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg p-3">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 text-xs font-bold uppercase tracking-wider mb-1">
                <Navigation className="w-4 h-4" />
                <span>Paradas da Equipe</span>
              </div>
              <div className="text-2xl font-extrabold font-mono-numbers text-slate-900 dark:text-slate-100">
                {optimizationResult.stops.length}{' '}
                <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                  atendimentos
                </span>
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                Sequência otimizada pela menor distância
              </div>
            </div>
          </div>

          {/* Sequence Comparison */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="bg-slate-100 dark:bg-slate-800 px-4 py-2 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              <span>Sequência de Atendimentos Sugerida</span>
            </div>

            <div className="p-4 space-y-3">

              {/* Stops list */}
              {optimizationResult.stops.map((stop, idx) => (
                <div
                  key={stop.id}
                  className="flex items-center gap-3 p-2.5 bg-white dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs hover:border-blue-300 dark:hover:border-blue-600 transition-colors text-xs"
                >
                  <span
                    className="w-6 h-6 rounded-full text-white font-bold flex items-center justify-center text-xs shrink-0"
                    style={{ backgroundColor: currentVehicle?.color || '#3B82F6' }}
                  >
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-slate-900 dark:text-slate-100 uppercase truncate">
                        {stop.client}
                      </span>
                      <span className="text-[10px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/70 px-1.5 py-0.5 rounded border border-blue-200 dark:border-blue-700/70 uppercase">
                        {stop.neighborhood}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {stop.fullAddress}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-numbers font-bold text-slate-900 dark:text-slate-100">
                      {stop.distanceKm} km
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono-numbers">
                      ~{stop.durationMinutes} min
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Validação de trajetos compatível com a API Routes do Google Maps</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              onClick={handleApply}
              disabled={isApplied || !currentVehicle || optimizationResult.stops.length === 0}
              className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isApplied ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Otimização Aplicada!</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" />
                  <span>Aplicar Esta Ordem na Planilha</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
