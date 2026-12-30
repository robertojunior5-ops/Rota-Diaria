/**
 * Modo offline com sincronização.
 * Cache do estado + fila de mutações em localStorage. Ao reconectar,
 * a fila é enviada em ordem (última sincronização vence; o servidor
 * registra em auditoria). Nada é descartado silenciosamente: itens só
 * saem da fila após confirmação do servidor.
 */
export type Collection = 'vehicles' | 'crew' | 'missions' | 'depot';

export interface QueuedMutation {
  id: string;
  collection: Collection;
  payload: unknown;
  queuedAt: string;
}

export interface OfflineStatus {
  online: boolean;
  pending: number;
  syncing: boolean;
  lastSyncedAt: string | null;
}

const CACHE_KEY = 'rotadodia_offline_state_v1';
const QUEUE_KEY = 'rotadodia_offline_queue_v1';
const USER_KEY = 'rotadodia_offline_user_v1';
const SYNCED_KEY = 'rotadodia_offline_synced_v1';
export const OFFLINE_EVENT = 'rotadodia-offline-status';

const read = <T,>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown): void => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota: cache é best-effort, fila tenta de novo no próximo save */
  }
};

let syncing = false;

export const isOnline = (): boolean =>
  typeof navigator === 'undefined' ? true : navigator.onLine;

export const getQueue = (): QueuedMutation[] => read<QueuedMutation[]>(QUEUE_KEY) ?? [];

export const getOfflineStatus = (): OfflineStatus => ({
  online: isOnline(),
  pending: getQueue().length,
  syncing,
  lastSyncedAt: read<string>(SYNCED_KEY),
});

const emit = (): void => {
  try {
    window.dispatchEvent(new CustomEvent(OFFLINE_EVENT, { detail: getOfflineStatus() }));
  } catch {
    /* ignore */
  }
};

export const cacheState = (state: unknown): void => write(CACHE_KEY, state);
export const readCachedState = <T,>(): T | null => read<T>(CACHE_KEY);

export const cacheUser = (user: unknown): void => write(USER_KEY, user);
export const readCachedUser = <T,>(): T | null => read<T>(USER_KEY);
export const clearCachedUser = (): void => write(USER_KEY, null);

/** Enfileira (substituindo pendência anterior da mesma coleção: vale a mais nova). */
export const enqueueMutation = (collection: Collection, payload: unknown): void => {
  const queue = getQueue().filter((item) => item.collection !== collection);
  queue.push({
    id: `${collection}-${Date.now()}`,
    collection,
    payload,
    queuedAt: new Date().toISOString(),
  });
  write(QUEUE_KEY, queue);
  emit();
};

const PATHS: Record<Collection, string> = {
  vehicles: '/api/vehicles',
  crew: '/api/crew',
  missions: '/api/missions',
  depot: '/api/depot',
};

/**
 * Envia a fila em ordem. Para no primeiro erro de rede (mantém o resto).
 * Erro de validação/autorização também mantém o item e interrompe, para
 * nunca perder alteração sem o usuário saber.
 */
export const flushQueue = async (
  send: (path: string, body: unknown) => Promise<unknown>
): Promise<{ sent: number; remaining: number }> => {
  if (syncing || !isOnline()) return { sent: 0, remaining: getQueue().length };
  syncing = true;
  emit();
  let sent = 0;
  try {
    let queue = getQueue();
    while (queue.length > 0) {
      const item = queue[0];
      await send(PATHS[item.collection], { [item.collection]: item.payload });
      queue = getQueue().filter((q) => q.id !== item.id);
      write(QUEUE_KEY, queue);
      sent += 1;
      emit();
    }
    if (sent > 0) write(SYNCED_KEY, new Date().toISOString());
  } catch {
    /* mantém fila; próxima reconexão tenta de novo */
  } finally {
    syncing = false;
    emit();
  }
  return { sent, remaining: getQueue().length };
};

export const markSynced = (): void => {
  write(SYNCED_KEY, new Date().toISOString());
  emit();
};

/** Liga listeners de conexão; chama onReconnect para flush + recarga. */
export const initOfflineSync = (onReconnect: () => void): (() => void) => {
  const handleOnline = () => {
    emit();
    onReconnect();
  };
  const handleOffline = () => emit();
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  emit();
  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
  };
};
