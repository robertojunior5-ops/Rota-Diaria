import React, { useState, useMemo } from 'react';
import { X, Plus, Trash2, Edit2, Car, Users } from 'lucide-react';
import { Vehicle, CrewMember, MissionStop } from '../types/route';
import { getActiveCrewAssignments } from '../services/crewSync';
import { formatDateBR } from '../data/initialData';

interface FleetModalProps {
  isOpen: boolean;
  onClose: () => void;
  vehicles: Vehicle[];
  crew: CrewMember[];
  missions?: MissionStop[];
  currentDate?: string;
  onSaveVehicles: (vehicles: Vehicle[]) => void;
  onSaveCrew: (crew: CrewMember[]) => void;
}

const VEHICLE_COLORS = [
  '#2563EB', // 1. Azul Real
  '#059669', // 2. Esmeralda
  '#D97706', // 3. Âmbar
  '#7C3AED', // 4. Violeta
  '#DC2626', // 5. Vermelho
  '#0891B2', // 6. Ciano
  '#4F46E5', // 7. Índigo
  '#EA580C', // 8. Laranja
  '#16A34A', // 9. Verde
  '#9333EA', // 10. Roxo
  '#E11D48', // 11. Carmim
  '#0D9488', // 12. Teal
  '#475569', // 13. Grafite
  '#CA8A04', // 14. Ouro
  '#65A30D', // 15. Lima
  '#0284C7', // 16. Azul Céu
  '#C026D3', // 17. Fúcsia
  '#B45309', // 18. Ocre
  '#334155', // 19. Marinho
  '#BE185D', // 20. Magenta
];

