export type UserRole = 'admin' | 'operador';

/**
 * Conta como o servidor devolve: nunca inclui senha nem hash.
 * A senha só trafega no login/cadastro e fica com hash (scrypt) no banco.
 */
export interface UserAccount {
  id: string;
  name: string;
  username: string;
  email?: string;
  role: UserRole;
  createdAt: string;
  active: boolean;
}

export interface AuthSession {
  user: UserAccount;
  loggedInAt: string;
}
