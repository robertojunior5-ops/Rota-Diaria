import React, { useState } from 'react';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  Sun,
  Moon,
  Users,
  Sparkles,
} from 'lucide-react';
import { authenticateUser } from '../services/authService';
import { SafeUserAccount } from '../types/auth';
import { ThemeMode } from '../services/storageService';

interface LoginScreenProps {
  onLoginSuccess: (user: SafeUserAccount) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginSuccess,
  theme,
  onToggleTheme,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Detect if the application is running in published / production mode
  const isPublished =
    import.meta.env.PROD ||
    (typeof window !== 'undefined' &&
      (window.location.hostname.includes('ais-pre') ||
        (!window.location.hostname.includes('localhost') &&
          !window.location.hostname.includes('127.0.0.1') &&
          !window.location.hostname.includes('ais-dev'))));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    setTimeout(() => {
      const result = authenticateUser(username, password);
      setIsLoading(false);

      if (result.success && result.user) {
        onLoginSuccess(result.user);
      } else {
        setErrorMessage(result.error || 'Credenciais inválidas.');
      }
    }, 250);
  };

  const handleQuickFill = (role: 'admin' | 'operador') => {
    if (role === 'admin') {
      setUsername('admin');
      setPassword('admin123');
    } else {
      setUsername('operador');
      setPassword('operador123');
    }
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between font-sans transition-colors duration-200">
      {/* Top Navbar */}
      <header className="px-6 py-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-sm tracking-wider shadow-sm">
            RD
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
              ROTA DO DIA
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Despacho de Frotas & Gestão de Rotas
            </p>
          </div>
        </div>

        {/* Theme Switch */}
        <button
          type="button"
          role="switch"
          aria-checked={theme === 'dark'}
          aria-label={theme === 'dark' ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
          title={theme === 'dark' ? 'Alternar para Tema Claro' : 'Alternar para Tema Escuro'}
          onClick={onToggleTheme}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 transition-colors cursor-pointer text-xs font-medium"
        >
          <Sun
            className={`w-3.5 h-3.5 transition-colors ${
              theme === 'light' ? 'text-amber-500' : 'text-slate-400'
            }`}
          />
          <span className="hidden sm:inline text-slate-700 dark:text-slate-300 text-xs">
            {theme === 'dark' ? 'Escuro' : 'Claro'}
          </span>
          <Moon
            className={`w-3.5 h-3.5 transition-colors ${
              theme === 'dark' ? 'text-blue-400' : 'text-slate-400'
            }`}
          />
        </button>
      </header>

      {/* Main Login Center Card */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-md space-y-6">
          {/* Card Container */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 sm:p-8 transition-colors">
            {/* Header info */}
            <div className="text-center mb-6">
              <div className="w-12 h-12 mx-auto rounded-xl bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800/60 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-3">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Acesso ao Sistema
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Entre com sua conta para gerenciar as rotas do dia
              </p>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="mb-5 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2.5 animate-in fade-in duration-150">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <span className="font-medium leading-relaxed">{errorMessage}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Usuário ou Login
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Ex: admin"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Senha
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Digite sua senha"
                    className="w-full pl-9 pr-10 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    title={showPassword ? 'Ocultar senha' : 'Exibir senha'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-semibold text-sm shadow-md shadow-blue-600/20 transition-all cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Entrar no Sistema</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Quick Access Helper Box: Only rendered in development / non-published environment */}
            {!isPublished && (
              <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 mb-2.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Credenciais Pré-configuradas (Ambiente de Desenvolvimento)</span>
                </div>

                <div className="space-y-2">
                  {/* Admin Row */}
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between text-xs">
                    <div>
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                        <span className="w-2 h-2 rounded-full bg-blue-600" />
                        <span>Administrador (Acesso Total)</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                        login: <strong className="text-slate-700 dark:text-slate-300">admin</strong> · senha:{' '}
                        <strong className="text-slate-700 dark:text-slate-300">admin123</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleQuickFill('admin')}
                      className="px-2 py-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/80 border border-blue-200 dark:border-blue-800 rounded transition-colors cursor-pointer"
                    >
                      Usar Admin
                    </button>
                  </div>

                  {/* Operator Row */}
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between text-xs">
                    <div>
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span>Operador de Despacho</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                        login: <strong className="text-slate-700 dark:text-slate-300">operador</strong> · senha:{' '}
                        <strong className="text-slate-700 dark:text-slate-300">operador123</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleQuickFill('operador')}
                      className="px-2 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800 rounded transition-colors cursor-pointer"
                    >
                      Usar Operador
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Registration Notice Box */}
          <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 rounded-xl p-4 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-3">
            <Users className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-blue-900 dark:text-blue-200 block font-semibold mb-0.5">
                Cadastro e Controle de Acessos
              </strong>
              <p className="leading-relaxed text-slate-600 dark:text-slate-400 text-[11.5px]">
                Com o login de <strong>Administrador</strong>, você pode acessar a aba{' '}
                <strong>Gerenciar Usuários</strong> no topo da tela para cadastrar novos usuários, definir níveis de permissão e gerenciar contas da equipe.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-4 text-center text-xs text-slate-500 dark:text-slate-500 border-t border-slate-200 dark:border-slate-800">
        Rota do Dia © {new Date().getFullYear()} · Sistema de Logística e Despacho de Rotas
      </footer>
    </div>
  );
};
