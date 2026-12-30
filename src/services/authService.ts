import { UserAccount, SafeUserAccount, AuthSession, UserRole } from '../types/auth';

const STORAGE_KEYS = {
  USERS: 'rotadodia_users_v1',
  SESSION: 'rotadodia_auth_session_v1',
};

export const toSafeUser = (user: UserAccount): SafeUserAccount => {
  const { password: _password, ...safeUser } = user;
  return safeUser;
};

// Default seed accounts with corporate emails
export const DEFAULT_USERS: UserAccount[] = [
  {
    id: 'usr-admin-1',
    name: 'Administrador do Sistema',
    username: 'admin',
    email: 'admin@rotadodia.com.br',
    password: 'admin123',
    role: 'admin',
    createdAt: new Date().toISOString(),
    active: true,
  },
  {
    id: 'usr-operador-1',
    name: 'Operador de Despacho',
    username: 'operador',
    email: 'operador@rotadodia.com.br',
    password: 'operador123',
    role: 'operador',
    createdAt: new Date().toISOString(),
    active: true,
  },
];

/**
 * Retrieves the stored users list from localStorage, seeding default users if not found.
 * Also migrates legacy user records without email.
 */
export const getStoredUsers = (): UserAccount[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USERS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(DEFAULT_USERS));
      return DEFAULT_USERS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(DEFAULT_USERS));
      return DEFAULT_USERS;
    }

    // Ensure all stored users have an email (migration for existing data)
    let needsSave = false;
    const migrated: UserAccount[] = parsed.map((u) => {
      if (!u.email) {
        needsSave = true;
        return {
          ...u,
          email: `${u.username || 'usuario'}@rotadodia.com.br`,
        };
      }
      return u;
    });

    // Ensure at least one admin exists
    const hasAdmin = migrated.some((u) => u.role === 'admin' && u.active);
    if (!hasAdmin) {
      const merged = [DEFAULT_USERS[0], ...migrated];
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(merged));
      return merged;
    }

    if (needsSave) {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(migrated));
    }

    return migrated;
  } catch {
    return DEFAULT_USERS;
  }
};

/**
 * Retrieves stored user accounts without exposing plaintext passwords to UI state.
 */
export const getPublicUsers = (): SafeUserAccount[] => {
  return getStoredUsers().map(toSafeUser);
};

/**
 * Persists the user accounts list.
 */
export const saveStoredUsers = (users: UserAccount[]): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  } catch {
    // ignore storage quota errors
  }
};

/**
 * Retrieves the currently authenticated session (without password) or null.
 */
export const getCurrentSession = (): AuthSession | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
    if (!raw) return null;
    const session: Partial<AuthSession> = JSON.parse(raw);
    if (!session?.user?.id) {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      return null;
    }
    // Verify user still exists and is active in users list
    const users = getStoredUsers();
    const liveUser = users.find((u) => u.id === session.user!.id && u.active);
    if (!liveUser) {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      return null;
    }
    const safeUser = toSafeUser(liveUser);
    // Migrate legacy stored session that may still contain a password field
    if ('password' in (session.user as Record<string, unknown>)) {
      localStorage.setItem(
        STORAGE_KEYS.SESSION,
        JSON.stringify({ user: safeUser, loggedInAt: session.loggedInAt || new Date().toISOString() })
      );
    }
    return {
      user: safeUser,
      loggedInAt: session.loggedInAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
};

/**
 * Authenticates user credentials.
 */
export const authenticateUser = (
  usernameInput: string,
  passwordInput: string
): { success: boolean; user?: SafeUserAccount; error?: string } => {
  const cleanUsername = usernameInput.trim().toLowerCase();
  const cleanPassword = passwordInput.trim();

  if (!cleanUsername || !cleanPassword) {
    return { success: false, error: 'Informe usuário e senha para acessar o sistema.' };
  }

  const users = getStoredUsers();
  const foundUser = users.find(
    (u) =>
      (u.username.toLowerCase() === cleanUsername || (u.email && u.email.toLowerCase() === cleanUsername)) &&
      u.password === cleanPassword
  );

  if (!foundUser) {
    return { success: false, error: 'Usuário ou senha incorretos. Verifique suas credenciais.' };
  }

  if (!foundUser.active) {
    return { success: false, error: 'Esta conta de usuário está desativada. Contate o administrador.' };
  }

  const safeUser = toSafeUser(foundUser);
  const session: AuthSession = {
    user: safeUser,
    loggedInAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
  } catch {
    // ignore
  }

  return { success: true, user: safeUser };
};

/**
 * Terminates the active session.
 */
export const logoutUser = (): void => {
  try {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
  } catch {
    // ignore
  }
};

/**
 * Initiates password recovery by locating the account and returning masked contact info.
 * Never returns plaintext passwords.
 */
export const recoverPassword = (
  identifier: string
): {
  success: boolean;
  email?: string;
  maskedEmail?: string;
  username?: string;
  name?: string;
  error?: string;
} => {
  const clean = identifier.trim().toLowerCase();
  if (!clean) {
    return {
      success: false,
      error: 'Informe seu usuário ou e-mail corporativo cadastrado.',
    };
  }

  const users = getStoredUsers();
  const foundUser = users.find(
    (u) => u.username.toLowerCase() === clean || (u.email && u.email.toLowerCase() === clean)
  );

  if (!foundUser) {
    return {
      success: false,
      error: 'Nenhuma conta encontrada com o usuário ou e-mail corporativo informado.',
    };
  }

  if (!foundUser.email || !foundUser.email.includes('@')) {
    return {
      success: false,
      error: 'Esta conta não possui um e-mail corporativo válido cadastrado para recuperação. Contate o Administrador.',
    };
  }

  // Create masked email for privacy (e.g., ad***@rotadodia.com.br)
  const [localPart, domain] = foundUser.email.split('@');
  const visibleChars = Math.min(2, localPart.length);
  const maskedLocal =
    localPart.substring(0, visibleChars) + '***' + (localPart.length > 3 ? localPart.slice(-1) : '');
  const maskedEmail = `${maskedLocal}@${domain}`;

  return {
    success: true,
    email: foundUser.email,
    maskedEmail,
    username: foundUser.username,
    name: foundUser.name,
  };
};

