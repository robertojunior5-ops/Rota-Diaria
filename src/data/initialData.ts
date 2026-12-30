import { Vehicle, CrewMember, MissionStop } from '../types/route';

export const INITIAL_VEHICLES: Vehicle[] = [
  {
    id: 'veh-1',
    model: 'MOBI',
    plate: 'TTD 5C02',
    defaultDriverId: 'crew-1',
    defaultDriverName: 'JOÃO MARCELO',
    status: 'ativo',
    color: '#2563EB', // Blue
  },
  {
    id: 'veh-2',
    model: 'MOBI',
    plate: 'TTJ 2I60',
    defaultDriverId: 'crew-2',
    defaultDriverName: 'MARCOS',
    status: 'ativo',
    color: '#059669', // Emerald
  },
  {
    id: 'veh-3',
    model: 'MOBI',
    plate: 'TUN 1B75',
    defaultDriverId: 'crew-3',
    defaultDriverName: 'CARLOS HENRIQUE',
    status: 'ativo',
    color: '#D97706', // Amber
  },
  {
    id: 'veh-4',
    model: 'FIAT UNO',
    plate: 'LPF 7390',
    status: 'reserva',
    color: '#7C3AED', // Violet
  },
  {
    id: 'veh-5',
    model: 'FIAT STRADA',
    plate: 'KLU 8842',
    status: 'reserva',
    color: '#DC2626', // Red
  },
];

export const INITIAL_CREW: CrewMember[] = [
  // Motoristas
  { id: 'crew-1', name: 'JOÃO MARCELO', role: 'motorista', phone: '(21) 98765-1101', status: 'disponivel' },
  { id: 'crew-2', name: 'MARCOS', role: 'motorista', phone: '(21) 98765-1102', status: 'disponivel' },
  { id: 'crew-3', name: 'CARLOS HENRIQUE', role: 'motorista', phone: '(21) 98765-1103', status: 'disponivel' },
  // Mecânicos
  { id: 'crew-4', name: 'EMERSON', role: 'mecanico', phone: '(21) 98765-2201', status: 'disponivel' },
  { id: 'crew-5', name: 'JACKSON', role: 'mecanico', phone: '(21) 98765-2202', status: 'disponivel' },
  { id: 'crew-6', name: 'FELIPE', role: 'mecanico', phone: '(21) 98765-2203', status: 'disponivel' },
  // Ajudantes & Eletricistas
  { id: 'crew-7', name: 'BRUNO', role: 'ajudante', phone: '(21) 98765-3301', status: 'disponivel' },
  { id: 'crew-8', name: 'FERNANDO', role: 'ajudante', phone: '(21) 98765-3302', status: 'disponivel' },
  { id: 'crew-9', name: 'ROBERTO (ELETRIC.)', role: 'eletricista', phone: '(21) 98765-3303', status: 'disponivel' },
  { id: 'crew-10', name: 'LEANDRO', role: 'ajudante', phone: '(21) 98765-3304', status: 'disponivel' },
];

export const formatLocalDateISO = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getTodayDateString = (): string => {
  return formatLocalDateISO(new Date());
};

export const formatDateBR = (dateStr: string): string => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
};

export const TARGET_DATE = getTodayDateString();

