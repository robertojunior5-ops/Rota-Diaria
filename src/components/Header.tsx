import React, { useEffect, useState } from 'react';
import {
  Calendar,
  RefreshCw,
  Car,
  Zap,
  Sun,
  Moon,
  Save,
  LogOut,
  Users,
} from 'lucide-react';
import { ThemeMode } from '../services/storageService';
import { UserAccount } from '../types/auth';
import { getTodayDateString, formatDateBR } from '../data/initialData';
import { getOfflineStatus, OFFLINE_EVENT, OfflineStatus } from '../services/offlineService';

const OfflineBadge: React.FC = () => {
  const [status, setStatus] = useState<OfflineStatus>(() => getOfflineStatus());
  useEffect(() => {
    const update = () => setStatus(getOfflineStatus());
    window.addEventListener(OFFLINE_EVENT, update);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener(OFFLINE_EVENT, update);
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const label = !status.online
    ? `Offline${status.pending ? ` · ${status.pending} pendente(s)` : ''}`
    : status.syncing
      ? 'Sincronizando…'
      : status.pending
        ? `${status.pending} pendente(s)`
        : 'Sincronizado';
  const tone = !status.online
    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
    : status.pending || status.syncing
      ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200'
      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200';
  return (
    <span className={`text-xs font-medium px-2 py-1 rounded-full whitespace-nowrap ${tone}`} title="Estado da conexão e da sincronização">
      {label}
    </span>
  );
};

interface HeaderProps {
  currentDate: string;
  onDateChange: (date: string) => void;
  onOpenNewMission: (preset?: string) => void;
  onOpenNewDayRouteModal: () => void;
  onOpenFleetModal: () => void;
  onOpenOptimizerModal: () => void;
  onResetData: () => void;
  activeView: 'split' | 'table' | 'map';
  setActiveView: (view: 'split' | 'table' | 'map') => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  hasUnsavedChanges?: boolean;
  onSaveRoute?: () => void;
  currentUser: UserAccount;
  onLogout: () => void;
  onOpenUserManagement: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentDate,
  onDateChange,
  onOpenNewMission,
  onOpenNewDayRouteModal,
  onOpenFleetModal,
  onOpenOptimizerModal,
  onResetData,
  activeView,
  setActiveView,
  theme,
  onToggleTheme,
  hasUnsavedChanges = false,
  onSaveRoute,
  currentUser,
  onLogout,
  onOpenUserManagement,
}) => {
  const todayDate = getTodayDateString();

  return (
    <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white sticky top-0 z-40 select-none transition-colors duration-200">
      {/* Top Bar 3-Zone Contract */}
      <div className="max-w-[1720px] mx-auto px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 rounded bg-blue-600 flex items-center justify-center text-white font-bold text-sm tracking-wider shadow-xs">
            RD
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            ROTA DO DIA
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 hidden xl:inline whitespace-nowrap">
            · Despacho de Frotas
          </span>
        </div>

        {/* Zone 2: Navigation Links */}
        <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-600 dark:text-slate-300">
          <button
            onClick={() => setActiveView('split')}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 dark:hover:text-white cursor-pointer ${
              activeView === 'split' ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''
            }`}
          >
            Visão Integrada
          </button>
          <button
            onClick={() => setActiveView('table')}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 dark:hover:text-white cursor-pointer ${
              activeView === 'table' ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''
            }`}
          >
            Grade Diária
          </button>
          <button
            onClick={() => setActiveView('map')}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 dark:hover:text-white cursor-pointer ${
              activeView === 'map' ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''
            }`}
          >
            Mapa de Rota
          </button>
          <button
            onClick={onOpenFleetModal}
            className="transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Car className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>Equipes & Frotas</span>
          </button>
          {currentUser.role === 'admin' && (
            <button
              onClick={onOpenUserManagement}
              className="transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 text-blue-700 dark:text-blue-300 hover:text-blue-800 dark:hover:text-blue-200 cursor-pointer"
              title="Gerenciar e cadastrar novos usuários do sistema"
            >
              <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Usuários</span>
            </button>
          )}
        </nav>

        {/* Zone 3: Primary Action & Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <OfflineBadge />
          {/* Date Selector */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200 transition-colors gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <input
              type="date"
              value={currentDate}
              onChange={(e) => onDateChange(e.target.value)}
              className="bg-transparent border-0 text-slate-900 dark:text-white text-xs focus:outline-none cursor-pointer font-mono-numbers"
            />
            {currentDate !== todayDate && (
              <button
                type="button"
                onClick={() => onDateChange(todayDate)}
                className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-blue-600 hover:bg-blue-500 text-white rounded transition-colors cursor-pointer shrink-0"
                title={`Voltar para a data de hoje (${formatDateBR(todayDate)})`}
              >
                Hoje
              </button>
            )}
          </div>

          {/* Save Route Changes Button (Appears when Rota do Dia is altered or a new route is added) */}
          {hasUnsavedChanges && onSaveRoute && (
            <button
              type="button"
              onClick={onSaveRoute}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 border border-emerald-500 rounded-md shadow-sm transition-all whitespace-nowrap cursor-pointer"
              title="Salvar alterações realizadas na rota do dia (Ctrl+S)"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Salvar</span>
            </button>
          )}

          {/* Quick Optimizer Action */}
          <button
            onClick={onOpenOptimizerModal}
            className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-700/60 rounded-md hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors whitespace-nowrap cursor-pointer"
            title="Otimizar ordens de atendimento em tempo real"
          >
            <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Otimizar</span>
          </button>

          {/* Theme Switch (Claro / Escuro) */}
          <button
            type="button"
            role="switch"
            aria-checked={theme === 'dark'}
            aria-label={theme === 'dark' ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
            title={
              theme === 'dark'
                ? 'Tema Escuro ativo — clique para alternar para Tema Claro'
                : 'Tema Claro ativo — clique para alternar para Tema Escuro'
            }
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 transition-colors cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Sun
              className={`w-3.5 h-3.5 transition-colors ${
                theme === 'light' ? 'text-amber-500' : 'text-slate-400'
              }`}
            />
            <span
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-200 ${
                theme === 'dark' ? 'bg-blue-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                  theme === 'dark' ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
            <Moon
              className={`w-3.5 h-3.5 transition-colors ${
                theme === 'dark' ? 'text-blue-400' : 'text-slate-400'
              }`}
            />
          </button>

          {/* Reset to Clean State */}
          <button
            onClick={onResetData}
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors cursor-pointer"
            title={`Recarregar dados do banco (${formatDateBR(todayDate)})`}
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {/* User Profile & Logout */}
          <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800 shrink-0">
            <div
              className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-xs border border-slate-200 dark:border-slate-700/80"
              title={`Conectado como ${currentUser.name} (@${currentUser.username})`}
            >
              <div className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[10px] flex items-center justify-center uppercase shrink-0">
                {currentUser.name.substring(0, 2)}
              </div>
              <div className="hidden xl:flex flex-col text-left">
                <span className="font-semibold text-slate-800 dark:text-slate-200 leading-tight truncate max-w-[90px]">
                  {currentUser.name}
                </span>
                <span className="text-[9px] text-slate-500 dark:text-slate-400 leading-tight uppercase font-bold">
                  {currentUser.role === 'admin' ? 'Administrador' : 'Operador'}
                </span>
              </div>
              {currentUser.role === 'admin' ? (
                <span className="xl:hidden px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                  Admin
                </span>
              ) : (
                <span className="xl:hidden px-1.5 py-0.2 rounded text-[9px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300">
                  Op
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-md transition-colors cursor-pointer"
              title="Sair do sistema"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Subheader / Operational status bar */}
      <div className="bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800/80 px-4 lg:px-6 py-1.5 text-xs text-slate-600 dark:text-slate-400 flex items-center justify-between transition-colors duration-200">
        <div className="flex items-center gap-3">
          <span className="text-slate-600 dark:text-slate-400">
            Trânsito em tempo real ativo via Google Maps
          </span>
        </div>

        {/* Mobile View Toggle and Quick Admin link */}
        <div className="flex items-center gap-2">
          {currentUser.role === 'admin' && (
            <button
              onClick={onOpenUserManagement}
              className="md:hidden flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-900 cursor-pointer"
            >
              <Users className="w-3 h-3" />
              <span>Usuários</span>
            </button>
          )}

          <div className="flex md:hidden items-center gap-1 bg-slate-200/80 dark:bg-slate-900 p-0.5 rounded border border-slate-300 dark:border-slate-800">
            <button
              onClick={() => setActiveView('split')}
              className={`px-2 py-0.5 text-[11px] rounded ${
                activeView === 'split'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Dividido
            </button>
            <button
              onClick={() => setActiveView('table')}
              className={`px-2 py-0.5 text-[11px] rounded ${
                activeView === 'table'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Tabela
            </button>
            <button
              onClick={() => setActiveView('map')}
              className={`px-2 py-0.5 text-[11px] rounded ${
                activeView === 'map'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Mapa
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
