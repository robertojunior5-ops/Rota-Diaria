import React, { useState, useEffect, useMemo } from 'react';
import { X, MapPin, Building, Sparkles, Zap, Shield, Anchor, Snowflake } from 'lucide-react';
import { MissionStop, Vehicle, CrewMember, MissionStatus, ServicePriority } from '../types/route';
import { calculateDistanceKm, estimateDurationMinutes, FLEET_DEPOT } from '../services/routeOptimizer';
import { isCrewNameInField, toggleCrewNameInField } from '../services/crewSync';

interface MissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (mission: MissionStop) => void;
  missionToEdit?: MissionStop | null;
  vehicles: Vehicle[];
  crew: CrewMember[];
  currentDate: string;
  initialPreset?: string;
}

// Known coordinates for common Rio de Janeiro and regional hubs
const KNOWN_LOCATIONS: Record<string, { lat: number; lng: number; defaultAddress: string }> = {
  CENTRO: { lat: -22.9068, lng: -43.1772, defaultAddress: 'Centro, Rio de Janeiro - RJ' },
  'RIO BRANCO': { lat: -22.9056, lng: -43.1772, defaultAddress: 'Av. Rio Branco, Centro, Rio de Janeiro - RJ' },
  ANGRA: { lat: -23.0067, lng: -44.3181, defaultAddress: 'Cais de Santa Luzia, Centro, Angra dos Reis - RJ' },
  TIJUCA: { lat: -22.9242, lng: -43.2325, defaultAddress: 'Tijuca, Rio de Janeiro - RJ' },
  'ZONA PORTUÁRIA': { lat: -22.8964, lng: -43.1873, defaultAddress: 'Saúde, Zona Portuária, Rio de Janeiro - RJ' },
  'BARRA DA TIJUCA': { lat: -23.0003, lng: -43.3659, defaultAddress: 'Av. das Américas, Barra da Tijuca, Rio de Janeiro - RJ' },
  COPACABANA: { lat: -22.9711, lng: -43.1822, defaultAddress: 'Av. Atlântica, Copacabana, Rio de Janeiro - RJ' },
  BOTAFOGO: { lat: -22.9519, lng: -43.1843, defaultAddress: 'Botafogo, Rio de Janeiro - RJ' },
  NITERÓI: { lat: -22.8859, lng: -43.1154, defaultAddress: 'Centro, Niterói - RJ' },
};

