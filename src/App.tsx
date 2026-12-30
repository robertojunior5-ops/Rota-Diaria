import React, { useState, useEffect, useRef, useMemo } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { Header } from './components/Header';
import { StatsBar } from './components/StatsBar';
import { RouteTable } from './components/RouteTable';
import { MapContainer } from './components/MapContainer';
import { FleetModal } from './components/FleetModal';
import { MissionModal } from './components/MissionModal';
import { OptimizeRouteModal } from './components/OptimizeRouteModal';
import { NewDayRouteModal } from './components/NewDayRouteModal';
import { LoginScreen } from './components/LoginScreen';
import { UserManagementModal } from './components/UserManagementModal';
import { SafeUserAccount } from './types/auth';
import { getCurrentSession, logoutUser } from './services/authService';
import confetti from 'canvas-confetti';
import {
  MissionStop,
  Vehicle,
  CrewMember,
  MissionStatus,
  RouteFilters,
  DEFAULT_ROUTE_FILTERS,
} from './types/route';
import { getTodayDateString, formatDateBR } from './data/initialData';
import {
  DEFAULT_DEPOT,
  KNOWN_LOCATIONS,
  calculateDistanceKm,
  estimateDurationMinutes,
} from './services/routeOptimizer';
import {
  getActiveCrewAssignments,
  isCrewNameInField,
  syncCrewAvailability,
} from './services/crewSync';
import { downloadCSV } from './utils/csv';
import {
  ThemeMode,
  getInitialTheme,
  saveStoredTheme,
  hasStoredThemePreference,
  getStoredDate,
  setStoredDate,
  getStoredVehicles,
  saveStoredVehicles,
  getStoredCrew,
  saveStoredCrew,
  getStoredMissions,
  saveStoredMissions,
  resetToInitialData,
} from './services/storageService';

