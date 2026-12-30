export type UserRole = 'admin' | 'operador';

export interface UserAccount {
  id: string;
  name: string;
  username: string;
  email?: string;
  password: string;
  role: UserRole;
  createdAt: string;
  active: boolean;
}

export type SafeUserAccount = Omit<UserAccount, 'password'>;

export interface AuthSession {
  user: SafeUserAccount;
  loggedInAt: string;
}