export const DEMO_MISSIONS: MissionStop[] = [
  // Equipe João Marcelo (MOBI TTD 5C02)
  {
    id: 'miss-1',
    vehicleId: 'veh-1',
    date: TARGET_DATE,
    client: 'HEMORIO',
    neighborhood: 'CENTRO',
    fullAddress: 'Rua Frei Caneca, 8 - Centro, Rio de Janeiro - RJ',
    coordinates: { lat: -22.9103, lng: -43.1904 },
    mechanicNames: 'EMERSON',
    helperNames: 'BRUNO',
    status: 'a_caminho',
    priority: 'urgente',
    order: 1,
    timeWindow: '08:30 - 10:30',
    serviceType: 'Manutenção Preventiva de Geradores',
    notes: 'Entrada pela guarita de serviços com credencial técnica.',
    distanceKm: 4.8,
    durationMinutes: 18,
  },
  {
    id: 'miss-2',
    vehicleId: 'veh-1',
    date: TARGET_DATE,
    client: 'HOSPITAL SOUZA AGUIAR',
    neighborhood: 'CENTRO',
    fullAddress: 'Praça da República, 111 - Centro, Rio de Janeiro - RJ',
    coordinates: { lat: -22.9068, lng: -43.1912 },
    mechanicNames: 'EMERSON',
    helperNames: 'BRUNO',
    status: 'pendente',
    priority: 'normal',
    order: 2,
    timeWindow: '11:00 - 13:00',
    serviceType: 'Revisão Elétrica Subestação',
    notes: 'Aguardar responsável de engenharia clínica.',
    distanceKm: 2.1,
    durationMinutes: 9,
  },
  {
    id: 'miss-3',
    vehicleId: 'veh-1',
    date: TARGET_DATE,
    client: 'INSTITUTO ESTADUAL DE DIABETES (IEDE)',
    neighborhood: 'TIJUCA / MARACANÃ',
    fullAddress: 'Rua Moncorvo Filho, 90 - Centro / Maracanã, Rio de Janeiro - RJ',
    coordinates: { lat: -22.9085, lng: -43.1965 },
    mechanicNames: 'EMERSON',
    helperNames: 'BRUNO',
    status: 'pendente',
    priority: 'normal',
    order: 3,
    timeWindow: '14:30 - 16:30',
    serviceType: 'Checagem de Ar Condicionado Central',
    distanceKm: 3.5,
    durationMinutes: 14,
  },

  // Equipe Marcos (MOBI TTJ 2I60)
  {
    id: 'miss-4',
    vehicleId: 'veh-2',
    date: TARGET_DATE,
    client: 'MISSÃO ILHA',
    neighborhood: 'ANGRA',
    fullAddress: 'Cais de Santa Luzia, Centro, Angra dos Reis - RJ',
    coordinates: { lat: -23.0067, lng: -44.3181 },
    mechanicNames: 'JACKSON',
    helperNames: 'FERNANDO',
    status: 'a_caminho',
    priority: 'urgente',
    order: 1,
    timeWindow: '09:00 - 12:00',
    serviceType: 'Inspeção de Motores Náuticos & Bombas',
    notes: 'Embarque em lancha de apoio técnico às 09:30.',
    distanceKm: 145.0,
    durationMinutes: 130,
  },
  {
    id: 'miss-5',
    vehicleId: 'veh-2',
    date: TARGET_DATE,
    client: 'MARINA PIRATAS',
    neighborhood: 'JAPUÍBA / ANGRA',
    fullAddress: 'Estrada das Marinas, 91 - Angra dos Reis - RJ',
    coordinates: { lat: -22.9982, lng: -44.2985 },
    mechanicNames: 'JACKSON',
    helperNames: 'FERNANDO',
    status: 'pendente',
    priority: 'normal',
    order: 2,
    timeWindow: '13:30 - 15:30',
    serviceType: 'Troca de Óleo e Filtros em Embarcação',
    distanceKm: 5.4,
    durationMinutes: 12,
  },

  // Equipe Carlos Henrique (MOBI TUN 1B75)
  {
    id: 'miss-6',
    vehicleId: 'veh-3',
    date: TARGET_DATE,
    client: 'MISSÃO 131',
    neighborhood: 'RIO BRANCO',
    fullAddress: 'Av. Rio Branco, 131 - Centro, Rio de Janeiro - RJ',
    coordinates: { lat: -22.9056, lng: -43.1772 },
    mechanicNames: 'JACKSON / FELIPE',
    helperNames: 'ROBERTO (ELETRIC.)',
    status: 'no_local',
    priority: 'urgente',
    order: 1,
    timeWindow: '08:00 - 11:00',
    serviceType: 'Instalação de Quadro Elétrico Predial',
    notes: 'Trabalho em altura com técnico eletricista Roberto.',
    distanceKm: 6.2,
    durationMinutes: 22,
  },
  {
    id: 'miss-7',
    vehicleId: 'veh-3',
    date: TARGET_DATE,
    client: 'EDIFÍCIO AVENIDA CENTRAL',
    neighborhood: 'RIO BRANCO',
    fullAddress: 'Av. Rio Branco, 156 - Centro, Rio de Janeiro - RJ',
    coordinates: { lat: -22.9073, lng: -43.1786 },
    mechanicNames: 'FELIPE',
    helperNames: 'ROBERTO (ELETRIC.)',
    status: 'pendente',
    priority: 'normal',
    order: 2,
    timeWindow: '13:00 - 15:00',
    serviceType: 'Diagnóstico de Curto-Circuito em Painel',
    distanceKm: 0.8,
    durationMinutes: 5,
  },
  {
    id: 'miss-8',
    vehicleId: 'veh-3',
    date: TARGET_DATE,
    client: 'PORTO MARAVILHA - TORRE 2',
    neighborhood: 'ZONA PORTUÁRIA',
    fullAddress: 'Av. Barão de Tefé, 27 - Saúde, Rio de Janeiro - RJ',
    coordinates: { lat: -22.8964, lng: -43.1873 },
    mechanicNames: 'FELIPE',
    helperNames: 'ROBERTO (ELETRIC.)',
    status: 'pendente',
    priority: 'normal',
    order: 3,
    timeWindow: '15:30 - 17:30',
    serviceType: 'Laudo de Conformidade Elétrica',
    distanceKm: 2.3,
    durationMinutes: 10,
  },
];

export const createInitialMissions = (_targetDate: string = getTodayDateString()): MissionStop[] => [];

export const INITIAL_MISSIONS: MissionStop[] = [];
