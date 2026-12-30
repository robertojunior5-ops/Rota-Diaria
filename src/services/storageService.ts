import { Vehicle, CrewMember, MissionStop, DepotLocation } from '../types/route';
import {
  INITIAL_VEHICLES,
  INITIAL_CREW,
  getTodayDateString,
} from '../data/initialData';
import { DEFAULT_DEPOT } from './routeOptimizer';

export type ThemeMode = 'light' | 'dark';

const LEGACY_SEED_DATE = '2026-09-28';

const STORAGE_KEYS = {
  VEHICLES: 'rotadodia_vehicles_v1',
  CREW: 'rotadodia_crew_v1',
  MISSIONS: 'rotadodia_missions_v2',
  CLEARED_DEMO: 'rotadodia_cleared_demo_v2',
  SELECTED_DATE: 'rotadodia_date_v1',
  LAST_ACTIVE_DAY: 'rotadodia_last_day_v1',
  DEPOT: 'rotadodia_depot_v1',
  THEME: 'rotadodia_theme_v1',
};

export const hasStoredThemePreference = (): boolean => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.THEME);
    return raw === 'light' || raw === 'dark';
  } catch {
    return false;
  }
};

export const getInitialTheme = (): ThemeMode => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.THEME);
    if (raw === 'dark' || raw === 'light') {
      return raw;
    }
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  } catch {
    return 'light';
  }
};

export const saveStoredTheme = (theme: ThemeMode): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  } catch {
    // ignore storage quota errors
  }
};

const isValidDepot = (value: unknown): value is DepotLocation => {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<DepotLocation>;
  return Boolean(
    typeof candidate.name === 'string' &&
      typeof candidate.address === 'string' &&
      candidate.coordinates &&
      typeof candidate.coordinates.lat === 'number' &&
      typeof candidate.coordinates.lng === 'number'
  );
};

export const getStoredDepot = (): DepotLocation => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEPOT);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.DEPOT, JSON.stringify(DEFAULT_DEPOT));
      return DEFAULT_DEPOT;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isValidDepot(parsed)) {
      localStorage.setItem(STORAGE_KEYS.DEPOT, JSON.stringify(DEFAULT_DEPOT));
      return DEFAULT_DEPOT;
    }
    return parsed;
  } catch {
    return DEFAULT_DEPOT;
  }
};

export const saveStoredDepot = (depot: DepotLocation): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.DEPOT, JSON.stringify(depot));
  } catch {
    // ignore storage quota errors
  }
};

export const getStoredDate = (): string => {
  const today = getTodayDateString();
  try {
    const storedDate = localStorage.getItem(STORAGE_KEYS.SELECTED_DATE);
    const lastActiveDay = localStorage.getItem(STORAGE_KEYS.LAST_ACTIVE_DAY);

    if (lastActiveDay !== today) {
      localStorage.setItem(STORAGE_KEYS.LAST_ACTIVE_DAY, today);
      if (!storedDate || storedDate === LEGACY_SEED_DATE || storedDate < today) {
        localStorage.setItem(STORAGE_KEYS.SELECTED_DATE, today);
        return today;
      }
    }

    if (!storedDate || storedDate === LEGACY_SEED_DATE) {
      localStorage.setItem(STORAGE_KEYS.SELECTED_DATE, today);
      return today;
    }

    return storedDate;
  } catch {
    return today;
  }
};

export const setStoredDate = (date: string): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.SELECTED_DATE, date);
    localStorage.setItem(STORAGE_KEYS.LAST_ACTIVE_DAY, getTodayDateString());
  } catch {
    // ignore storage quota errors
  }
};

export const getStoredVehicles = (): Vehicle[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.VEHICLES);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.VEHICLES, JSON.stringify(INITIAL_VEHICLES));
      return INITIAL_VEHICLES;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      localStorage.setItem(STORAGE_KEYS.VEHICLES, JSON.stringify(INITIAL_VEHICLES));
      return INITIAL_VEHICLES;
    }
    return parsed as Vehicle[];
  } catch {
    return INITIAL_VEHICLES;
  }
};

export const saveStoredVehicles = (vehicles: Vehicle[]): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.VEHICLES, JSON.stringify(vehicles));
  } catch {
    // ignore storage quota errors
  }
};

export const getStoredCrew = (): CrewMember[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CREW);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.CREW, JSON.stringify(INITIAL_CREW));
      return INITIAL_CREW;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      localStorage.setItem(STORAGE_KEYS.CREW, JSON.stringify(INITIAL_CREW));
      return INITIAL_CREW;
    }
    return parsed as CrewMember[];
  } catch {
    return INITIAL_CREW;
  }
};

export const saveStoredCrew = (crew: CrewMember[]): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.CREW, JSON.stringify(crew));
  } catch {
    // ignore storage quota errors
  }
};

export const getStoredMissions = (): MissionStop[] => {
  try {
    // If user previously had demo seed in v1, clear it out once so it starts with zero records
    if (!localStorage.getItem(STORAGE_KEYS.CLEARED_DEMO)) {
      localStorage.setItem(STORAGE_KEYS.CLEARED_DEMO, 'true');
      localStorage.removeItem('rotadodia_missions_v1');
      localStorage.setItem(STORAGE_KEYS.MISSIONS, JSON.stringify([]));
      return [];
    }

    const raw = localStorage.getItem(STORAGE_KEYS.MISSIONS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.MISSIONS, JSON.stringify([]));
      return [];
    }
    const parsed: MissionStop[] = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [];
    }

    // Check if the list contains the old demo seed records (e.g. HEMORIO from miss-1)
    const hasDemoSeeds = parsed.some((m) => m.id === 'miss-1' && m.client === 'HEMORIO');
    if (hasDemoSeeds) {
      localStorage.setItem(STORAGE_KEYS.MISSIONS, JSON.stringify([]));
      return [];
    }

    return parsed;
  } catch {
    return [];
  }
};

export const saveStoredMissions = (missions: MissionStop[]): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.MISSIONS, JSON.stringify(missions));
  } catch {
    // ignore storage quota errors
  }
};

export const clearAllMissions = (): MissionStop[] => {
  try {
    localStorage.setItem(STORAGE_KEYS.MISSIONS, JSON.stringify([]));
    localStorage.removeItem('rotadodia_missions_v1');
  } catch {
    // ignore
  }
  return [];
};

export const resetToInitialData = (): { vehicles: Vehicle[]; crew: CrewMember[]; missions: MissionStop[] } => {
  const today = getTodayDateString();
  try {
    localStorage.setItem(STORAGE_KEYS.VEHICLES, JSON.stringify(INITIAL_VEHICLES));
    localStorage.setItem(STORAGE_KEYS.CREW, JSON.stringify(INITIAL_CREW));
    localStorage.setItem(STORAGE_KEYS.MISSIONS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.SELECTED_DATE, today);
    localStorage.setItem(STORAGE_KEYS.LAST_ACTIVE_DAY, today);
    localStorage.setItem(STORAGE_KEYS.DEPOT, JSON.stringify(DEFAULT_DEPOT));
  } catch {
    // ignore
  }
  return {
    vehicles: INITIAL_VEHICLES,
    crew: INITIAL_CREW,
    missions: [],
  };
};
