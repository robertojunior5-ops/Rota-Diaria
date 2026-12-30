import { Vehicle, CrewMember, MissionStop, DepotLocation } from '../types/route';
import { getTodayDateString } from '../data/initialData';

export type ThemeMode = 'light' | 'dark';

const LEGACY_SEED_DATE = '2026-09-28';

const STORAGE_KEYS = {
  SELECTED_DATE: 'rotadodia_date_v1',
  LAST_ACTIVE_DAY: 'rotadodia_last_day_v1',
  THEME: 'rotadodia_theme_v1',
};

// Chaves da versão antiga (dados só neste navegador). Lidas uma única vez
// para oferecer a importação ao banco; nunca gravadas de novo.
const LEGACY_KEYS = {
  VEHICLES: 'rotadodia_vehicles_v1',
  CREW: 'rotadodia_crew_v1',
  MISSIONS: 'rotadodia_missions_v2',
  DEPOT: 'rotadodia_depot_v1',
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

export interface LegacyLocalData {
  vehicles: Vehicle[];
  crew: CrewMember[];
  missions: MissionStop[];
  depot: DepotLocation | null;
}

function readLegacyArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

/**
 * Lê (sem gravar nada e sem semear dados de exemplo) o que a versão antiga
 * guardou neste navegador, para a importação única ao banco com a
 * confirmação do administrador. Missões de demonstração (miss-1..miss-8)
 * ficam de fora; contas e senhas locais nunca são importadas.
 */
export const readLegacyLocalData = (): LegacyLocalData => {
  const vehicles = readLegacyArray<Vehicle>(LEGACY_KEYS.VEHICLES).filter(
    (v) => v && typeof v.id === 'string'
  );
  const crew = readLegacyArray<CrewMember>(LEGACY_KEYS.CREW).filter(
    (c) => c && typeof c.id === 'string'
  );
  const missions = readLegacyArray<MissionStop>(LEGACY_KEYS.MISSIONS).filter(
    (m) => m && typeof m.id === 'string' && !/^miss-[1-8]$/.test(m.id)
  );

  let depot: DepotLocation | null = null;
  try {
    const raw = localStorage.getItem(LEGACY_KEYS.DEPOT);
    if (raw) {
      const parsed = JSON.parse(raw) as DepotLocation;
      if (parsed && typeof parsed.name === 'string' && parsed.coordinates) {
        depot = parsed;
      }
    }
  } catch {
    depot = null;
  }

  return { vehicles, crew, missions, depot };
};
