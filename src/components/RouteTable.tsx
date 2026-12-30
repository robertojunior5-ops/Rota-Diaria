import React, { useState, useMemo } from 'react';
import {
  Search,
  MapPin,
  Edit2,
  Trash2,
  Download,
  Truck,
  Building,
  Calendar,
  Plus,
  Check,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Save,
  X,
  FileText,
} from 'lucide-react';
import { ReportModal } from './ReportModal';
import {
  MissionStop,
  Vehicle,
  CrewMember,
  MissionStatus,
  RouteFilters,
} from '../types/route';
import { KNOWN_LOCATIONS } from '../services/routeOptimizer';
import { isCrewNameInField } from '../services/crewSync';
import { getTodayDateString, formatDateBR } from '../data/initialData';

interface RouteTableProps {
  date: string;
  missions: MissionStop[];
  allMissions: MissionStop[];
  vehicles: Vehicle[];
  crew: CrewMember[];
  selectedVehicleId: string | null;
  onSelectVehicle: (vehicleId: string | null) => void;
  filters: RouteFilters;
  onFiltersChange: (next: RouteFilters) => void;
  onResetFilters: () => void;
  hasUnsavedChanges?: boolean;
  lastSavedAt?: string | null;
  onSaveRoute?: () => void;
  onLocateStop: (stop: MissionStop) => void;
  onEditStop: (stop: MissionStop) => void;
  onDeleteStop: (stopId: string) => void;
  onUpdateStatus: (stopId: string, status: MissionStatus) => void;
  onUpdateMissionField: <K extends keyof MissionStop>(
    stopId: string,
    field: K,
    value: MissionStop[K]
  ) => void;
  onAddBlankRow: () => void;
  onExportCSV: () => void;
  onClearMissions?: () => void;
  onOpenNewMission?: () => void;
  onOpenNewDayRouteModal?: () => void;
}

const STATUS_LABELS: Record<MissionStatus, string> = {
  pendente: 'Pendente',
  a_caminho: 'A Caminho',
  no_local: 'No Local',
  concluido: 'Concluído',
};

