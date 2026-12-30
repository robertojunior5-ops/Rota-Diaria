import { Vehicle, CrewMember, MissionStop, DepotLocation } from '../types/route';
import { ApiError, apiRequest } from './apiClient';
import {
  cacheState, readCachedState, enqueueMutation, flushQueue, markSynced,
  initOfflineSync, Collection,
} from './offlineService';
import { LegacyLocalData } from './storageService';

export interface ServerState {
  vehicles: Vehicle[];
  crew: CrewMember[];
  missions: MissionStop[];
  depot: DepotLocation | null;
}

/** Estado completo gravado no banco (veículos, equipe, missões e base). */
const normalize = (data: Partial<ServerState>): ServerState => ({
  vehicles: Array.isArray(data.vehicles) ? data.vehicles : [],
  crew: Array.isArray(data.crew) ? data.crew : [],
  missions: Array.isArray(data.missions) ? data.missions : [],
  depot: data.depot || null,
});

export const fetchServerState = async (): Promise<ServerState> => {
  try {
    const state = normalize(await apiRequest<ServerState>('/api/state'));
    cacheState(state);
    markSynced();
    return state;
  } catch (err) {
    // Offline: usa a última cópia conhecida em vez de travar o sistema.
    if (err instanceof ApiError && err.status === 0) {
      const cached = readCachedState<ServerState>();
      if (cached) return normalize(cached);
    }
    throw err;
  }
};

/** Salva no servidor; sem conexão, guarda no aparelho e enfileira p/ sincronizar. */
const saveCollection = async (collection: Collection, payload: unknown): Promise<void> => {
  const cached = readCachedState<ServerState>() ?? normalize({});
  cacheState({ ...cached, [collection]: payload });
  try {
    await apiRequest(`/api/${collection}`, { method: 'PUT', body: { [collection]: payload } });
    markSynced();
  } catch (err) {
    if (err instanceof ApiError && err.status === 0) {
      enqueueMutation(collection, payload);
      return; // alteração preservada; badge mostra pendências
    }
    throw err;
  }
};

/** Envia pendências e recarrega o estado (última sincronização vence). */
export const syncOfflineQueue = async (): Promise<ServerState | null> => {
  const { remaining } = await flushQueue((path, body) =>
    apiRequest(path, { method: 'PUT', body })
  );
  if (remaining > 0) return null;
  try {
    return await fetchServerState();
  } catch {
    return null;
  }
};

let offlineInit = false;
export const startOfflineSync = (onSynced: (state: ServerState) => void): void => {
  if (offlineInit) return;
  offlineInit = true;
  initOfflineSync(async () => {
    const state = await syncOfflineQueue();
    if (state) onSynced(state);
  });
  // Pendências de uma sessão anterior: tenta enviar já na abertura.
  void syncOfflineQueue().then((state) => { if (state) onSynced(state); });
};

export const saveVehiclesToServer = async (vehicles: Vehicle[]): Promise<void> => {
  await saveCollection('vehicles', vehicles);
};

export const saveCrewToServer = async (crew: CrewMember[]): Promise<void> => {
  await saveCollection('crew', crew);
};

export const saveMissionsToServer = async (missions: MissionStop[]): Promise<void> => {
  await saveCollection('missions', missions);
};

export const saveDepotToServer = async (depot: DepotLocation): Promise<void> => {
  await saveCollection('depot', depot);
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