export const MissionModal: React.FC<MissionModalProps> = ({
  isOpen,
  onClose,
  onSave,
  missionToEdit,
  vehicles,
  crew,
  currentDate,
  initialPreset,
}) => {
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id || '');
  const [client, setClient] = useState('');
  const [neighborhood, setNeighborhood] = useState('CENTRO');
  const [fullAddress, setFullAddress] = useState('');
  const [lat, setLat] = useState(-22.9068);
  const [lng, setLng] = useState(-43.1772);
  const [mechanicNames, setMechanicNames] = useState('');
  const [helperNames, setHelperNames] = useState('');
  const [serviceType, setServiceType] = useState('');
  const [priority, setPriority] = useState<ServicePriority>('normal');
  const [status, setStatus] = useState<MissionStatus>('pendente');
  const [notes, setNotes] = useState('');

  const mechanicCrew = useMemo(
    () => crew.filter((c) => c.role === 'mecanico'),
    [crew]
  );

  const helperCrew = useMemo(
    () => crew.filter((c) => c.role === 'ajudante' || c.role === 'eletricista'),
    [crew]
  );

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === vehicleId),
    [vehicles, vehicleId]
  );

  const selectedDriver = useMemo(() => {
    if (!selectedVehicle) return null;
    if (selectedVehicle.defaultDriverId) {
      return crew.find((c) => c.id === selectedVehicle.defaultDriverId) || null;
    }
    if (selectedVehicle.defaultDriverName) {
      return (
        crew.find(
          (c) => c.name.toUpperCase() === selectedVehicle.defaultDriverName!.toUpperCase()
        ) || null
      );
    }
    return null;
  }, [selectedVehicle, crew]);

  // Preset applicator
  const applyPreset = (presetType: string) => {
    switch (presetType) {
      case 'hospitalar': {
        const v = vehicles.find((veh) => veh.model.includes('MOBI') && veh.plate.includes('5C02')) || vehicles[0];
        setVehicleId(v?.id || vehicles[0]?.id || '');
        setClient('HEMORIO');
        setNeighborhood('CENTRO');
        setFullAddress('Rua Frei Caneca, 8 - Centro, Rio de Janeiro - RJ');
        setLat(-22.9103);
        setLng(-43.1904);
        setMechanicNames('EMERSON');
        setHelperNames('BRUNO');
        setServiceType('Manutenção Preventiva de Geradores');
        setPriority('urgente');
        setNotes('Acesso técnico lateral com crachá de serviço.');
        break;
      }
      case 'eletrica': {
        const v = vehicles.find((veh) => veh.plate.includes('1B75')) || vehicles[0];
        setVehicleId(v?.id || vehicles[0]?.id || '');
        setClient('MISSÃO 131');
        setNeighborhood('RIO BRANCO');
        setFullAddress('Av. Rio Branco, 131 - Centro, Rio de Janeiro - RJ');
        setLat(-22.9056);
        setLng(-43.1772);
        setMechanicNames('JACKSON / FELIPE');
        setHelperNames('ROBERTO (ELETRIC.)');
        setServiceType('Instalação de Quadro Elétrico Predial');
        setPriority('urgente');
        setNotes('Necessário acompanhamento do técnico eletricista Roberto.');
        break;
      }
      case 'nautica': {
        const v = vehicles.find((veh) => veh.plate.includes('2I60')) || vehicles[0];
        setVehicleId(v?.id || vehicles[0]?.id || '');
        setClient('MISSÃO ILHA');
        setNeighborhood('ANGRA');
        setFullAddress('Cais de Santa Luzia, Centro, Angra dos Reis - RJ');
        setLat(-23.0067);
        setLng(-44.3181);
        setMechanicNames('JACKSON');
        setHelperNames('FERNANDO');
        setServiceType('Inspeção de Motores Náuticos & Bombas');
        setPriority('urgente');
        setNotes('Deslocamento para lancha de apoio técnico.');
        break;
      }
      case 'climatizacao': {
        const v = vehicles[0];
        setVehicleId(v?.id || '');
        setClient('HOSPITAL SOUZA AGUIAR');
        setNeighborhood('CENTRO');
        setFullAddress('Praça da República, 111 - Centro, Rio de Janeiro - RJ');
        setLat(-22.9068);
        setLng(-43.1912);
        setMechanicNames('EMERSON');
        setHelperNames('BRUNO');
        setServiceType('Revisão Elétrica Subestação & Chiller');
        setPriority('normal');
        setNotes('Entrada pela emergência pediátrica.');
        break;
      }
      case 'custom':
      default:
        setClient('');
        setNeighborhood('CENTRO');
        setFullAddress('');
        setLat(KNOWN_LOCATIONS['CENTRO'].lat);
        setLng(KNOWN_LOCATIONS['CENTRO'].lng);
        setMechanicNames('');
        setHelperNames('');
        setServiceType('');
        setPriority('normal');
        setStatus('pendente');
        setNotes('');
        break;
    }
  };

  useEffect(() => {
    if (missionToEdit) {
      setVehicleId(missionToEdit.vehicleId);
      setClient(missionToEdit.client);
      setNeighborhood(missionToEdit.neighborhood);
      setFullAddress(missionToEdit.fullAddress || '');
      setLat(missionToEdit.coordinates.lat);
      setLng(missionToEdit.coordinates.lng);
      setMechanicNames(missionToEdit.mechanicNames);
      setHelperNames(missionToEdit.helperNames);
      setServiceType(missionToEdit.serviceType || '');
      setPriority(missionToEdit.priority);
      setStatus(missionToEdit.status);
      setNotes(missionToEdit.notes || '');
    } else if (initialPreset) {
      applyPreset(initialPreset);
    } else {
      setVehicleId(vehicles[0]?.id || '');
      setClient('');
      setNeighborhood('CENTRO');
      setFullAddress('');
      const loc = KNOWN_LOCATIONS['CENTRO'];
      setLat(loc.lat);
      setLng(loc.lng);
      setMechanicNames('');
      setHelperNames('');
      setServiceType('');
      setPriority('normal');
      setStatus('pendente');
      setNotes('');
    }
  }, [missionToEdit, isOpen, vehicles, crew, initialPreset]);

  if (!isOpen) return null;

  // Handle neighborhood change to autofill coords
  const handleNeighborhoodChange = (bairro: string) => {
    setNeighborhood(bairro);
    const loc = KNOWN_LOCATIONS[bairro];
    if (loc) {
      setLat(loc.lat);
      setLng(loc.lng);
      if (!fullAddress || Object.values(KNOWN_LOCATIONS).some((k) => k.defaultAddress === fullAddress)) {
        setFullAddress(loc.defaultAddress);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!client.trim() || !vehicleId) return;

    const dist = calculateDistanceKm(FLEET_DEPOT.coordinates.lat, FLEET_DEPOT.coordinates.lng, lat, lng);
    const dur = estimateDurationMinutes(dist);

    const mission: MissionStop = {
      id: missionToEdit?.id || `miss-${Date.now()}`,
      vehicleId,
      date: currentDate,
      client: client.toUpperCase().trim(),
      neighborhood: neighborhood.toUpperCase().trim(),
      fullAddress: fullAddress.trim(),
      coordinates: { lat, lng },
      mechanicNames: mechanicNames.toUpperCase().trim(),
      helperNames: helperNames.toUpperCase().trim(),
      serviceType: serviceType.trim(),
      priority,
      status,
      order: missionToEdit?.order || 99,
      distanceKm: dist,
      durationMinutes: dur,
      notes: notes.trim(),
    };

    onSave(mission);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-blue-600 flex items-center justify-center">
              <Building className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {missionToEdit ? 'Editar Atendimento da Rota' : 'Novo Atendimento'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Selecione uma opção predefinida ou preencha os dados do chamado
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

        {/* Quick Options Selector Bar */}
        {!missionToEdit && (
          <div className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 px-6 py-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Opções Disponíveis de Atendimento (Clique para preencher rápido):</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset('hospitalar')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/60 border border-slate-300 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 rounded text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <Shield className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                <span>Hospitalar (Hemorio)</span>
              </button>
              <button
                type="button"
                onClick={() => applyPreset('eletrica')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-white dark:bg-slate-900 hover:bg-amber-50 dark:hover:bg-amber-950/60 border border-slate-300 dark:border-slate-700 hover:border-amber-300 dark:hover:border-amber-700 rounded text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <Zap className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                <span>Elétrica / Subestação (Rio Branco)</span>
              </button>
              <button
                type="button"
                onClick={() => applyPreset('nautica')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border border-slate-300 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700 rounded text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <Anchor className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>Náutica / Lancha (Angra)</span>
              </button>
              <button
                type="button"
                onClick={() => applyPreset('climatizacao')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-white dark:bg-slate-900 hover:bg-cyan-50 dark:hover:bg-cyan-950/60 border border-slate-300 dark:border-slate-700 hover:border-cyan-300 dark:hover:border-cyan-700 rounded text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <Snowflake className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                <span>Climatização & Chiller</span>
              </button>
              <button
                type="button"
                onClick={() => applyPreset('custom')}
                className="px-2.5 py-1 text-[11px] font-semibold bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 rounded text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                Limpar Campos
              </button>
            </div>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Row 1: Veículo e Prioridade */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Veículo & Motorista *
              </label>
              <select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-1 focus:ring-blue-500 font-medium text-slate-900 dark:text-slate-100"
                required
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.defaultDriverName ? `${v.defaultDriverName} — ` : ''}{v.model} ({v.plate})
                  </option>
                ))}
              </select>
              {selectedDriver && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                  <span>Motorista: <strong className="text-slate-800 dark:text-slate-200">{selectedDriver.name}</strong></span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${
                      selectedDriver.status === 'em_rota'
                        ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700'
                        : selectedDriver.status === 'disponivel'
                        ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-700'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {selectedDriver.status === 'em_rota'
                      ? 'Em Rota'
                      : selectedDriver.status === 'disponivel'
                      ? 'Disponível'
                      : 'Folga'}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Prioridade do Atendimento
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ServicePriority)}
                className="w-full text-xs px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-1 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
              >
                <option value="normal">Normal</option>
                <option value="urgente">Urgente (Prioritário)</option>
                <option value="baixa">Baixa prioridade</option>
              </select>
            </div>
          </div>

          {/* Row 2: Cliente e Bairro */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nome do Cliente / Missão *
              </label>
              <input
                type="text"
                placeholder="Ex: HEMORIO, MISSÃO ILHA, MISSÃO 131"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-1 focus:ring-blue-500 uppercase font-semibold text-slate-900 dark:text-slate-100"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Bairro / Região *
              </label>
              <select
                value={neighborhood}
                onChange={(e) => handleNeighborhoodChange(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-1 focus:ring-blue-500 uppercase font-semibold text-slate-800 dark:text-slate-100"
              >
                <option value="CENTRO">CENTRO</option>
                <option value="RIO BRANCO">RIO BRANCO</option>
                <option value="ANGRA">ANGRA</option>
                <option value="TIJUCA">TIJUCA</option>
                <option value="ZONA PORTUÁRIA">ZONA PORTUÁRIA</option>
                <option value="BARRA DA TIJUCA">BARRA DA TIJUCA</option>
                <option value="COPACABANA">COPACABANA</option>
                <option value="BOTAFOGO">BOTAFOGO</option>
                <option value="NITERÓI">NITERÓI</option>
              </select>
            </div>
          </div>

          {/* Address */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Endereço Completo de Destino
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Ex: Rua Frei Caneca, 8 - Centro, Rio de Janeiro - RJ"
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-1 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Row 3: Mecânico e Ajudantes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mecânico Responsável
              </label>
              <input
                type="text"
                placeholder="Ex: EMERSON, JACKSON / FELIPE"
                value={mechanicNames}
                onChange={(e) => setMechanicNames(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-1 focus:ring-blue-500 uppercase font-medium text-slate-900 dark:text-slate-100"
              />
              {mechanicCrew.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {mechanicCrew.map((m) => {
                    const isSelected = isCrewNameInField(m.name, mechanicNames);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          setMechanicNames((prev) => toggleCrewNameInField(prev, m.name))
                        }
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-blue-400'
                        }`}
                        title={`Status atual: ${
                          m.status === 'em_rota'
                            ? 'Em Rota'
                            : m.status === 'disponivel'
                            ? 'Disponível'
                            : 'Folga / Ausente'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            m.status === 'em_rota'
                              ? 'bg-blue-400'
                              : m.status === 'disponivel'
                              ? 'bg-emerald-400'
                              : 'bg-slate-400'
                          } ${isSelected ? 'bg-white' : ''}`}
                        />
                        <span>{m.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Ajudantes / Equipe Técnica
              </label>
              <input
                type="text"
                placeholder="Ex: BRUNO, FERNANDO, ROBERTO (ELETRIC.)"
                value={helperNames}
                onChange={(e) => setHelperNames(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-1 focus:ring-blue-500 uppercase font-medium text-slate-900 dark:text-slate-100"
              />
              {helperCrew.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {helperCrew.map((h) => {
                    const isSelected = isCrewNameInField(h.name, helperNames);
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() =>
                          setHelperNames((prev) => toggleCrewNameInField(prev, h.name))
                        }
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-blue-400'
                        }`}
                        title={`Status atual: ${
                          h.status === 'em_rota'
                            ? 'Em Rota'
                            : h.status === 'disponivel'
                            ? 'Disponível'
                            : 'Folga / Ausente'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            h.status === 'em_rota'
                              ? 'bg-blue-400'
                              : h.status === 'disponivel'
                              ? 'bg-emerald-400'
                              : 'bg-slate-400'
                          } ${isSelected ? 'bg-white' : ''}`}
                        />
                        <span>{h.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Row 4: Tipo de Serviço e Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Descrição do Serviço
              </label>
              <input
                type="text"
                placeholder="Ex: Manutenção Preventiva de Geradores"
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-1 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Status Inicial
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MissionStatus)}
                className="w-full text-xs px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-1 focus:ring-blue-500 font-semibold text-slate-900 dark:text-slate-100"
              >
                <option value="pendente">Pendente (Agendado)</option>
                <option value="a_caminho">A Caminho</option>
                <option value="no_local">No Local de Atendimento</option>
                <option value="concluido">Concluído</option>
              </select>
            </div>
          </div>

          {/* Observações */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Observações Operacionais / Portaria
            </label>
            <textarea
              rows={2}
              placeholder="Instruções de acesso, contato local ou materiais especiais..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md focus:ring-1 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Coordenadas Geográficas */}
          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-md text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Coordenadas GPS no Google Maps:</span>
            <span className="font-mono-numbers text-slate-700 dark:text-slate-200 font-medium">
              Lat: {lat.toFixed(4)}, Lng: {lng.toFixed(4)}
            </span>
          </div>

          {/* Modal Footer */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded shadow-xs transition-colors cursor-pointer"
            >
              {missionToEdit ? 'Salvar Alterações' : 'Confirmar Atendimento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