/**
 * Registers a new user account (Only allowed when initiated by an admin).
 */
export const registerNewUser = (
  userData: {
    name: string;
    username: string;
    email?: string;
    password: string;
    role: UserRole;
    active?: boolean;
  }
): { success: boolean; user?: SafeUserAccount; error?: string } => {
  const name = userData.name.trim();
  const username = userData.username.trim().toLowerCase();
  const email = userData.email?.trim().toLowerCase();
  const password = userData.password.trim();
  const role = userData.role;
  const active = userData.active ?? true;

  if (!name || name.length < 3) {
    return { success: false, error: 'O nome completo deve ter pelo menos 3 caracteres.' };
  }

  if (!username || username.length < 3) {
    return { success: false, error: 'O login de usuário deve ter pelo menos 3 caracteres.' };
  }

  if (!password || password.length < 4) {
    return { success: false, error: 'A senha provisória deve ter pelo menos 4 caracteres.' };
  }

  const users = getStoredUsers();
  const existsUsername = users.some((u) => u.username.toLowerCase() === username);
  if (existsUsername) {
    return { success: false, error: `O login "${username}" já está cadastrado. Escolha outro.` };
  }

  if (email) {
    const existsEmail = users.some((u) => u.email && u.email.toLowerCase() === email);
    if (existsEmail) {
      return { success: false, error: `O e-mail "${email}" já está cadastrado para outro usuário.` };
    }
  }

  const newUser: UserAccount = {
    id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    name,
    username,
    email: email || undefined,
    password,
    role,
    createdAt: new Date().toISOString(),
    active,
  };

  const updatedUsers = [...users, newUser];
  saveStoredUsers(updatedUsers);

  return { success: true, user: toSafeUser(newUser) };
};

/**
 * Updates an existing user account. Preserves the existing password if password is omitted.
 */
export const updateStoredUser = (
  updatedUser: Omit<UserAccount, 'password'> & { password?: string }
): { success: boolean; error?: string } => {
  const users = getStoredUsers();
  const index = users.findIndex((u) => u.id === updatedUser.id);
  if (index === -1) {
    return { success: false, error: 'Usuário não encontrado.' };
  }

  // Check username uniqueness if changed
  const usernameConflict = users.some(
    (u) => u.id !== updatedUser.id && u.username.toLowerCase() === updatedUser.username.toLowerCase()
  );
  if (usernameConflict) {
    return { success: false, error: `O login "${updatedUser.username}" já está em uso por outro usuário.` };
  }

  // Check email uniqueness if email is provided
  if (updatedUser.email) {
    const targetEmail = updatedUser.email.toLowerCase();
    const emailConflict = users.some(
      (u) => u.id !== updatedUser.id && u.email && u.email.toLowerCase() === targetEmail
    );
    if (emailConflict) {
      return { success: false, error: `O e-mail "${updatedUser.email}" já está em uso por outro usuário.` };
    }
  }

  // Ensure there is always at least one active admin
  if (users[index].role === 'admin' && (updatedUser.role !== 'admin' || !updatedUser.active)) {
    const activeAdminCount = users.filter((u) => u.role === 'admin' && u.active && u.id !== updatedUser.id).length;
    if (activeAdminCount === 0) {
      return { success: false, error: 'O sistema deve manter pelo menos um administrador ativo.' };
    }
  }

  const mergedUser: UserAccount = {
    ...users[index],
    ...updatedUser,
    password: updatedUser.password !== undefined ? updatedUser.password : users[index].password,
  };

  const updatedList = [...users];
  updatedList[index] = mergedUser;
  saveStoredUsers(updatedList);

  // If current session is this user, update session (without password)
  const session = getCurrentSession();
  if (session && session.user.id === mergedUser.id) {
    try {
      localStorage.setItem(
        STORAGE_KEYS.SESSION,
        JSON.stringify({ ...session, user: toSafeUser(mergedUser) })
      );
    } catch {
      // ignore
    }
  }

  return { success: true };
};

/**
 * Deletes a user account.
 */
export const deleteStoredUser = (
  userId: string,
  currentUserId?: string
): { success: boolean; error?: string } => {
  if (userId === currentUserId) {
    return { success: false, error: 'Você não pode excluir sua própria conta conectada.' };
  }

  const users = getStoredUsers();
  const target = users.find((u) => u.id === userId);
  if (!target) {
    return { success: false, error: 'Usuário não encontrado.' };
  }

  if (target.role === 'admin') {
    const activeAdmins = users.filter((u) => u.role === 'admin' && u.active && u.id !== userId);
    if (activeAdmins.length === 0) {
      return { success: false, error: 'Não é possível excluir o único administrador ativo do sistema.' };
    }
  }

  const remaining = users.filter((u) => u.id !== userId);
  saveStoredUsers(remaining);
  return { success: true };
};