export const RouteTable: React.FC<RouteTableProps> = ({
  date,
  missions,
  allMissions,
  vehicles,
  crew,
  selectedVehicleId,
  onSelectVehicle,
  filters,
  onFiltersChange,
  onResetFilters,
  hasUnsavedChanges = false,
  lastSavedAt = null,
  onSaveRoute,
  onLocateStop,
  onEditStop,
  onDeleteStop,
  onUpdateStatus,
  onUpdateMissionField,
  onAddBlankRow,
  onExportCSV,
  onClearMissions,
  onOpenNewMission,
  onOpenNewDayRouteModal,
}) => {
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  const hasDateRange = Boolean(filters.startDate || filters.endDate);

  // Build unique sorted dropdown options from registered crew, locations, and all missions
  const mechanicOptions = useMemo(() => {
    const set = new Set<string>();
    crew
      .filter((c) => c.role === 'mecanico')
      .forEach((c) => {
        if (c.name.trim()) set.add(c.name.trim().toUpperCase());
      });
    allMissions.forEach((m) => {
      if (m.mechanicNames && m.mechanicNames.trim()) {
        set.add(m.mechanicNames.trim().toUpperCase());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [crew, allMissions]);

  const clientOptions = useMemo(() => {
    const set = new Set<string>();
    allMissions.forEach((m) => {
      if (m.client && m.client.trim()) {
        set.add(m.client.trim().toUpperCase());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [allMissions]);

  const helperOptions = useMemo(() => {
    const set = new Set<string>();
    crew
      .filter((c) => c.role === 'ajudante' || c.role === 'eletricista')
      .forEach((c) => {
        if (c.name.trim()) set.add(c.name.trim().toUpperCase());
      });
    allMissions.forEach((m) => {
      if (m.helperNames && m.helperNames.trim()) {
        set.add(m.helperNames.trim().toUpperCase());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [crew, allMissions]);

  const neighborhoodOptions = useMemo(() => {
    const set = new Set<string>(Object.keys(KNOWN_LOCATIONS).map((b) => b.toUpperCase()));
    allMissions.forEach((m) => {
      if (m.neighborhood && m.neighborhood.trim()) {
        set.add(m.neighborhood.trim().toUpperCase());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [allMissions]);

  const activeAdvancedFilterCount =
    (hasDateRange ? 1 : 0) +
    (filters.mechanic ? 1 : 0) +
    (filters.client ? 1 : 0) +
    (filters.helper ? 1 : 0) +
    (filters.neighborhood ? 1 : 0) +
    (filters.status !== 'todos' ? 1 : 0);

  const dateHeaderLabel = () => {
    if (filters.startDate && filters.endDate) {
      return `PERÍODO: ${formatDateBR(filters.startDate)} — ${formatDateBR(filters.endDate)}`;
    }
    if (filters.startDate) {
      return `A PARTIR DE: ${formatDateBR(filters.startDate)}`;
    }
    if (filters.endDate) {
      return `ATÉ: ${formatDateBR(filters.endDate)}`;
    }
    return `DATA: ${formatDateBR(date)}`;
  };

  const applyQuickDateRange = (daysAhead: number) => {
    const todayStr = getTodayDateString();
    const parts = todayStr.split('-').map(Number);
    const endDt = new Date(parts[0], parts[1] - 1, parts[2] + daysAhead);
    const endStr = `${endDt.getFullYear()}-${String(endDt.getMonth() + 1).padStart(2, '0')}-${String(
      endDt.getDate()
    ).padStart(2, '0')}`;
    onFiltersChange({
      ...filters,
      startDate: todayStr,
      endDate: endStr,
    });
  };

  // Base list before status-tab counts (date-scoped + vehicle + search + advanced fields excluding status)
  const missionsForStatusCounts = useMemo(() => {
    return allMissions.filter((m) => {
      if (hasDateRange) {
        if (filters.startDate && m.date < filters.startDate) return false;
        if (filters.endDate && m.date > filters.endDate) return false;
      } else {
        if (m.date !== date) return false;
      }
      if (selectedVehicleId && m.vehicleId !== selectedVehicleId) return false;
      if (filters.mechanic && !isCrewNameInField(filters.mechanic, m.mechanicNames)) {
        return false;
      }
      if (filters.client && m.client.trim().toUpperCase() !== filters.client.toUpperCase()) {
        return false;
      }
      if (filters.helper && !isCrewNameInField(filters.helper, m.helperNames)) {
        return false;
      }
      if (
        filters.neighborhood &&
        m.neighborhood.trim().toUpperCase() !== filters.neighborhood.toUpperCase()
      ) {
        return false;
      }
      if (filters.searchTerm) {
        const q = filters.searchTerm.toLowerCase();
        const matchesSearch =
          m.client.toLowerCase().includes(q) ||
          m.neighborhood.toLowerCase().includes(q) ||
          m.mechanicNames.toLowerCase().includes(q) ||
          m.helperNames.toLowerCase().includes(q) ||
          (m.serviceType && m.serviceType.toLowerCase().includes(q));
        if (!matchesSearch) return false;
      }
      return true;
    });
  }, [allMissions, date, hasDateRange, filters, selectedVehicleId]);

  const sortedMissions = useMemo(() => {
    return [...missions].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (a.order || 0) - (b.order || 0);
    });
  }, [missions]);

  const dateScopedMissionsCount = useMemo(() => {
    return allMissions.filter((m) => {
      if (hasDateRange) {
        if (filters.startDate && m.date < filters.startDate) return false;
        if (filters.endDate && m.date > filters.endDate) return false;
        return true;
      }
      return m.date === date;
    });
  }, [allMissions, date, hasDateRange, filters.startDate, filters.endDate]);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col h-full overflow-hidden transition-colors duration-200">
      {/* Datalists for quick suggestions during inline editing */}
      <datalist id="neighborhoods-list">
        {neighborhoodOptions.map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>

      <datalist id="mechanics-list">
        {mechanicOptions.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>

      <datalist id="helpers-list">
        {helperOptions.map((h) => (
          <option key={h} value={h} />
        ))}
      </datalist>

      {/* Spreadsheet Header Title Box */}
      <div className="bg-slate-100 dark:bg-slate-800/90 border-b border-slate-300 dark:border-slate-700 px-4 py-2 flex flex-wrap items-center justify-between gap-3 transition-colors">
        <div className="flex items-center gap-3">
          <div className="bg-slate-200 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-3 py-1 rounded text-xs font-bold text-slate-800 dark:text-slate-200 tracking-wider font-mono-numbers">
            {dateHeaderLabel()}
          </div>
          <h2 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-widest">
            ROTA DO DIA
          </h2>
          <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/70">
            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            <span>Auto-editável</span>
          </span>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-2">
          {/* BOTÃO SALVAR: Exibido quando a rota do dia for alterada ou adicionada uma nova rota */}
          {hasUnsavedChanges && onSaveRoute && (
            <button
              type="button"
              onClick={onSaveRoute}
              className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 border border-emerald-500 rounded shadow-sm transition-all whitespace-nowrap cursor-pointer"
              title="Salvar alterações realizadas na rota do dia ou nova rota adicionada"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Salvar</span>
            </button>
          )}

          {/* BOTÃO GERAR RELATÓRIO */}
          <button
            type="button"
            onClick={() => setIsReportModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded transition-colors shadow-2xs whitespace-nowrap cursor-pointer"
            title="Gerar relatório de atendimentos filtrado por Cliente, Veículo, Bairro, Mecânico, Ajudantes e Status"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Gerar Relatório</span>
          </button>

          <button
            onClick={onExportCSV}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shadow-2xs cursor-pointer"
            title="Exportar planilha formatada (CSV)"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Exportar Planilha</span>
          </button>

          {allMissions.length > 0 && onClearMissions && (
            <button
              type="button"
              onClick={onClearMissions}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700/60 rounded hover:bg-rose-100 dark:hover:bg-rose-900/70 transition-colors shadow-2xs cursor-pointer"
              title="Limpar todos os atendimentos da planilha"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span className="hidden xl:inline">Limpar Planilha</span>
            </button>
          )}

          {onOpenNewDayRouteModal && (
            <button
              onClick={onOpenNewDayRouteModal}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-700/70 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors shadow-2xs whitespace-nowrap cursor-pointer"
              title="Registrar nova rota para o dia posterior"
            >
              <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>+ Nova Rota (Dia Posterior)</span>
            </button>
          )}

          {onOpenNewMission && (
            <button
              onClick={onOpenNewMission}
              className="flex items-center gap-1 px-3 py-1 text-xs font-bold text-white bg-blue-600 rounded hover:bg-blue-500 transition-colors shadow-2xs whitespace-nowrap cursor-pointer"
              title="Cadastrar novo atendimento"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Atendimento</span>
            </button>
          )}
        </div>
      </div>

      {/* Search and Filter Row - COM BOTÃO DE FILTRO AVANÇADO E FILTRO POR VEÍCULO */}
      <div className="p-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2 transition-colors">
        <div className="flex items-center flex-wrap gap-2 flex-1">
          {/* Campo Filtro de Texto */}
          <div className="relative min-w-[170px] max-w-xs flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Filtrar por cliente, bairro, técnico..."
              value={filters.searchTerm}
              onChange={(e) => onFiltersChange({ ...filters, searchTerm: e.target.value })}
              className="w-full pl-8 pr-3 py-1 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500"
            />
          </div>

          {/* Botão de Filtro Avançado (Intervalo de Datas, Mecânico, Cliente, Ajudantes, Bairro, Status) */}
          <button
            type="button"
            onClick={() => setIsFilterPanelOpen((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded border transition-colors cursor-pointer shrink-0 shadow-2xs ${
              isFilterPanelOpen || activeAdvancedFilterCount > 0
                ? 'bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border-blue-400 dark:border-blue-600'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600'
            }`}
            title="Filtrar por intervalo de datas, mecânico, cliente, ajudantes, bairro e status"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Filtros</span>
            {activeAdvancedFilterCount > 0 && (
              <span className="px-1.5 py-0.2 text-[10px] font-bold bg-blue-600 text-white rounded-full font-mono-numbers">
                {activeAdvancedFilterCount}
              </span>
            )}
            {isFilterPanelOpen ? (
              <ChevronUp className="w-3.5 h-3.5 opacity-75" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 opacity-75" />
            )}
          </button>

          {/* Opção de Filtro por Veículo */}
          <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200 shadow-2xs hover:border-slate-400 dark:hover:border-slate-600 transition-colors">
            <Truck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="font-bold text-slate-700 dark:text-slate-300 text-xs hidden sm:inline">
              Veículo:
            </span>
            <select
              value={selectedVehicleId || ''}
              onChange={(e) => onSelectVehicle(e.target.value ? e.target.value : null)}
              className="bg-transparent dark:bg-slate-800 border-0 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer pr-1"
              title="Filtrar planilha pelo veículo selecionado"
            >
              <option value="">Todos os Veículos ({dateScopedMissionsCount.length})</option>
              {vehicles.map((v) => {
                const count = dateScopedMissionsCount.filter((m) => m.vehicleId === v.id).length;
                return (
                  <option key={v.id} value={v.id}>
                    {v.plate} - {v.model} {v.defaultDriverName ? `(${v.defaultDriverName})` : ''} · {count} {count === 1 ? 'parada' : 'paradas'}
                  </option>
                );
              })}
            </select>
            {selectedVehicleId && (
              <button
                type="button"
                onClick={() => onSelectVehicle(null)}
                className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 p-0.5 rounded text-[11px] font-bold transition-colors ml-1 cursor-pointer"
                title="Remover filtro de veículo"
              >
                ✕ Limpar
              </button>
            )}
          </div>
        </div>

        {/* Quick Add Row Button (Excel-like) */}
        <button
          type="button"
          onClick={onAddBlankRow}
          className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 rounded hover:bg-blue-100 dark:hover:bg-blue-900/70 transition-colors cursor-pointer"
          title="Inserir uma nova linha em branco na planilha do dia"
        >
          <Plus className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span>+ Adicionar Linha</span>
        </button>

        {/* Segmented Status Filter Tabs */}
        <div className="flex items-center bg-slate-200/80 dark:bg-slate-800 p-0.5 rounded text-xs">
          <button
            type="button"
            onClick={() => onFiltersChange({ ...filters, status: 'todos' })}
            className={`px-2 py-0.5 rounded font-medium transition-all cursor-pointer ${
              filters.status === 'todos'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Todos ({missionsForStatusCounts.length})
          </button>
          <button
            type="button"
            onClick={() => onFiltersChange({ ...filters, status: 'a_caminho' })}
            className={`px-2 py-0.5 rounded font-medium transition-all cursor-pointer ${
              filters.status === 'a_caminho'
                ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            A Caminho
          </button>
          <button
            type="button"
            onClick={() => onFiltersChange({ ...filters, status: 'no_local' })}
            className={`px-2 py-0.5 rounded font-medium transition-all cursor-pointer ${
              filters.status === 'no_local'
                ? 'bg-white dark:bg-slate-700 text-amber-700 dark:text-amber-300 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            No Local
          </button>
          <button
            type="button"
            onClick={() => onFiltersChange({ ...filters, status: 'concluido' })}
            className={`px-2 py-0.5 rounded font-medium transition-all cursor-pointer ${
              filters.status === 'concluido'
                ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Concluídos
          </button>
        </div>
      </div>

      {/* Expandable Advanced Filter Panel (Intervalo de Datas + Mecânico, Cliente, Ajudantes, Bairro, Status) */}
      {isFilterPanelOpen && (
        <div className="bg-slate-50 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 px-4 py-3 space-y-3 transition-colors">
          {/* Row 1: Intervalo de Datas */}
          <div className="flex flex-wrap items-end justify-between gap-3 pb-2.5 border-b border-slate-200/80 dark:border-slate-800">
            <div className="flex flex-wrap items-end gap-2.5">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Data Inicial
                </label>
                <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2 py-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 mr-1.5 shrink-0" />
                  <input
                    type="date"
                    value={filters.startDate}
                    onChange={(e) => onFiltersChange({ ...filters, startDate: e.target.value })}
                    className="bg-transparent text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none font-mono-numbers cursor-pointer"
                  />
                </div>
              </div>

              <span className="text-xs font-semibold text-slate-400 pb-1.5">até</span>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Data Final
                </label>
                <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2 py-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 mr-1.5 shrink-0" />
                  <input
                    type="date"
                    value={filters.endDate}
                    min={filters.startDate || undefined}
                    onChange={(e) => onFiltersChange({ ...filters, endDate: e.target.value })}
                    className="bg-transparent text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none font-mono-numbers cursor-pointer"
                  />
                </div>
              </div>

              {/* Atalhos rápidos de intervalo */}
              <div className="flex items-center gap-1 pb-0.5">
                <button
                  type="button"
                  onClick={() => applyQuickDateRange(0)}
                  className="px-2 py-1 text-[11px] font-semibold bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded transition-colors cursor-pointer"
                >
                  Hoje
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickDateRange(6)}
                  className="px-2 py-1 text-[11px] font-semibold bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded transition-colors cursor-pointer"
                >
                  Próx. 7 dias
                </button>
                {hasDateRange && (
                  <button
                    type="button"
                    onClick={() => onFiltersChange({ ...filters, startDate: '', endDate: '' })}
                    className="px-2 py-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition-colors cursor-pointer"
                  >
                    Limpar datas
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {activeAdvancedFilterCount > 0 && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="px-2.5 py-1 text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/70 border border-red-200 dark:border-red-800/60 rounded transition-colors cursor-pointer"
                >
                  Limpar Filtros
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsFilterPanelOpen(false)}
                className="px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>

          {/* Row 2: Opções dos Campos (Mecânico, Cliente, Ajudantes, Bairro, Status) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {/* Mecânico */}
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Mecânico
              </label>
              <select
                value={filters.mechanic}
                onChange={(e) => onFiltersChange({ ...filters, mechanic: e.target.value })}
                className="w-full text-xs px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                <option value="">Todos os mecânicos</option>
                {mechanicOptions.map((mech) => (
                  <option key={mech} value={mech}>
                    {mech}
                  </option>
                ))}
              </select>
            </div>

            {/* Cliente */}
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Cliente
              </label>
              <select
                value={filters.client}
                onChange={(e) => onFiltersChange({ ...filters, client: e.target.value })}
                className="w-full text-xs px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                <option value="">Todos os clientes</option>
                {clientOptions.map((cli) => (
                  <option key={cli} value={cli}>
                    {cli}
                  </option>
                ))}
              </select>
            </div>

            {/* Ajudantes */}
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Ajudantes
              </label>
              <select
                value={filters.helper}
                onChange={(e) => onFiltersChange({ ...filters, helper: e.target.value })}
                className="w-full text-xs px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                <option value="">Todos os ajudantes</option>
                {helperOptions.map((hlp) => (
                  <option key={hlp} value={hlp}>
                    {hlp}
                  </option>
                ))}
              </select>
            </div>

            {/* Bairro */}
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Bairro
              </label>
              <select
                value={filters.neighborhood}
                onChange={(e) => onFiltersChange({ ...filters, neighborhood: e.target.value })}
                className="w-full text-xs px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                <option value="">Todos os bairros</option>
                {neighborhoodOptions.map((bai) => (
                  <option key={bai} value={bai}>
                    {bai}
                  </option>
                ))}
              </select>
            </div>

            {/* Status */}
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Status
              </label>
              <select
                value={filters.status}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    status: e.target.value as 'todos' | MissionStatus,
                  })
                }
                className="w-full text-xs px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                <option value="todos">Todos os status</option>
                <option value="pendente">Pendente</option>
                <option value="a_caminho">A Caminho</option>
                <option value="no_local">No Local</option>
                <option value="concluido">Concluído</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Banner de Feedback quando filtros avançados ou filtro de veículo estiverem ativos */}
      {(selectedVehicleId || activeAdvancedFilterCount > 0) && (
        <div className="bg-blue-50 dark:bg-blue-950/50 border-b border-blue-200 dark:border-blue-800/70 px-4 py-1.5 text-xs text-blue-900 dark:text-blue-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold mr-1">Filtros Ativos:</span>

            {hasDateRange && (
              <span className="inline-flex items-center gap-1 bg-blue-100 dark:bg-blue-900/70 text-blue-900 dark:text-blue-100 px-2 py-0.5 rounded font-mono-numbers font-semibold">
                <span>
                  Datas:{' '}
                  {filters.startDate ? formatDateBR(filters.startDate) : '...'} —{' '}
                  {filters.endDate ? formatDateBR(filters.endDate) : '...'}
                </span>
                <button
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, startDate: '', endDate: '' })}
                  className="hover:text-red-600 dark:hover:text-red-300 cursor-pointer"
                  title="Remover filtro de intervalo de datas"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {selectedVehicleId && (() => {
              const v = vehicles.find((x) => x.id === selectedVehicleId);
              return v ? (
                <span className="inline-flex items-center gap-1.5 bg-blue-100 dark:bg-blue-900/70 text-blue-900 dark:text-blue-100 px-2 py-0.5 rounded font-mono-numbers font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: v.color }} />
                  <span>
                    {v.plate} — {v.model}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectVehicle(null)}
                    className="hover:text-red-600 dark:hover:text-red-300 cursor-pointer"
                    title="Remover filtro de veículo"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ) : null;
            })()}

            {filters.mechanic && (
              <span className="inline-flex items-center gap-1 bg-blue-100 dark:bg-blue-900/70 text-blue-900 dark:text-blue-100 px-2 py-0.5 rounded font-semibold">
                <span>Mecânico: {filters.mechanic}</span>
                <button
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, mechanic: '' })}
                  className="hover:text-red-600 dark:hover:text-red-300 cursor-pointer"
                  title="Remover filtro de mecânico"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filters.client && (
              <span className="inline-flex items-center gap-1 bg-blue-100 dark:bg-blue-900/70 text-blue-900 dark:text-blue-100 px-2 py-0.5 rounded font-semibold">
                <span>Cliente: {filters.client}</span>
                <button
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, client: '' })}
                  className="hover:text-red-600 dark:hover:text-red-300 cursor-pointer"
                  title="Remover filtro de cliente"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filters.helper && (
              <span className="inline-flex items-center gap-1 bg-blue-100 dark:bg-blue-900/70 text-blue-900 dark:text-blue-100 px-2 py-0.5 rounded font-semibold">
                <span>Ajudantes: {filters.helper}</span>
                <button
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, helper: '' })}
                  className="hover:text-red-600 dark:hover:text-red-300 cursor-pointer"
                  title="Remover filtro de ajudantes"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filters.neighborhood && (
              <span className="inline-flex items-center gap-1 bg-blue-100 dark:bg-blue-900/70 text-blue-900 dark:text-blue-100 px-2 py-0.5 rounded font-semibold">
                <span>Bairro: {filters.neighborhood}</span>
                <button
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, neighborhood: '' })}
                  className="hover:text-red-600 dark:hover:text-red-300 cursor-pointer"
                  title="Remover filtro de bairro"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filters.status !== 'todos' && (
              <span className="inline-flex items-center gap-1 bg-blue-100 dark:bg-blue-900/70 text-blue-900 dark:text-blue-100 px-2 py-0.5 rounded font-semibold">
                <span>Status: {STATUS_LABELS[filters.status]}</span>
                <button
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, status: 'todos' })}
                  className="hover:text-red-600 dark:hover:text-red-300 cursor-pointer"
                  title="Remover filtro de status"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              onResetFilters();
              onSelectVehicle(null);
            }}
            className="text-xs font-bold text-blue-700 dark:text-blue-300 hover:text-blue-900 dark:hover:text-white underline flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>Limpar todos</span>
            <span>✕</span>
          </button>
        </div>
      )}

      {/* Spreadsheet Table Container (Scrollable, High Density, Auto-Editable Cells) */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-left text-xs">
          {/* Table Header */}
          <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 sticky top-0 z-10 border-b border-slate-300 dark:border-slate-700 font-bold uppercase tracking-wider text-[11px]">
            <tr>
              <th className="py-2 px-2.5 border-r border-slate-300 dark:border-slate-700 w-10 text-center">#</th>
              {hasDateRange && (
                <th className="py-2 px-2.5 border-r border-slate-300 dark:border-slate-700 w-24 text-center">
                  DATA
                </th>
              )}
              <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 min-w-[190px]">VEÍCULOS</th>
              <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 min-w-[170px]">CLIENTE</th>
              <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 min-w-[130px]">BAIRRO</th>
              <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 min-w-[140px]">MECÂNICO</th>
              <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 min-w-[150px]">AJUDANTES</th>
              <th className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-center w-32">STATUS</th>
              <th className="py-2 px-2 text-center w-20">AÇÕES</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {missions.length === 0 ? (
              <tr>
                <td
                  colSpan={hasDateRange ? 9 : 8}
                  className="py-14 text-center text-slate-400 dark:text-slate-500"
                >
                  <div className="flex flex-col items-center justify-center gap-2.5 max-w-md mx-auto">
                    <Building className="w-10 h-10 text-slate-300 dark:text-slate-600" />
                    <div>
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                        {allMissions.length === 0
                          ? 'A planilha está sem registros no momento'
                          : 'Nenhum atendimento encontrado para os filtros selecionados'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {allMissions.length === 0
                          ? 'Cadastre novos atendimentos através do botão ou adicione linhas diretamente na grade.'
                          : 'Tente ajustar ou limpar os filtros para visualizar outros registros.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      {(activeAdvancedFilterCount > 0 || selectedVehicleId || filters.searchTerm) && (
                        <button
                          type="button"
                          onClick={() => {
                            onResetFilters();
                            onSelectVehicle(null);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded cursor-pointer"
                        >
                          Limpar Filtros
                        </button>
                      )}
                      {onOpenNewMission && (
                        <button
                          type="button"
                          onClick={onOpenNewMission}
                          className="px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded shadow-xs cursor-pointer flex items-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>+ Novo Atendimento</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onAddBlankRow}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded cursor-pointer"
                      >
                        + Inserir Linha em Branco
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              sortedMissions.map((mission, idx) => {
                const vehicle = vehicles.find((v) => v.id === mission.vehicleId);
                const vehicleColor = vehicle?.color || '#3B82F6';

                return (
                  <tr
                    key={mission.id}
                    className={`hover:bg-blue-50/30 dark:hover:bg-blue-950/30 transition-colors group ${
                      idx % 2 === 0
                        ? 'bg-white dark:bg-slate-900'
                        : 'bg-slate-50/40 dark:bg-slate-800/35'
                    }`}
                  >
                    {/* Order / Color indicator */}
                    <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-center font-mono-numbers font-semibold">
                      <span
                        className="w-5 h-5 inline-flex items-center justify-center rounded-full text-white text-[10px] font-bold shadow-2xs"
                        style={{ backgroundColor: vehicleColor }}
                        title={`Parada #${mission.order}`}
                      >
                        {mission.order}
                      </span>
                    </td>

                    {/* Date column (shown when filtering across a date range) */}
                    {hasDateRange && (
                      <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-center font-mono-numbers text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatDateBR(mission.date)}
                      </td>
                    )}

                    {/* Column 1: VEICULOS (Inline Auto-Editable Dropdown) */}
                    <td className="p-1 border-r border-slate-200 dark:border-slate-800">
                      <div className="relative">
                        <select
                          value={mission.vehicleId}
                          onChange={(e) => onUpdateMissionField(mission.id, 'vehicleId', e.target.value)}
                          className="w-full text-xs font-bold text-slate-900 dark:text-slate-100 bg-transparent hover:bg-white dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-blue-500 rounded px-2 py-1 transition-colors uppercase cursor-pointer [&>option]:bg-white [&>option]:text-slate-900 dark:[&>option]:bg-slate-900 dark:[&>option]:text-slate-100"
                        >
                          {vehicles.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.defaultDriverName ? `${v.defaultDriverName} | ` : ''}{v.model} {v.plate}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>

                    {/* Column 2: CLIENTE (Inline Auto-Editable Text Cell) */}
                    <td className="p-1 border-r border-slate-200 dark:border-slate-800">
                      <input
                        type="text"
                        value={mission.client}
                        onChange={(e) => onUpdateMissionField(mission.id, 'client', e.target.value.toUpperCase())}
                        placeholder="NOME DO CLIENTE"
                        className="w-full text-xs font-bold text-slate-900 dark:text-slate-100 uppercase bg-transparent hover:bg-white dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-blue-500 rounded px-2 py-1 transition-colors focus:outline-none"
                      />
                    </td>

                    {/* Column 3: BAIRRO (Inline Auto-Editable with Datalist) */}
                    <td className="p-1 border-r border-slate-200 dark:border-slate-800">
                      <div className="relative flex items-center">
                        <input
                          type="text"
                          list="neighborhoods-list"
                          value={mission.neighborhood}
                          onChange={(e) => onUpdateMissionField(mission.id, 'neighborhood', e.target.value.toUpperCase())}
                          placeholder="BAIRRO / CIDADE"
                          className="w-full text-xs font-bold text-slate-800 dark:text-slate-200 uppercase bg-transparent hover:bg-white dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-blue-500 rounded px-2 py-1 transition-colors focus:outline-none"
                        />
                      </div>
                    </td>

                    {/* Column 4: MECÂNICO (Inline Auto-Editable with Datalist) */}
                    <td className="p-1 border-r border-slate-200 dark:border-slate-800">
                      <input
                        type="text"
                        list="mechanics-list"
                        value={mission.mechanicNames}
                        onChange={(e) => onUpdateMissionField(mission.id, 'mechanicNames', e.target.value.toUpperCase())}
                        placeholder="MECÂNICO"
                        className="w-full text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase bg-transparent hover:bg-white dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-blue-500 rounded px-2 py-1 transition-colors focus:outline-none"
                      />
                    </td>

                    {/* Column 5: AJUDANTES (Inline Auto-Editable with Datalist) */}
                    <td className="p-1 border-r border-slate-200 dark:border-slate-800">
                      <input
                        type="text"
                        list="helpers-list"
                        value={mission.helperNames}
                        onChange={(e) => onUpdateMissionField(mission.id, 'helperNames', e.target.value.toUpperCase())}
                        placeholder="AJUDANTES"
                        className="w-full text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase bg-transparent hover:bg-white dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-blue-500 rounded px-2 py-1 transition-colors focus:outline-none"
                      />
                    </td>

                    {/* Column 6: STATUS (Inline Auto-Editable Dropdown with Visual Pill) */}
                    <td className="p-1 border-r border-slate-200 dark:border-slate-800 text-center">
                      <select
                        value={mission.status}
                        onChange={(e) => onUpdateStatus(mission.id, e.target.value as MissionStatus)}
                        className={`text-[11px] font-bold rounded px-2 py-1 border transition-colors cursor-pointer focus:outline-none ${
                          mission.status === 'concluido'
                            ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/70'
                            : mission.status === 'no_local'
                            ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700/70'
                            : mission.status === 'a_caminho'
                            ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-700/70'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        <option value="pendente">Pendente</option>
                        <option value="a_caminho">A Caminho</option>
                        <option value="no_local">No Local</option>
                        <option value="concluido">Concluído</option>
                      </select>
                    </td>

                    {/* Column 7: AÇÕES */}
                    <td className="py-1 px-1.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onLocateStop(mission);
                          }}
                          className="p-1 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded transition-colors cursor-pointer"
                          title="Localizar no Mapa"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditStop(mission);
                          }}
                          className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors cursor-pointer"
                          title="Abrir Formulário Detalhado"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteStop(mission.id);
                          }}
                          className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60 rounded transition-colors cursor-pointer"
                          title="Excluir Linha da Planilha"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Quick Add Bottom Row Affordance (Excel style) */}
        <div className="p-2 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onAddBlankRow}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-700/70 rounded shadow-2xs hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Inserir Nova Linha na Planilha</span>
          </button>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 italic">
            Dica: Clique diretamente sobre qualquer célula (Cliente, Bairro, Mecânico, Ajudante) para editar na hora e clique em Salvar.
          </span>
        </div>
      </div>

      {/* Table Footer with Summary & Save Status */}
      <div className="bg-slate-100 dark:bg-slate-800/90 border-t border-slate-300 dark:border-slate-700 px-4 py-2 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2 transition-colors">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-700 dark:text-slate-200">Total exibido:</span>
          <span className="font-mono-numbers">{missions.length} linhas</span>
          <span>·</span>
          <span className="font-mono-numbers">{vehicles.length} veículos cadastrados</span>
        </div>

        {hasUnsavedChanges && onSaveRoute ? (
          <div className="flex items-center gap-2.5 text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
            <span>Alterações pendentes na rota</span>
            <button
              type="button"
              onClick={onSaveRoute}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded shadow-2xs transition-colors cursor-pointer"
            >
              <Save className="w-3 h-3" />
              <span>Salvar agora</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>
              {lastSavedAt
                ? `Rota salva às ${lastSavedAt} · Sincronizado com Google Maps`
                : 'Rota salva · Sincronizado com Google Maps'}
            </span>
          </div>
        )}
      </div>

      {/* Report Modal */}
      <ReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        missions={allMissions.length > 0 ? allMissions : missions}
        vehicles={vehicles}
        crew={crew}
        currentDate={date}
      />
    </div>
  );
};
