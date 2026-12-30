import React, { useState, useMemo } from 'react';
import {
  X,
  FileText,
  Printer,
  Download,
  Filter,
  RotateCcw,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Truck,
  User,
  Users,
  MapPin,
  Check,
  Eye,
  ArrowLeft,
  Search,
  ChevronDown,
  Layers,
} from 'lucide-react';
import {
  MissionStop,
  Vehicle,
  CrewMember,
  MissionStatus,
} from '../types/route';
import { formatDateBR, getTodayDateString } from '../data/initialData';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  missions: MissionStop[];
  vehicles: Vehicle[];
  crew: CrewMember[];
  currentDate: string;
}

interface ReportFilterState {
  client: string;
  vehicleId: string;
  neighborhood: string;
  mechanic: string;
  helper: string;
  status: string;
  startDate: string;
  endDate: string;
}

const STATUS_LABELS: Record<string, string> = {
  todos: 'Todos os Status',
  pendente: 'Pendente',
  a_caminho: 'A caminho',
  no_local: 'No local',
  concluido: 'Concluído',
};

const STATUS_BADGE_CLASSES: Record<string, string> = {
  pendente: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-700',
  a_caminho: 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950/80 dark:text-blue-300 dark:border-blue-700',
  no_local: 'bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-950/80 dark:text-purple-300 dark:border-purple-700',
  concluido: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-700',
};

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  missions,
  vehicles,
  crew,
  currentDate,
}) => {
  const [filters, setFilters] = useState<ReportFilterState>({
    client: '',
    vehicleId: '',
    neighborhood: '',
    mechanic: '',
    helper: '',
    status: 'todos',
    startDate: '',
    endDate: '',
  });

  // Toggle between standard editor view and A4 preview mode
  const [isPreviewMode, setIsPreviewMode] = useState<boolean>(false);

  // Extract distinct filter options from missions and crew
  const clientOptions = useMemo(() => {
    const set = new Set<string>();
    missions.forEach((m) => {
      if (m.client && m.client.trim()) set.add(m.client.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [missions]);

  const neighborhoodOptions = useMemo(() => {
    const set = new Set<string>();
    missions.forEach((m) => {
      if (m.neighborhood && m.neighborhood.trim()) set.add(m.neighborhood.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [missions]);

  const mechanicOptions = useMemo(() => {
    const set = new Set<string>();
    missions.forEach((m) => {
      if (m.mechanicNames && m.mechanicNames.trim()) set.add(m.mechanicNames.trim());
    });
    crew.filter((c) => c.role === 'mecanico').forEach((c) => set.add(c.name));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [missions, crew]);

  const helperOptions = useMemo(() => {
    const set = new Set<string>();
    missions.forEach((m) => {
      if (m.helperNames && m.helperNames.trim()) set.add(m.helperNames.trim());
    });
    crew.filter((c) => c.role === 'ajudante').forEach((c) => set.add(c.name));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [missions, crew]);

  // Filtered dataset for the report
  const reportData = useMemo(() => {
    return missions.filter((m) => {
      // 1. Data Inicial
      if (filters.startDate && m.date < filters.startDate) return false;

      // 2. Data Final
      if (filters.endDate && m.date > filters.endDate) return false;

      // 3. Cliente (escolha das anteriores ou preenchimento manual)
      if (filters.client && filters.client.trim()) {
        const searchClient = filters.client.trim().toLowerCase();
        const missionClient = (m.client || '').trim().toLowerCase();
        if (!missionClient.includes(searchClient)) {
          return false;
        }
      }

      // 4. Veículo
      if (filters.vehicleId && m.vehicleId !== filters.vehicleId) {
        return false;
      }

      // 5. Bairro (escolha das anteriores ou preenchimento manual)
      if (filters.neighborhood && filters.neighborhood.trim()) {
        const searchNeighborhood = filters.neighborhood.trim().toLowerCase();
        const missionNeighborhood = (m.neighborhood || '').trim().toLowerCase();
        if (!missionNeighborhood.includes(searchNeighborhood)) {
          return false;
        }
      }

      // 6. Mecânico
      if (
        filters.mechanic &&
        !m.mechanicNames.toUpperCase().includes(filters.mechanic.toUpperCase())
      ) {
        return false;
      }

      // 7. Ajudantes
      if (
        filters.helper &&
        !m.helperNames.toUpperCase().includes(filters.helper.toUpperCase())
      ) {
        return false;
      }

      // 8. Status
      if (filters.status !== 'todos' && m.status !== filters.status) {
        return false;
      }

      return true;
    });
  }, [missions, filters]);

  // KPI calculations
  const totalMissions = reportData.length;
  const completedMissions = reportData.filter((m) => m.status === 'concluido').length;
  const inProgressMissions = reportData.filter((m) => m.status === 'no_local' || m.status === 'a_caminho').length;
  const pendingMissions = reportData.filter((m) => m.status === 'pendente').length;
  const totalDistanceKm = reportData.reduce((acc, m) => acc + (m.distanceKm || 0), 0);
  const totalDurationMin = reportData.reduce((acc, m) => acc + (m.durationMinutes || 0), 0);

  const activeFiltersCount = [
    filters.startDate,
    filters.endDate,
    filters.client.trim(),
    filters.vehicleId,
    filters.neighborhood.trim(),
    filters.mechanic,
    filters.helper,
    filters.status !== 'todos' ? filters.status : '',
  ].filter(Boolean).length;

  const handleResetFilters = () => {
    setFilters({
      client: '',
      vehicleId: '',
      neighborhood: '',
      mechanic: '',
      helper: '',
      status: 'todos',
      startDate: '',
      endDate: '',
    });
  };

  const setDatePreset = (preset: 'today' | 'last7' | 'thisMonth' | 'clear') => {
    const today = new Date();
    const todayStr = getTodayDateString();

    if (preset === 'today') {
      setFilters((prev) => ({ ...prev, startDate: todayStr, endDate: todayStr }));
    } else if (preset === 'last7') {
      const past7 = new Date(today);
      past7.setDate(today.getDate() - 7);
      const past7Str = past7.toISOString().split('T')[0];
      setFilters((prev) => ({ ...prev, startDate: past7Str, endDate: todayStr }));
    } else if (preset === 'thisMonth') {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      const firstDayStr = firstDay.toISOString().split('T')[0];
      setFilters((prev) => ({ ...prev, startDate: firstDayStr, endDate: todayStr }));
    } else if (preset === 'clear') {
      setFilters((prev) => ({ ...prev, startDate: '', endDate: '' }));
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    const headers = [
      'DATA',
      'ORDEM',
      'VEICULO',
      'PLACA',
      'CLIENTE',
      'BAIRRO',
      'ENDERECO',
      'MECANICO',
      'AJUDANTES',
      'STATUS',
      'DISTANCIA_KM',
      'DURACAO_MIN',
    ];

    const rows = reportData.map((m) => {
      const v = vehicles.find((veh) => veh.id === m.vehicleId);
      return [
        `"${formatDateBR(m.date)}"`,
        m.order,
        `"${v?.model || ''}"`,
        `"${v?.plate || ''}"`,
        `"${m.client}"`,
        `"${m.neighborhood}"`,
        `"${m.fullAddress || ''}"`,
        `"${m.mechanicNames}"`,
        `"${m.helperNames}"`,
        `"${STATUS_LABELS[m.status] || m.status}"`,
        m.distanceKm || 0,
        m.durationMinutes || 0,
      ].join(';');
    });

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `RELATORIO_ATENDIMENTOS_${currentDate.replace(/-/g, '')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Formatted date period string for report header
  const periodLabel = useMemo(() => {
    if (filters.startDate && filters.endDate) {
      return `De ${formatDateBR(filters.startDate)} até ${formatDateBR(filters.endDate)}`;
    }
    if (filters.startDate) {
      return `A partir de ${formatDateBR(filters.startDate)}`;
    }
    if (filters.endDate) {
      return `Até ${formatDateBR(filters.endDate)}`;
    }
    return `Todos os Registros (Referência: ${formatDateBR(currentDate)})`;
  }, [filters.startDate, filters.endDate, currentDate]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-150 print:p-0 print:bg-white print:fixed print:inset-0 print:z-[99999] print:block print:overflow-visible report-print-target">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-6xl w-full flex flex-col max-h-[94vh] overflow-hidden transition-colors print:max-h-none print:shadow-none print:border-none print:w-full print:rounded-none print:bg-white print:text-black">
        
        {/* Top Header Bar - Not printed */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800/60 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Gerador de Relatório de Atendimentos
                </h2>
                {activeFiltersCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300">
                    {activeFiltersCount} filtro(s) ativo(s)
                  </span>
                )}
                {isPreviewMode && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                    <Eye className="w-3 h-3" />
                    Modo Pré-visualização A4
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Filtre por período (data inicial e final), cliente, veículo, bairro, mecânico, ajudantes e status
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Toggle Button */}
            {isPreviewMode ? (
              <button
                type="button"
                onClick={() => setIsPreviewMode(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                title="Voltar aos filtros e visualização em tabela"
              >
                <ArrowLeft className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                <span className="hidden sm:inline">Voltar aos Filtros</span>
                <span className="sm:hidden">Voltar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsPreviewMode(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg shadow-sm transition-colors cursor-pointer"
                title="Visualizar a folha de relatório formatada antes de imprimir"
              >
                <Eye className="w-4 h-4" />
                <span>Visualizar Relatório</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
              title="Imprimir relatório direto para a impressora ou PDF"
            >
              <Printer className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              <span>Imprimir</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900 transition-colors cursor-pointer"
              title="Baixar dados em planilha CSV"
            >
              <Download className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Exportar CSV</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter Toolbar Section - Visible only in editor mode, not printed */}
        {!isPreviewMode && (
          <div className="p-4 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 print:hidden space-y-3.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                <Filter className="w-3.5 h-3.5 text-blue-600" />
                <span>Filtros do Relatório</span>
                <span className="text-[11px] font-normal text-slate-500">
                  (Selecione opções registradas nos atendimentos ou preencha manualmente)
                </span>
              </div>
              <div className="flex items-center gap-2">
                {activeFiltersCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400 font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Limpar Filtros</span>
                  </button>
                )}
              </div>
            </div>

            {/* Row 1: Date Range Selection */}
            <div className="p-3 bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 rounded-xl space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Calendar className="w-3.5 h-3.5 text-blue-600" />
                  <span>Período do Relatório</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setDatePreset('today')}
                    className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-900/40 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                  >
                    Hoje
                  </button>
                  <button
                    type="button"
                    onClick={() => setDatePreset('last7')}
                    className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-900/40 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                  >
                    Últimos 7 dias
                  </button>
                  <button
                    type="button"
                    onClick={() => setDatePreset('thisMonth')}
                    className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-900/40 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                  >
                    Este Mês
                  </button>
                  {(filters.startDate || filters.endDate) && (
                    <button
                      type="button"
                      onClick={() => setDatePreset('clear')}
                      className="px-2 py-0.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    >
                      Limpar Datas
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Data Inicial
                  </label>
                  <input
                    type="date"
                    value={filters.startDate}
                    onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Data Final
                  </label>
                  <input
                    type="date"
                    value={filters.endDate}
                    onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Row 2: Entity Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5">
              
              {/* 1. Cliente: Datalist with registered options OR manual typing */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    Cliente
                  </label>
                  {filters.client && (
                    <button
                      type="button"
                      onClick={() => setFilters({ ...filters, client: '' })}
                      className="text-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      Limpar
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type="text"
                    list="report-client-list"
                    value={filters.client}
                    onChange={(e) => setFilters({ ...filters, client: e.target.value })}
                    placeholder="Selecione ou digite..."
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <datalist id="report-client-list">
                    {clientOptions.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                {clientOptions.length > 0 && (
                  <div className="mt-1">
                    <select
                      value={clientOptions.includes(filters.client) ? filters.client : ''}
                      onChange={(e) => setFilters({ ...filters, client: e.target.value })}
                      className="w-full px-1.5 py-1 text-[10px] bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded text-slate-600 dark:text-slate-300 focus:outline-none cursor-pointer"
                    >
                      <option value="">▼ Opções cadastradas ({clientOptions.length})...</option>
                      {clientOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* 2. Bairro: Datalist with registered options OR manual typing */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    Bairro
                  </label>
                  {filters.neighborhood && (
                    <button
                      type="button"
                      onClick={() => setFilters({ ...filters, neighborhood: '' })}
                      className="text-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      Limpar
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type="text"
                    list="report-neighborhood-list"
                    value={filters.neighborhood}
                    onChange={(e) => setFilters({ ...filters, neighborhood: e.target.value })}
                    placeholder="Selecione ou digite..."
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <datalist id="report-neighborhood-list">
                    {neighborhoodOptions.map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                </div>
                {neighborhoodOptions.length > 0 && (
                  <div className="mt-1">
                    <select
                      value={neighborhoodOptions.includes(filters.neighborhood) ? filters.neighborhood : ''}
                      onChange={(e) => setFilters({ ...filters, neighborhood: e.target.value })}
                      className="w-full px-1.5 py-1 text-[10px] bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded text-slate-600 dark:text-slate-300 focus:outline-none cursor-pointer"
                    >
                      <option value="">▼ Opções cadastradas ({neighborhoodOptions.length})...</option>
                      {neighborhoodOptions.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* 3. Veículo */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Veículo
                </label>
                <select
                  value={filters.vehicleId}
                  onChange={(e) => setFilters({ ...filters, vehicleId: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="">Todos os Veículos</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plate} - {v.model}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4. Mecânico */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Mecânico
                </label>
                <select
                  value={filters.mechanic}
                  onChange={(e) => setFilters({ ...filters, mechanic: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="">Todos os Mecânicos</option>
                  {mechanicOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              {/* 5. Ajudantes */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Ajudantes
                </label>
                <select
                  value={filters.helper}
                  onChange={(e) => setFilters({ ...filters, helper: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="">Todos os Ajudantes</option>
                  {helperOptions.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              {/* 6. Status */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Status
                </label>
                <select
                  value={filters.status}
                  onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="todos">Todos os Status</option>
                  <option value="pendente">Pendente</option>
                  <option value="a_caminho">A caminho</option>
                  <option value="no_local">No local</option>
                  <option value="concluido">Concluído</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Content Area */}
        <div className="overflow-y-auto flex-1 p-3 sm:p-6 bg-slate-100 dark:bg-slate-950/50 print:p-0 print:bg-white print:overflow-visible">
          
          {/* ============================================================== */}
          {/* FORMAL A4 DOCUMENT: Shown in preview mode, and always in print */}
          {/* ============================================================== */}
          <div className={isPreviewMode ? 'space-y-4' : 'hidden print:block'}>
            {/* Preview Banner on screen */}
            <div className="bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 rounded-xl p-3 flex items-center justify-between flex-wrap gap-2 print:hidden max-w-4xl mx-auto shadow-xs">
              <div className="flex items-center gap-2 text-xs text-blue-900 dark:text-blue-200">
                <Eye className="w-4 h-4 text-blue-600 shrink-0" />
                <span>
                  <strong>Pré-visualização do Relatório:</strong> Visualização exata de como a folha será impressa ou exportada para PDF.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPreviewMode(false)}
                  className="px-2.5 py-1 text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  Ajustar Filtros
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors cursor-pointer shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir Agora</span>
                </button>
              </div>
            </div>

            {/* A4 Document Paper Container */}
            <div className="bg-white text-slate-900 shadow-xl border border-slate-300 rounded-lg max-w-4xl mx-auto p-6 sm:p-10 font-sans print:shadow-none print:border-none print:max-w-none print:p-0 print:m-0 print:w-full">
              
              {/* Formal Corporate Header */}
              <div className="border-b-2 border-slate-800 pb-4 mb-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-blue-600 inline-block" />
                      <span className="text-xs font-extrabold uppercase tracking-widest text-slate-500">
                        SISTEMA OPERACIONAL ROTA DO DIA
                      </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                      RELATÓRIO CONSOLIDADO DE ATENDIMENTOS
                    </h1>
                  </div>

                  <div className="text-right text-[11px] text-slate-600 shrink-0 space-y-0.5 border-l border-slate-200 pl-4">
                    <div>
                      <strong>Emissão:</strong> {formatDateBR(currentDate)}
                    </div>
                    <div>
                      <strong>Registros:</strong> {totalMissions} atendimento(s)
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      CONFIDENCIAL / OPERACIONAL
                    </div>
                  </div>
                </div>

                {/* Active Filter Criteria Substrip */}
                <div className="mt-3 pt-2.5 border-t border-slate-200 text-xs text-slate-700 flex flex-wrap items-center gap-x-4 gap-y-1 bg-slate-50 p-2 rounded">
                  <div>
                    <span className="font-bold text-slate-500">Período:</span>{' '}
                    <span className="font-semibold text-slate-900">{periodLabel}</span>
                  </div>
                  {filters.client && (
                    <div>
                      <span className="font-bold text-slate-500">Cliente:</span>{' '}
                      <span className="font-semibold text-slate-900">{filters.client}</span>
                    </div>
                  )}
                  {filters.neighborhood && (
                    <div>
                      <span className="font-bold text-slate-500">Bairro:</span>{' '}
                      <span className="font-semibold text-slate-900">{filters.neighborhood}</span>
                    </div>
                  )}
                  {filters.vehicleId && (
                    <div>
                      <span className="font-bold text-slate-500">Veículo:</span>{' '}
                      <span className="font-semibold text-slate-900">
                        {vehicles.find((v) => v.id === filters.vehicleId)?.plate || filters.vehicleId}
                      </span>
                    </div>
                  )}
                  {filters.mechanic && (
                    <div>
                      <span className="font-bold text-slate-500">Mecânico:</span>{' '}
                      <span className="font-semibold text-slate-900">{filters.mechanic}</span>
                    </div>
                  )}
                  {filters.helper && (
                    <div>
                      <span className="font-bold text-slate-500">Ajudante:</span>{' '}
                      <span className="font-semibold text-slate-900">{filters.helper}</span>
                    </div>
                  )}
                  {filters.status !== 'todos' && (
                    <div>
                      <span className="font-bold text-slate-500">Status:</span>{' '}
                      <span className="font-semibold text-slate-900">
                        {STATUS_LABELS[filters.status] || filters.status}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* KPI Summary Strip */}
              <div className="grid grid-cols-4 gap-2 mb-6">
                <div className="p-2.5 rounded border border-slate-200 bg-slate-50 text-center">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Total Atendimentos
                  </span>
                  <span className="text-lg font-black text-slate-900 block mt-0.5">
                    {totalMissions}
                  </span>
                </div>

                <div className="p-2.5 rounded border border-emerald-200 bg-emerald-50 text-center">
                  <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                    Concluídos
                  </span>
                  <span className="text-lg font-black text-emerald-800 block mt-0.5">
                    {completedMissions}
                  </span>
                </div>

                <div className="p-2.5 rounded border border-amber-200 bg-amber-50 text-center">
                  <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">
                    Pendentes / Rota
                  </span>
                  <span className="text-lg font-black text-amber-800 block mt-0.5">
                    {pendingMissions + inProgressMissions}
                  </span>
                </div>

                <div className="p-2.5 rounded border border-blue-200 bg-blue-50 text-center">
                  <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider block">
                    Km Total Estimado
                  </span>
                  <span className="text-lg font-black text-blue-800 block mt-0.5">
                    {totalDistanceKm.toFixed(1)} km
                  </span>
                </div>
              </div>

              {/* Printable Table */}
              <div className="border border-slate-300 rounded overflow-hidden mb-6">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 border-b border-slate-300 font-bold uppercase tracking-wider text-[10px]">
                      <th className="py-2 px-2.5 border-r border-slate-200">Data</th>
                      <th className="py-2 px-2.5 border-r border-slate-200">Veículo / Placa</th>
                      <th className="py-2 px-2.5 border-r border-slate-200">Cliente</th>
                      <th className="py-2 px-2.5 border-r border-slate-200">Bairro & Endereço</th>
                      <th className="py-2 px-2.5 border-r border-slate-200">Mecânico / Ajudantes</th>
                      <th className="py-2 px-2.5 border-r border-slate-200">Status</th>
                      <th className="py-2 px-2.5 text-right">Km / Tempo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {reportData.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500">
                          Nenhum registro encontrado para os critérios selecionados.
                        </td>
                      </tr>
                    ) : (
                      reportData.map((mission, idx) => {
                        const veh = vehicles.find((v) => v.id === mission.vehicleId);
                        return (
                          <tr
                            key={mission.id}
                            className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}
                          >
                            <td className="py-2 px-2.5 whitespace-nowrap border-r border-slate-200 align-top">
                              <span className="font-bold text-slate-900 block">
                                {formatDateBR(mission.date)}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                Parada #{mission.order}
                              </span>
                            </td>

                            <td className="py-2 px-2.5 whitespace-nowrap border-r border-slate-200 align-top">
                              <div className="font-semibold text-slate-900">
                                {veh?.model || 'Não atribuído'}
                              </div>
                              <div className="text-[10px] text-slate-500 font-mono">
                                {veh?.plate || '-'}
                              </div>
                            </td>

                            <td className="py-2 px-2.5 border-r border-slate-200 align-top">
                              <span className="font-bold text-slate-900 block">
                                {mission.client || '-'}
                              </span>
                              {mission.serviceType && (
                                <span className="text-[10px] text-slate-500 block">
                                  {mission.serviceType}
                                </span>
                              )}
                            </td>

                            <td className="py-2 px-2.5 border-r border-slate-200 align-top">
                              <span className="font-semibold text-slate-900 block">
                                {mission.neighborhood || '-'}
                              </span>
                              <span className="text-[10px] text-slate-500 block max-w-[180px] truncate" title={mission.fullAddress}>
                                {mission.fullAddress || '-'}
                              </span>
                            </td>

                            <td className="py-2 px-2.5 border-r border-slate-200 align-top">
                              <div className="text-slate-900 font-medium">
                                {mission.mechanicNames || '-'}
                              </div>
                              {mission.helperNames && (
                                <div className="text-[10px] text-slate-500">
                                  Aj: {mission.helperNames}
                                </div>
                              )}
                            </td>

                            <td className="py-2 px-2.5 whitespace-nowrap border-r border-slate-200 align-top">
                              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold border border-slate-300 bg-slate-100 text-slate-800">
                                {STATUS_LABELS[mission.status] || mission.status}
                              </span>
                            </td>

                            <td className="py-2 px-2.5 text-right whitespace-nowrap align-top">
                              <span className="font-bold text-slate-900 block">
                                {mission.distanceKm ? `${mission.distanceKm.toFixed(1)} km` : '-'}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                {mission.durationMinutes ? `${mission.durationMinutes} min` : '-'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Signature and Certification Footer */}
              <div className="pt-6 border-t border-slate-300 flex items-end justify-between gap-6 text-xs text-slate-500">
                <div className="space-y-1">
                  <div>
                    Sistema Rota do Dia · Emissão Eletrônica em {formatDateBR(currentDate)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Documento válido para prestação de contas operacional e controle de frotas.
                  </div>
                </div>

                <div className="text-center w-64">
                  <div className="border-b border-slate-400 pb-1 mb-1" />
                  <div className="text-[11px] font-semibold text-slate-700">
                    Assinatura / Visto do Supervisor
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ============================================================== */}
          {/* STANDARD TABLE MODE: Interactive screen table (hidden in A4 & print) */}
          {/* ============================================================== */}
          {!isPreviewMode && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4 print:hidden">
              
              {/* Document Header */}
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-blue-600 inline-block" />
                    <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                      RELATÓRIO CONSOLIDADO DE ATENDIMENTOS
                    </h1>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Período: <strong>{periodLabel}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPreviewMode(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-sm transition-colors cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Visualizar A4 antes de Imprimir</span>
                  </button>
                </div>
              </div>

              {/* Metric Summary Strips */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Total Atendimentos
                  </span>
                  <span className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 block">
                    {totalMissions}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60">
                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider block">
                    Concluídos
                  </span>
                  <span className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5 block">
                    {completedMissions}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60">
                  <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider block">
                    Pendentes / Em Rota
                  </span>
                  <span className="text-xl font-extrabold text-amber-700 dark:text-amber-300 mt-0.5 block">
                    {pendingMissions + inProgressMissions}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60">
                  <span className="text-[10px] font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider block">
                    Quilometragem Total
                  </span>
                  <span className="text-xl font-extrabold text-blue-700 dark:text-blue-300 mt-0.5 block">
                    {totalDistanceKm.toFixed(1)} km
                  </span>
                </div>
              </div>

              {/* Report Table */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-bold uppercase tracking-wider text-[10px]">
                      <th className="py-2.5 px-3">Data / Ordem</th>
                      <th className="py-2.5 px-3">Veículo / Placa</th>
                      <th className="py-2.5 px-3">Cliente</th>
                      <th className="py-2.5 px-3">Bairro & Endereço</th>
                      <th className="py-2.5 px-3">Mecânico</th>
                      <th className="py-2.5 px-3">Ajudantes</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Km / Duração</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {reportData.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                          Nenhum atendimento corresponde aos filtros selecionados.
                        </td>
                      </tr>
                    ) : (
                      reportData.map((mission) => {
                        const veh = vehicles.find((v) => v.id === mission.vehicleId);
                        return (
                          <tr
                            key={mission.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="py-2 px-3 whitespace-nowrap">
                              <span className="font-semibold text-slate-900 dark:text-white block">
                                {formatDateBR(mission.date)}
                              </span>
                              <span className="text-[10px] text-slate-500">Parada #{mission.order}</span>
                            </td>

                            <td className="py-2 px-3 whitespace-nowrap">
                              <div className="font-bold text-slate-900 dark:text-slate-100">
                                {veh?.model || 'Não definido'}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {veh?.plate || '-'}
                              </div>
                            </td>

                            <td className="py-2 px-3">
                              <span className="font-bold text-slate-900 dark:text-white block">
                                {mission.client || '-'}
                              </span>
                              {mission.serviceType && (
                                <span className="text-[10px] text-slate-500 truncate block max-w-[140px]">
                                  {mission.serviceType}
                                </span>
                              )}
                            </td>

                            <td className="py-2 px-3">
                              <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                                {mission.neighborhood || '-'}
                              </span>
                              <span className="text-[10px] text-slate-500 truncate block max-w-[200px]" title={mission.fullAddress}>
                                {mission.fullAddress || '-'}
                              </span>
                            </td>

                            <td className="py-2 px-3 whitespace-nowrap">
                              <span className="text-slate-800 dark:text-slate-200">
                                {mission.mechanicNames || '-'}
                              </span>
                            </td>

                            <td className="py-2 px-3 whitespace-nowrap">
                              <span className="text-slate-700 dark:text-slate-300">
                                {mission.helperNames || '-'}
                              </span>
                            </td>

                            <td className="py-2 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  STATUS_BADGE_CLASSES[mission.status] || 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {STATUS_LABELS[mission.status] || mission.status}
                              </span>
                            </td>

                            <td className="py-2 px-3 text-right whitespace-nowrap">
                              <span className="font-semibold text-slate-900 dark:text-white block">
                                {mission.distanceKm ? `${mission.distanceKm.toFixed(1)} km` : '-'}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                {mission.durationMinutes ? `${mission.durationMinutes} min` : '-'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer - Not printed */}
        <div className="p-3 sm:p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between print:hidden">
          <span>
            {reportData.length} atendimento(s) selecionado(s) para o relatório
          </span>
          <div className="flex items-center gap-2">
            {!isPreviewMode ? (
              <button
                type="button"
                onClick={() => setIsPreviewMode(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900 transition-colors cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>Visualizar antes de Imprimir</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsPreviewMode(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Editar Filtros</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir / Salvar PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
