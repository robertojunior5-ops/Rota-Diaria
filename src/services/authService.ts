import { UserAccount, UserRole } from '../types/auth';
import { ApiError, apiRequest, getApiToken, setApiToken } from './apiClient';
import { cacheUser, readCachedUser, clearCachedUser } from './offlineService';

/**
 * Autenticação contra o servidor (PostgreSQL). Não há mais contas nem
 * senhas no navegador: o cadastro público é fechado, o primeiro acesso
 * (zero contas) cria o administrador e os demais usuários são criados
 * pelo administrador em Gerenciar Usuários.
 */

export interface AuthResult {
  success: boolean;
  user?: UserAccount;
  error?: string;
  code?: string;
}

function toErrorResult(err: unknown, fallback: string): AuthResult {
  if (err instanceof ApiError) {
    return { success: false, error: err.message, code: err.code };
  }
  return { success: false, error: fallback };
}

/** Cadastro inicial aberto somente enquanto não existe nenhuma conta. */
export const getBootstrapStatus = async (): Promise<{
  registrationOpen: boolean;
  error?: string;
  code?: string;
}> => {
  try {
    const data = await apiRequest<{ registrationOpen: boolean }>('/api/auth/bootstrap-status');
    return { registrationOpen: Boolean(data.registrationOpen) };
  } catch (err) {
    const result = toErrorResult(err, 'Erro ao verificar o cadastro inicial.');
    return { registrationOpen: false, error: result.error, code: result.code };
  }
};

/** Primeiro acesso: cria a conta do administrador (sem senha padrão). */
export const bootstrapAdmin = async (input: {
  name: string;
  username: string;
  email?: string;
  password: string;
}): Promise<AuthResult> => {
  try {
    const data = await apiRequest<{ token: string; user: UserAccount }>('/api/auth/bootstrap', {
      method: 'POST',
      body: input,
    });
    setApiToken(data.token);
    cacheUser(data.user);
    return { success: true, user: data.user };
  } catch (err) {
    return toErrorResult(err, 'Erro ao criar a conta do administrador.');
  }
};

export const authenticateUser = async (
  usernameInput: string,
  passwordInput: string
): Promise<AuthResult> => {
  const username = usernameInput.trim().toLowerCase();
  if (!username || !passwordInput) {
    return { success: false, error: 'Informe usuário e senha para acessar o sistema.' };
  }
  try {
    const data = await apiRequest<{ token: string; user: UserAccount }>('/api/auth/login', {
      method: 'POST',
      body: { username, password: passwordInput },
    });
    setApiToken(data.token);
    cacheUser(data.user);
    return { success: true, user: data.user };
  } catch (err) {
    return toErrorResult(err, 'Erro ao autenticar.');
  }
};

/** Valida o token guardado no servidor; devolve o usuário atual ou null. */
export const fetchCurrentUser = async (): Promise<UserAccount | null> => {
  if (!getApiToken()) return null;
  try {
    const data = await apiRequest<{ user: UserAccount }>('/api/auth/me');
    cacheUser(data.user);
    return data.user;
  } catch (err) {
    // Sem conexão, quem já entrou continua dentro (token segue exigido
    // e é revalidado no servidor assim que a conexão voltar).
    if (err instanceof ApiError && err.status === 0) {
      return readCachedUser<UserAccount>();
    }
    clearCachedUser();
    return null;
  }
};

export const logoutUser = (): void => {
  setApiToken(null);
  clearCachedUser();
};

// ---------------------------------------------------------------------------
// Gestão de usuários (administrador)
// ---------------------------------------------------------------------------

export const listUsers = async (): Promise<{ users: UserAccount[]; error?: string }> => {
  try {
    const data = await apiRequest<{ users: UserAccount[] }>('/api/users');
    return { users: data.users };
  } catch (err) {
    const result = toErrorResult(err, 'Erro ao listar usuários.');
    return { users: [], error: result.error };
  }
};

export const registerNewUser = async (userData: {
  name: string;
  username: string;
  email?: string;
  password: string;
  role: UserRole;
  active?: boolean;
}): Promise<AuthResult> => {
  try {
    const data = await apiRequest<{ user: UserAccount }>('/api/users', {
      method: 'POST',
      body: userData,
    });
    return { success: true, user: data.user };
  } catch (err) {
    return toErrorResult(err, 'Erro ao cadastrar usuário.');
  }
};

export const updateUser = async (
  userId: string,
  changes: {
    name?: string;
    username?: string;
    email?: string;
    role?: UserRole;
    active?: boolean;
    password?: string;
  }
): Promise<AuthResult> => {
  try {
    const data = await apiRequest<{ user: UserAccount }>(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: changes,
    });
    return { success: true, user: data.user };
  } catch (err) {
    return toErrorResult(err, 'Erro ao atualizar usuário.');
  }
};

export const deleteUser = async (userId: string): Promise<AuthResult> => {
  try {
    await apiRequest<{ ok: boolean }>(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
    return { success: true };
  } catch (err) {
    return toErrorResult(err, 'Erro ao excluir usuário.');
  }
};
