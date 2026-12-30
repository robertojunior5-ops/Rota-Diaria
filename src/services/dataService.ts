import { Vehicle, CrewMember, MissionStop, DepotLocation } from '../types/route';
import { apiRequest } from './apiClient';
import { LegacyLocalData } from './storageService';

export interface ServerState {
  vehicles: Vehicle[];
  crew: CrewMember[];
  missions: MissionStop[];
  depot: DepotLocation | null;
}

/** Estado completo gravado no banco (veículos, equipe, missões e base). */
export const fetchServerState = async (): Promise<ServerState> => {
  const data = await apiRequest<ServerState>('/api/state');
  return {
    vehicles: Array.isArray(data.vehicles) ? data.vehicles : [],
    crew: Array.isArray(data.crew) ? data.crew : [],
    missions: Array.isArray(data.missions) ? data.missions : [],
    depot: data.depot || null,
  };
};

export const saveVehiclesToServer = async (vehicles: Vehicle[]): Promise<void> => {
  await apiRequest('/api/vehicles', { method: 'PUT', body: { vehicles } });
};

export const saveCrewToServer = async (crew: CrewMember[]): Promise<void> => {
  await apiRequest('/api/crew', { method: 'PUT', body: { crew } });
};

export const saveMissionsToServer = async (missions: MissionStop[]): Promise<void> => {
  await apiRequest('/api/missions', { method: 'PUT', body: { missions } });
};

export const saveDepotToServer = async (depot: DepotLocation): Promise<void> => {
  await apiRequest('/api/depot', { method: 'PUT', body: { depot } });
};

export interface ImportResult {
  vehicles: number;
  crew: number;
  missions: number;
  depot: boolean;
}

/**
 * Importação única dos dados antigos deste navegador. O servidor recusa se
 * o banco já tiver dados, para nunca sobrescrever registros reais.
 */
export const importLegacyDataToServer = async (
  legacy: LegacyLocalData
): Promise<ImportResult> => {
  const data = await apiRequest<{ imported: ImportResult }>('/api/import/local', {
    method: 'POST',
    body: {
      vehicles: legacy.vehicles,
      crew: legacy.crew,
      missions: legacy.missions,
      depot: legacy.depot,
    },
  });
  return data.imported;
};