export const FleetModal: React.FC<FleetModalProps> = ({
  isOpen,
  onClose,
  vehicles,
  crew,
  missions = [],
  currentDate = '',
  onSaveVehicles,
  onSaveCrew,
}) => {
  const [activeTab, setActiveTab] = useState<'vehicles' | 'crew'>('vehicles');

  // Vehicle form state & edit mode
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [newModel, setNewModel] = useState('');
  const [newPlate, setNewPlate] = useState('');
  const [newDriverId, setNewDriverId] = useState('');
  const [newStatus, setNewStatus] = useState<'ativo' | 'reserva' | 'manutencao'>('ativo');
  const [newColor, setNewColor] = useState('#2563EB');

  // Crew form state & edit mode
  const [editingCrewId, setEditingCrewId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<'motorista' | 'mecanico' | 'ajudante' | 'eletricista'>('mecanico');
  const [newPhone, setNewPhone] = useState('');
  const [newCrewStatus, setNewCrewStatus] = useState<'disponivel' | 'em_rota' | 'folga'>('disponivel');

  const activeAssignments = useMemo(() => {
    if (!currentDate || missions.length === 0) {
      return new Map<string, MissionStop[]>();
    }
    return getActiveCrewAssignments(crew, missions, vehicles, currentDate);
  }, [crew, missions, vehicles, currentDate]);

  if (!isOpen) return null;

  // VEHICLE: Start editing existing vehicle
  const handleStartEditVehicle = (vehicle: Vehicle) => {
    setEditingVehicleId(vehicle.id);
    setNewModel(vehicle.model);
    setNewPlate(vehicle.plate);
    setNewDriverId(vehicle.defaultDriverId || '');
    setNewStatus(vehicle.status);
    setNewColor(vehicle.color || '#2563EB');
  };

  const handleCancelEditVehicle = () => {
    setEditingVehicleId(null);
    setNewModel('');
    setNewPlate('');
    setNewDriverId('');
    setNewStatus('ativo');
    setNewColor('#2563EB');
  };

  // VEHICLE: Submit add or update
  const handleSaveVehicleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModel.trim() || !newPlate.trim()) return;

    const assignedDriver = crew.find((c) => c.id === newDriverId);

    if (editingVehicleId) {
      // Update existing
      const updated = vehicles.map((v) => {
        if (v.id === editingVehicleId) {
          return {
            ...v,
            model: newModel.toUpperCase().trim(),
            plate: newPlate.toUpperCase().trim(),
            defaultDriverId: assignedDriver?.id,
            defaultDriverName: assignedDriver?.name,
            status: newStatus,
            color: newColor,
          };
        }
        return v;
      });
      onSaveVehicles(updated);
      handleCancelEditVehicle();
    } else {
      // Add new
      const vehicle: Vehicle = {
        id: `veh-${Date.now()}`,
        model: newModel.toUpperCase().trim(),
        plate: newPlate.toUpperCase().trim(),
        defaultDriverId: assignedDriver?.id,
        defaultDriverName: assignedDriver?.name,
        status: newStatus,
        color: newColor,
      };
      onSaveVehicles([...vehicles, vehicle]);
      handleCancelEditVehicle();
    }
  };

  const handleDeleteVehicle = (id: string) => {
    onSaveVehicles(vehicles.filter((v) => v.id !== id));
    if (editingVehicleId === id) {
      handleCancelEditVehicle();
    }
  };

  // CREW: Start editing existing crew member
  const handleStartEditCrew = (member: CrewMember) => {
    setEditingCrewId(member.id);
    setNewName(member.name);
    setNewRole(member.role);
    setNewPhone(member.phone || '');
    setNewCrewStatus(member.status);
  };

  const handleCancelEditCrew = () => {
    setEditingCrewId(null);
    setNewName('');
    setNewPhone('');
    setNewRole('mecanico');
    setNewCrewStatus('disponivel');
  };

  // CREW: Submit add or update
  const handleSaveCrewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    if (editingCrewId) {
      // Update existing
      const updatedCrew = crew.map((c) => {
        if (c.id === editingCrewId) {
          return {
            ...c,
            name: newName.toUpperCase().trim(),
            role: newRole,
            phone: newPhone.trim() || '(21) 99999-0000',
            status: newCrewStatus,
          };
        }
        return c;
      });
      onSaveCrew(updatedCrew);
      handleCancelEditCrew();
    } else {
      // Add new
      const member: CrewMember = {
        id: `crew-${Date.now()}`,
        name: newName.toUpperCase().trim(),
        role: newRole,
        phone: newPhone.trim() || '(21) 99999-0000',
        status: newCrewStatus,
      };
      onSaveCrew([...crew, member]);
      handleCancelEditCrew();
    }
  };

  // CREW: Direct inline availability update without entering edit mode
  const handleQuickCrewStatusChange = (
    memberId: string,
    status: 'disponivel' | 'em_rota' | 'folga'
  ) => {
    const updatedCrew = crew.map((c) => (c.id === memberId ? { ...c, status } : c));
    onSaveCrew(updatedCrew);
    if (editingCrewId === memberId) {
      setNewCrewStatus(status);
    }
  };

  const handleDeleteCrew = (id: string) => {
    onSaveCrew(crew.filter((c) => c.id !== id));
    if (editingCrewId === id) {
      handleCancelEditCrew();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-blue-600 flex items-center justify-center">
              <Car className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold">Gestão de Equipes & Frota</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cadastre e edite veículos, motoristas, mecânicos e ajudantes
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 px-6 flex items-center gap-4">
          <button
            onClick={() => setActiveTab('vehicles')}
            className={`py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'vehicles'
                ? 'border-blue-600 dark:border-blue-400 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Car className="w-4 h-4" />
            <span>Veículos da Frota ({vehicles.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('crew')}
            className={`py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'crew'
                ? 'border-blue-600 dark:border-blue-400 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Técnicos & Equipe ({crew.length})</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'vehicles' ? (
            <div>
              {/* Form to Add or Edit Vehicle */}
              <form
                onSubmit={handleSaveVehicleSubmit}
                className={`border rounded-lg p-4 mb-6 transition-all ${
                  editingVehicleId
                    ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700 ring-2 ring-amber-200 dark:ring-amber-800/60'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    {editingVehicleId ? (
                      <>
                        <Edit2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span className="text-amber-900 dark:text-amber-300 font-extrabold">
                          Editar Veículo Selecionado
                        </span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        <span>Adicionar Novo Veículo à Frota</span>
                      </>
                    )}
                  </div>
                  {editingVehicleId && (
                    <button
                      type="button"
                      onClick={handleCancelEditVehicle}
                      className="text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium underline cursor-pointer"
                    >
                      Cancelar Edição
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-end">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Modelo
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: MOBI, UNO"
                      value={newModel}
                      onChange={(e) => setNewModel(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:ring-1 focus:ring-blue-500 uppercase font-semibold text-slate-900 dark:text-slate-100"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Placa
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: TTD 5C02"
                      value={newPlate}
                      onChange={(e) => setNewPlate(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:ring-1 focus:ring-blue-500 uppercase font-mono-numbers font-bold text-slate-900 dark:text-slate-100"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Motorista Padrão
                    </label>
                    <select
                      value={newDriverId}
                      onChange={(e) => setNewDriverId(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:ring-1 focus:ring-blue-500 font-medium text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Nenhum (Reserva)</option>
                      {crew.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.role})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Hintbox / Cor no Mapa
                    </label>
                    <div className="flex items-center gap-2">
                      {/* Hintbox Preview */}
                      <div
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded border text-[10px] font-mono-numbers font-bold shadow-2xs whitespace-nowrap bg-white dark:bg-slate-900"
                        style={{
                          borderColor: newColor,
                          color: newColor,
                        }}
                        title="Pré-visualização do Hintbox de Placa no Mapa"
                      >
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: newColor }} />
                        <span>{newPlate.trim() || 'PLACA'}</span>
                      </div>

                      {/* Color buttons - 20 distinct options */}
                      <div
                        className="grid grid-rows-2 grid-flow-col gap-1 p-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md overflow-x-auto max-w-[210px]"
                        title="Selecione entre as 20 opções de cores disponíveis"
                      >
                        {VEHICLE_COLORS.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setNewColor(color)}
                            className={`w-4 h-4 rounded-full transition-transform shrink-0 cursor-pointer ${
                              newColor === color
                                ? 'scale-125 ring-2 ring-slate-900 dark:ring-white ring-offset-1 dark:ring-offset-slate-800 z-10'
                                : 'hover:scale-110 opacity-90 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: color }}
                            title={`Cor: ${color}`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className={`w-full px-3 py-1.5 text-xs font-bold text-white rounded transition-colors shadow-2xs cursor-pointer ${
                        editingVehicleId
                          ? 'bg-amber-600 hover:bg-amber-500'
                          : 'bg-blue-600 hover:bg-blue-500'
                      }`}
                    >
                      {editingVehicleId ? 'Salvar Edição' : 'Salvar Veículo'}
                    </button>
                  </div>
                </div>
              </form>

              {/* Vehicle List */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold uppercase text-[11px] border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="py-2.5 px-4">HINTBOX / PLACA</th>
                      <th className="py-2.5 px-4">Modelo</th>
                      <th className="py-2.5 px-4">Motorista Titular</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">AÇÕES</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {vehicles.map((v) => (
                      <tr
                        key={v.id}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${
                          editingVehicleId === v.id ? 'bg-amber-50/50 dark:bg-amber-950/30' : ''
                        }`}
                      >
                        {/* HINTBOX com Placa do Veículo e Cor */}
                        <td className="py-2.5 px-4">
                          <div
                            className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border font-mono-numbers text-xs font-extrabold shadow-2xs bg-white dark:bg-slate-950"
                            style={{
                              borderColor: v.color || '#3b82f6',
                              color: v.color || '#3b82f6',
                            }}
                            title={`Hintbox do Veículo ${v.plate} com traçado ativo no Google Maps`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 shadow-2xs"
                              style={{ backgroundColor: v.color || '#3b82f6' }}
                            />
                            <span>{v.plate}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-slate-100 uppercase">
                          {v.model}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">
                          {v.defaultDriverName || (
                            <span className="text-slate-400 dark:text-slate-500 italic">Sem motorista fixo</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              v.status === 'ativo'
                                ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/70'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {v.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* BOTAO EDITAR VEÍCULO */}
                            <button
                              type="button"
                              onClick={() => handleStartEditVehicle(v)}
                              className="p-1 text-slate-500 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/60 rounded transition-colors cursor-pointer"
                              title="Editar este veículo"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            {/* BOTAO EXCLUIR VEÍCULO */}
                            <button
                              type="button"
                              onClick={() => handleDeleteVehicle(v.id)}
                              className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 rounded transition-colors cursor-pointer"
                              title="Remover veículo"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div>
              {/* Form to Add or Edit Crew Member */}
              <form
                onSubmit={handleSaveCrewSubmit}
                className={`border rounded-lg p-4 mb-6 transition-all ${
                  editingCrewId
                    ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700 ring-2 ring-amber-200 dark:ring-amber-800/60'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    {editingCrewId ? (
                      <>
                        <Edit2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span className="text-amber-900 dark:text-amber-300 font-extrabold">
                          Editar Cadastro do Profissional
                        </span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        <span>Cadastrar Novo Profissional (Mecânico, Motorista ou Ajudante)</span>
                      </>
                    )}
                  </div>
                  {editingCrewId && (
                    <button
                      type="button"
                      onClick={handleCancelEditCrew}
                      className="text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium underline cursor-pointer"
                    >
                      Cancelar Edição
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-end">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Nome Completo
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: FELIPE, BRUNO"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:ring-1 focus:ring-blue-500 uppercase font-semibold text-slate-900 dark:text-slate-100"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Função
                    </label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as CrewMember['role'])}
                      className="w-full text-xs px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:ring-1 focus:ring-blue-500 font-medium text-slate-900 dark:text-slate-100"
                    >
                      <option value="motorista">Motorista</option>
                      <option value="mecanico">Mecânico</option>
                      <option value="ajudante">Ajudante</option>
                      <option value="eletricista">Eletricista</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Telefone / Rádio
                    </label>
                    <input
                      type="text"
                      placeholder="(21) 98765-4321"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:ring-1 focus:ring-blue-500 font-mono-numbers text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Disponibilidade
                    </label>
                    <select
                      value={newCrewStatus}
                      onChange={(e) => setNewCrewStatus(e.target.value as CrewMember['status'])}
                      className="w-full text-xs px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded focus:ring-1 focus:ring-blue-500 font-medium text-slate-900 dark:text-slate-100"
                    >
                      <option value="disponivel">Disponível</option>
                      <option value="em_rota">Em Rota</option>
                      <option value="folga">Folga / Ausente</option>
                    </select>
                  </div>
                  <div>
                    <button
                      type="submit"
                      className={`w-full px-3 py-1.5 text-xs font-bold text-white rounded transition-colors shadow-2xs cursor-pointer ${
                        editingCrewId
                          ? 'bg-amber-600 hover:bg-amber-500'
                          : 'bg-blue-600 hover:bg-blue-500'
                      }`}
                    >
                      {editingCrewId ? 'Salvar Edição' : 'Cadastrar Membro'}
                    </button>
                  </div>
                </div>
              </form>

              {/* Crew List */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold uppercase text-[11px] border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="py-2.5 px-4">Nome</th>
                      <th className="py-2.5 px-4">Função</th>
                      <th className="py-2.5 px-4">Telefone</th>
                      <th className="py-2.5 px-4">Disponibilidade</th>
                      <th className="py-2.5 px-4 text-right">AÇÕES</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {crew.map((member) => {
                      const memberMissions = activeAssignments.get(member.id) || [];
                      return (
                        <tr
                          key={member.id}
                          className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${
                            editingCrewId === member.id ? 'bg-amber-50/50 dark:bg-amber-950/30' : ''
                          }`}
                        >
                          <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-slate-100 uppercase">
                            <div>{member.name}</div>
                            {memberMissions.length > 0 && (
                              <div
                                className="mt-0.5 text-[10px] font-medium normal-case text-blue-600 dark:text-blue-400"
                                title={memberMissions.map((m) => m.client || 'Sem nome').join(', ')}
                              >
                                Em {memberMissions.length} atendimento{memberMissions.length > 1 ? 's' : ''}
                                {currentDate ? ` (${formatDateBR(currentDate)})` : ''}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-slate-700 dark:text-slate-300 uppercase text-[11px]">
                            {member.role}
                          </td>
                          <td className="py-2.5 px-4 font-mono-numbers text-slate-600 dark:text-slate-400">
                            {member.phone}
                          </td>
                          <td className="py-2.5 px-4">
                            <select
                              aria-label={`Disponibilidade de ${member.name}`}
                              value={member.status}
                              onChange={(e) =>
                                handleQuickCrewStatusChange(
                                  member.id,
                                  e.target.value as 'disponivel' | 'em_rota' | 'folga'
                                )
                              }
                              className={`px-2 py-1 rounded text-[11px] font-bold uppercase border cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
                                member.status === 'em_rota'
                                  ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700/70'
                                  : member.status === 'disponivel'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-700/70'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                              }`}
                              title="Altere a disponibilidade diretamente sem precisar editar o cadastro"
                            >
                              <option
                                value="disponivel"
                                className="bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300"
                              >
                                Disponível
                              </option>
                              <option
                                value="em_rota"
                                className="bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300"
                              >
                                Em Rota
                              </option>
                              <option
                                value="folga"
                                className="bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300"
                              >
                                Folga / Ausente
                              </option>
                            </select>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* BOTAO EDITAR TÉCNICO */}
                              <button
                                type="button"
                                onClick={() => handleStartEditCrew(member)}
                                className="p-1 text-slate-500 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/60 rounded transition-colors cursor-pointer"
                                title="Editar este profissional"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              {/* BOTAO EXCLUIR TÉCNICO */}
                              <button
                                type="button"
                                onClick={() => handleDeleteCrew(member.id)}
                                className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 rounded transition-colors cursor-pointer"
                                title="Remover membro"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200 dark:border-slate-800 px-6 py-3 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