export default function App() {
  const [apiKey] = useState<string>(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '');

  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [date, setDate] = useState<string>(getStoredDate());
  const [vehicles, setVehicles] = useState<Vehicle[]>(getStoredVehicles());
  const [missions, setMissions] = useState<MissionStop[]>(getStoredMissions());
  const [crew, setCrew] = useState<CrewMember[]>(() => {
    const initialDate = getStoredDate();
    const initialVehicles = getStoredVehicles();
    const initialMissions = getStoredMissions();
    const initialCrew = getStoredCrew();
    return syncCrewAvailability(initialCrew, initialMissions, initialVehicles, initialDate);
  });

  const [activeView, setActiveView] = useState<'split' | 'table' | 'map'>('split');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [filters, setFilters] = useState<RouteFilters>(DEFAULT_ROUTE_FILTERS);
  const [focusedStop, setFocusedStop] = useState<MissionStop | null>(null);

  // Unsaved route changes state (Botão Salvar)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  // Modals state
  const [isFleetModalOpen, setIsFleetModalOpen] = useState(false);
  const [isMissionModalOpen, setIsMissionModalOpen] = useState(false);
  const [missionToEdit, setMissionToEdit] = useState<MissionStop | null>(null);
  const [initialMissionPreset, setInitialMissionPreset] = useState<string | undefined>(undefined);
  const [isOptimizerModalOpen, setIsOptimizerModalOpen] = useState(false);
  const [isNewDayModalOpen, setIsNewDayModalOpen] = useState(false);

  // User Authentication & Session
  const [currentUser, setCurrentUser] = useState<SafeUserAccount | null>(() => {
    const session = getCurrentSession();
    return session?.user || null;
  });
  const [isUserManagementOpen, setIsUserManagementOpen] = useState(false);

  // Toast / notification feedback
  const [notification, setNotification] = useState<string | null>(null);
  const notificationTimerRef = useRef<number | null>(null);

  // Quota exceeded listener
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Sync .dark class on <html> element whenever theme changes
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
  }, [theme]);

  // Follow system preference dynamically when no explicit user preference is stored
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      if (!hasStoredThemePreference()) {
        setTheme(e.matches ? 'dark' : 'light');
      }
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const handleQuotaExceeded = () => {
      setQuotaExceeded(true);
    };

    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  // Keep active date synced when calendar day rolls over while tab stays open
  const lastTrackedTodayRef = useRef<string>(getTodayDateString());
  useEffect(() => {
    const checkDayRollover = () => {
      const currentToday = getTodayDateString();
      if (currentToday !== lastTrackedTodayRef.current) {
        const prevToday = lastTrackedTodayRef.current;
        lastTrackedTodayRef.current = currentToday;
        setDate((prevDate) => {
          if (prevDate === prevToday || prevDate < currentToday) {
            setStoredDate(currentToday);
            return currentToday;
          }
          return prevDate;
        });
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkDayRollover();
      }
    };

    window.addEventListener('focus', checkDayRollover);
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = window.setInterval(checkDayRollover, 60000);

    return () => {
      window.removeEventListener('focus', checkDayRollover);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(interval);
    };
  }, []);

  const handleToggleTheme = () => {
    const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    saveStoredTheme(nextTheme);
  };

  // Show temporary toast (clears previous timer so rapid notifications don't vanish early)
  const showNotification = (msg: string) => {
    setNotification(msg);
    if (notificationTimerRef.current !== null) {
      window.clearTimeout(notificationTimerRef.current);
    }
    notificationTimerRef.current = window.setTimeout(() => {
      setNotification(null);
      notificationTimerRef.current = null;
    }, 4000);
  };

  useEffect(() => {
    return () => {
      if (notificationTimerRef.current !== null) {
        window.clearTimeout(notificationTimerRef.current);
      }
    };
  }, []);

  const handleLoginSuccess = (user: SafeUserAccount) => {
    setCurrentUser(user);
    showNotification(`Bem-vindo ao sistema, ${user.name}!`);
  };

  const handleLogout = () => {
    logoutUser();
    setCurrentUser(null);
    showNotification('Sessão encerrada com sucesso.');
  };

  // Sync date change & crew availability for the selected day
  const handleDateChange = (newDate: string) => {
    setDate(newDate);
    setCrew((prevCrew) => syncCrewAvailability(prevCrew, missions, vehicles, newDate));
    if (!hasUnsavedChanges) {
      setStoredDate(newDate);
    }
    if (filters.startDate || filters.endDate) {
      setFilters((prev) => ({ ...prev, startDate: '', endDate: '' }));
    }
  };

  // Helper to sync crew availability when missions or vehicles change.
  // Only persists crew immediately when `persist` is true (e.g. direct vehicle edits),
  // preventing unsaved mission edits from leaving localStorage crew out of sync.
  const applyCrewSync = (
    prevMissions: MissionStop[],
    nextMissions: MissionStop[],
    targetDate: string = date,
    nextVehicles: Vehicle[] = vehicles,
    prevVehicles: Vehicle[] = vehicles,
    persist: boolean = false
  ) => {
    setCrew((prevCrew) => {
      const previousAssignedIds = new Set(
        getActiveCrewAssignments(prevCrew, prevMissions, prevVehicles, targetDate).keys()
      );
      const nextCrew = syncCrewAvailability(prevCrew, nextMissions, nextVehicles, targetDate, {
        previousAssignedIds,
      });
      if (persist && nextCrew !== prevCrew) {
        saveStoredCrew(nextCrew);
      }
      return nextCrew;
    });
  };

  const getNextOrderForDate = (targetDate: string, list: MissionStop[] = missions): number => {
    const maxOrder = list
      .filter((m) => m.date === targetDate)
      .reduce((max, m) => Math.max(max, m.order || 0), 0);
    return maxOrder + 1;
  };

  // Explicit Save Route handler (Botão Salvar quando a rota do dia for alterada ou adicionada uma nova rota)
  const handleSaveRouteChanges = () => {
    saveStoredMissions(missions);
    saveStoredCrew(crew);
    setStoredDate(date);
    setHasUnsavedChanges(false);
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    setLastSavedAt(`${hh}:${mm}`);
    showNotification(`Rota do dia (${formatDateBR(date)}) salva com sucesso!`);
  };

  // Warn before closing tab with unsaved route changes and support Ctrl+S / Cmd+S
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        if (hasUnsavedChanges) {
          e.preventDefault();
          handleSaveRouteChanges();
        }
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('keydown', handleKeyDown);
    };
  });

  // Save vehicles (and re-sync driver availability if vehicle drivers changed)
  const handleSaveVehicles = (newVehicles: Vehicle[]) => {
    const prevVehicles = vehicles;
    setVehicles(newVehicles);
    saveStoredVehicles(newVehicles);
    applyCrewSync(missions, missions, date, newVehicles, prevVehicles, true);
  };

  // Save crew
  const handleSaveCrew = (newCrew: CrewMember[]) => {
    setCrew(newCrew);
    saveStoredCrew(newCrew);
  };

  // Save single mission (create or edit) and update crew availability
  const handleSaveMission = (mission: MissionStop) => {
    const existingIndex = missions.findIndex((m) => m.id === mission.id);
    let updated: MissionStop[];
    if (existingIndex >= 0) {
      updated = [...missions];
      updated[existingIndex] = mission;
    } else {
      const nextOrder =
        mission.order && mission.order > 0
          ? mission.order
          : getNextOrderForDate(mission.date, missions);
      updated = [...missions, { ...mission, order: nextOrder }];
    }
    applyCrewSync(missions, updated, date);
    setMissions(updated);
    setHasUnsavedChanges(true);
    showNotification(`Atendimento "${mission.client}" atualizado na grade. Clique em "Salvar" para gravar.`);
  };

  // AUTO-EDITÁVEL: Update single cell field directly in spreadsheet
  const handleUpdateMissionField = <K extends keyof MissionStop>(
    stopId: string,
    field: K,
    value: MissionStop[K]
  ) => {
    const updated = missions.map((m) => {
      if (m.id !== stopId) return m;

      const modified: MissionStop = { ...m, [field]: value };

      // If neighborhood changed, auto-update coordinates and distance
      if (field === 'neighborhood' && typeof value === 'string') {
        const upper = value.toUpperCase().trim();
        const loc = KNOWN_LOCATIONS[upper];
        if (loc) {
          modified.coordinates = { lat: loc.lat, lng: loc.lng };
          modified.fullAddress = loc.defaultAddress;
          const dist = calculateDistanceKm(
            DEFAULT_DEPOT.coordinates.lat,
            DEFAULT_DEPOT.coordinates.lng,
            loc.lat,
            loc.lng
          );
          modified.distanceKm = dist;
          modified.durationMinutes = estimateDurationMinutes(dist);
        }
      }

      return modified;
    });

    if (
      field === 'vehicleId' ||
      field === 'mechanicNames' ||
      field === 'helperNames' ||
      field === 'status' ||
      field === 'date'
    ) {
      applyCrewSync(missions, updated, date);
    }

    setMissions(updated);
    setHasUnsavedChanges(true);
  };

  // AUTO-EDITÁVEL: Add a new blank row ready for typing directly in cells
  const handleAddBlankRow = () => {
    const nextOrder = getNextOrderForDate(date, missions);
    const activeVeh = vehicles.find((v) => v.status === 'ativo') || vehicles[0];

    const blankMission: MissionStop = {
      id: `miss-${Date.now()}`,
      vehicleId: activeVeh?.id || 'veh-1',
      date: date,
      client: '',
      neighborhood: '',
      fullAddress: '',
      coordinates: { lat: DEFAULT_DEPOT.coordinates.lat, lng: DEFAULT_DEPOT.coordinates.lng },
      mechanicNames: '',
      helperNames: '',
      serviceType: '',
      status: 'pendente',
      priority: 'normal',
      order: nextOrder,
      distanceKm: 0,
      durationMinutes: 0,
    };

    const updated = [...missions, blankMission];
    applyCrewSync(missions, updated, date);
    setMissions(updated);
    setHasUnsavedChanges(true);
    showNotification('Nova linha em branco inserida na planilha. Clique em "Salvar" para gravar.');
  };

  // Limpar todos os atendimentos da planilha (somente em memória até clicar em "Salvar")
  const handleClearMissions = () => {
    applyCrewSync(missions, [], date);
    setMissions([]);
    setHasUnsavedChanges(true);
    setFocusedStop(null);
    showNotification('Planilha esvaziada. Clique em "Salvar" para confirmar a remoção.');
  };

  // Delete mission (Direct execution without window.confirm to avoid iframe sandbox blocking)
  const handleDeleteMission = (stopId: string) => {
    const toDelete = missions.find((m) => m.id === stopId);
    const updated = missions.filter((m) => m.id !== stopId);
    applyCrewSync(missions, updated, date);
    setMissions(updated);
    setHasUnsavedChanges(true);
    if (focusedStop?.id === stopId) {
      setFocusedStop(null);
    }
    showNotification(
      toDelete
        ? `Atendimento "${toDelete.client}" removido da planilha. Clique em "Salvar" para confirmar.`
        : 'Linha removida. Clique em "Salvar" para confirmar.'
    );
  };

  // Update status directly from table
  const handleUpdateStatus = (stopId: string, status: MissionStatus) => {
    const updated = missions.map((m) => (m.id === stopId ? { ...m, status } : m));
    applyCrewSync(missions, updated, date);
    setMissions(updated);
    setHasUnsavedChanges(true);
  };

  // Locate stop on map
  const handleLocateStop = (stop: MissionStop) => {
    setFocusedStop(stop);
    if (activeView === 'table') {
      setActiveView('split');
    }
  };

  // Open edit modal
  const handleEditStop = (stop: MissionStop) => {
    setMissionToEdit(stop);
    setInitialMissionPreset(undefined);
    setIsMissionModalOpen(true);
  };

  // Apply optimized route results by merging updated stops into the full missions list
  // so missions belonging to other dates are never overwritten.
  const handleApplyOptimization = (optimizedDayMissions: MissionStop[]) => {
    const optimizedById = new Map(optimizedDayMissions.map((m) => [m.id, m]));
    const updated = missions.map((m) => optimizedById.get(m.id) || m);
    applyCrewSync(missions, updated, date);
    setMissions(updated);
    setHasUnsavedChanges(true);
    showNotification('Rotas reordenadas e otimizadas! Clique em "Salvar" para gravar.');
  };

  // Reset data to spreadsheet initial seed
  const handleResetData = () => {
    const reset = resetToInitialData();
    setVehicles(reset.vehicles);
    setCrew(reset.crew);
    setMissions(reset.missions);
    const today = getStoredDate();
    setDate(today);
    setFilters(DEFAULT_ROUTE_FILTERS);
    setSelectedVehicleId(null);
    setHasUnsavedChanges(false);
    setLastSavedAt(null);
    setFocusedStop(null);
    showNotification(`Planilha reiniciada sem registros para hoje (${formatDateBR(today)}).`);
  };

  // Create new day route (Registro de NOVA ROTA para dia posterior)
  const handleCreateNewDayRoute = (
    newDate: string,
    options: { cloneTeams: boolean; carryOverPending: boolean }
  ) => {
    let updatedMissions = [...missions];

    if (options.carryOverPending) {
      // Find uncompleted missions from current date (including 'no_local')
      const pendingFromToday = missions.filter(
        (m) => m.date === date && m.status !== 'concluido'
      );
      const startOrder = getNextOrderForDate(newDate, updatedMissions);

      // Create copies for the new date
      const carriedOver: MissionStop[] = pendingFromToday.map((m, idx) => ({
        ...m,
        id: `miss-${Date.now()}-${idx}`,
        date: newDate,
        status: 'pendente',
        order: startOrder + idx,
        mechanicNames: options.cloneTeams ? m.mechanicNames : '',
        helperNames: options.cloneTeams ? m.helperNames : '',
      }));

      updatedMissions = [...updatedMissions, ...carriedOver];
    }

    setMissions(updatedMissions);
    setCrew((prevCrew) =>
      syncCrewAvailability(prevCrew, updatedMissions, vehicles, newDate)
    );
    setDate(newDate);
    setFilters((prev) => ({ ...prev, startDate: '', endDate: '' }));
    setHasUnsavedChanges(true);

    try {
      confetti({
        particleCount: 90,
        spread: 60,
        origin: { y: 0.5 },
      });
    } catch {
      // safe fallback
    }

    const formattedNewDate = formatDateBR(newDate);
    showNotification(`Nova Rota do Dia (${formattedNewDate}) criada! Clique em "Salvar" para gravar.`);
  };

  // Filter missions for the current day
  const dailyMissions = useMemo(() => missions.filter((m) => m.date === date), [missions, date]);

  // Apply date-range + multi-field filters (Mecânico, Cliente, Ajudantes, Bairro, Status) + vehicle + search
  const filteredMissions = useMemo(() => {
    const hasDateRange = Boolean(filters.startDate || filters.endDate);
    return missions.filter((m) => {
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

      if (filters.status !== 'todos' && m.status !== filters.status) {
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
  }, [missions, date, filters, selectedVehicleId]);

  // Export CSV (RFC 4180 safe Blob download)
  const handleExportCSV = () => {
    const headers = [
      'DATA',
      'ORDEM',
      'VEICULO',
      'PLACA',
      'MOTORISTA',
      'CLIENTE',
      'BAIRRO',
      'ENDERECO',
      'MECANICO',
      'AJUDANTES',
      'STATUS',
      'DISTANCIA_KM',
      'DURACAO_MIN',
    ];

    const rows = filteredMissions.map((m) => {
      const v = vehicles.find((veh) => veh.id === m.vehicleId);
      return [
        formatDateBR(m.date),
        m.order,
        v?.model || '',
        v?.plate || '',
        v?.defaultDriverName || '',
        m.client,
        m.neighborhood,
        m.fullAddress || '',
        m.mechanicNames,
        m.helperNames,
        m.status,
        m.distanceKm || 0,
        m.durationMinutes || 0,
      ];
    });

    downloadCSV(`ROTA_DO_DIA_${date.replace(/-/g, '')}.csv`, headers, rows);
  };

  if (!currentUser) {
    return (
      <LoginScreen
        onLoginSuccess={handleLoginSuccess}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-200">
      {/* Toast Notification Banner */}
      {notification && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 dark:bg-slate-800 text-white px-4 py-2.5 rounded-lg shadow-xl border border-slate-700 dark:border-slate-600 text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>{notification}</span>
        </div>
      )}

      {/* Required Google Maps Platform Quota Exceeded Sticky Notice */}
      {quotaExceeded && (
        <div className="bg-amber-50 dark:bg-amber-950/90 border-b border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Cota da plataforma Google Maps atingida. Se você for o proprietário do aplicativo, acesse o{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 dark:text-amber-100 hover:text-amber-800"
            >
              site para desenvolvedores do Google Maps
            </a>{' '}
            para obter instruções sobre como atualizar sua conta.
          </span>
        </div>
      )}

      {/* Main Top Header */}
      <Header
        currentDate={date}
        onDateChange={handleDateChange}
        onOpenFleetModal={() => setIsFleetModalOpen(true)}
        onOpenOptimizerModal={() => setIsOptimizerModalOpen(true)}
        onResetData={handleResetData}
        activeView={activeView}
        setActiveView={setActiveView}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        hasUnsavedChanges={hasUnsavedChanges}
        onSaveRoute={handleSaveRouteChanges}
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenUserManagement={() => setIsUserManagementOpen(true)}
      />

      {/* Operational Dispatcher KPI Strip */}
      <StatsBar vehicles={vehicles} missions={filteredMissions} />

      {/* Main Workspace (Split Screen / Table / Map) */}
      <main className="flex-1 p-3 lg:p-4 max-w-[1720px] w-full mx-auto overflow-hidden flex flex-col">
        {(() => {
          const workspace = (
            <>
              {activeView === 'split' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 h-[calc(100vh-175px)] min-h-[600px]">
                  {/* Left 7 Cols: Rota do Dia Spreadsheet Grid (Auto-editável) */}
                  <div className="lg:col-span-7 h-full flex flex-col overflow-hidden">
                    <RouteTable
                      date={date}
                      missions={filteredMissions}
                      allMissions={missions}
                      vehicles={vehicles}
                      crew={crew}
                      selectedVehicleId={selectedVehicleId}
                      onSelectVehicle={setSelectedVehicleId}
                      filters={filters}
                      onFiltersChange={setFilters}
                      onResetFilters={() => setFilters(DEFAULT_ROUTE_FILTERS)}
                      hasUnsavedChanges={hasUnsavedChanges}
                      lastSavedAt={lastSavedAt}
                      onSaveRoute={handleSaveRouteChanges}
                      onLocateStop={handleLocateStop}
                      onEditStop={handleEditStop}
                      onDeleteStop={handleDeleteMission}
                      onUpdateStatus={handleUpdateStatus}
                      onUpdateMissionField={handleUpdateMissionField}
                      onAddBlankRow={handleAddBlankRow}
                      onExportCSV={handleExportCSV}
                      onClearMissions={handleClearMissions}
                      onOpenNewMission={() => {
                        setInitialMissionPreset(undefined);
                        setMissionToEdit(null);
                        setIsMissionModalOpen(true);
                      }}
                      onOpenNewDayRouteModal={() => setIsNewDayModalOpen(true)}
                    />
                  </div>

                  {/* Right 5 Cols: Google Maps Platform Live Route Map */}
                  <div className="lg:col-span-5 h-full flex flex-col overflow-hidden">
                    <MapContainer
                      apiKey={apiKey}
                      missions={filteredMissions}
                      vehicles={vehicles}
                      selectedVehicleId={selectedVehicleId}
                      focusedStop={focusedStop}
                      onSelectStop={(stop) => setFocusedStop(stop)}
                      theme={theme}
                    />
                  </div>
                </div>
              )}

              {activeView === 'table' && (
                <div className="h-[calc(100vh-175px)] min-h-[600px] flex flex-col">
                  <RouteTable
                    date={date}
                    missions={filteredMissions}
                    allMissions={missions}
                    vehicles={vehicles}
                    crew={crew}
                    selectedVehicleId={selectedVehicleId}
                    onSelectVehicle={setSelectedVehicleId}
                    filters={filters}
                    onFiltersChange={setFilters}
                    onResetFilters={() => setFilters(DEFAULT_ROUTE_FILTERS)}
                    hasUnsavedChanges={hasUnsavedChanges}
                    lastSavedAt={lastSavedAt}
                    onSaveRoute={handleSaveRouteChanges}
                    onLocateStop={handleLocateStop}
                    onEditStop={handleEditStop}
                    onDeleteStop={handleDeleteMission}
                    onUpdateStatus={handleUpdateStatus}
                    onUpdateMissionField={handleUpdateMissionField}
                    onAddBlankRow={handleAddBlankRow}
                    onExportCSV={handleExportCSV}
                    onClearMissions={handleClearMissions}
                    onOpenNewMission={() => {
                      setInitialMissionPreset(undefined);
                      setMissionToEdit(null);
                      setIsMissionModalOpen(true);
                    }}
                    onOpenNewDayRouteModal={() => setIsNewDayModalOpen(true)}
                  />
                </div>
              )}

              {activeView === 'map' && (
                <div className="h-[calc(100vh-175px)] min-h-[600px] flex flex-col">
                  <MapContainer
                    apiKey={apiKey}
                    missions={filteredMissions}
                    vehicles={vehicles}
                    selectedVehicleId={selectedVehicleId}
                    focusedStop={focusedStop}
                    onSelectStop={(stop) => setFocusedStop(stop)}
                    theme={theme}
                  />
                </div>
              )}
            </>
          );

          return apiKey ? (
            <APIProvider apiKey={apiKey}>{workspace}</APIProvider>
          ) : (
            workspace
          );
        })()}
      </main>

      {/* Modals */}
      <FleetModal
        isOpen={isFleetModalOpen}
        onClose={() => setIsFleetModalOpen(false)}
        vehicles={vehicles}
        crew={crew}
        missions={missions}
        currentDate={date}
        onSaveVehicles={handleSaveVehicles}
        onSaveCrew={handleSaveCrew}
      />

      <MissionModal
        isOpen={isMissionModalOpen}
        onClose={() => {
          setIsMissionModalOpen(false);
          setMissionToEdit(null);
          setInitialMissionPreset(undefined);
        }}
        onSave={handleSaveMission}
        missionToEdit={missionToEdit}
        vehicles={vehicles}
        crew={crew}
        currentDate={date}
        initialPreset={initialMissionPreset}
      />

      <OptimizeRouteModal
        isOpen={isOptimizerModalOpen}
        onClose={() => setIsOptimizerModalOpen(false)}
        missions={dailyMissions}
        vehicles={vehicles}
        initialVehicleId={selectedVehicleId}
        onApplyOptimization={handleApplyOptimization}
      />

      <NewDayRouteModal
        isOpen={isNewDayModalOpen}
        onClose={() => setIsNewDayModalOpen(false)}
        currentDate={date}
        vehicles={vehicles}
        crew={crew}
        currentMissions={dailyMissions}
        onCreateNewDayRoute={handleCreateNewDayRoute}
      />

      <UserManagementModal
        isOpen={isUserManagementOpen}
        onClose={() => setIsUserManagementOpen(false)}
        currentUser={currentUser}
        onUserListChange={() => {
          const session = getCurrentSession();
          if (session?.user) {
            setCurrentUser(session.user);
          }
        }}
      />
    </div>
  );
}
