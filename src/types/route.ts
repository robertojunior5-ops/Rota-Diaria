export type MissionStatus = 'pendente' | 'a_caminho' | 'no_local' | 'concluido';
export type ServicePriority = 'normal' | 'urgente' | 'baixa';

export interface LocationCoordinate {
  lat: number;
  lng: number;
  address?: string;
}

export interface DepotLocation {
  id?: string;
  name: string;
  address: string;
  coordinates: LocationCoordinate;
}

export interface CrewMember {
  id: string;
  name: string;
  role: 'motorista' | 'mecanico' | 'ajudante' | 'eletricista';
  phone?: string;
  status: 'disponivel' | 'em_rota' | 'folga';
}

export interface Vehicle {
  id: string;
  model: string;
  plate: string;
  defaultDriverId?: string;
  defaultDriverName?: string;
  status: 'ativo' | 'reserva' | 'manutencao';
  color: string; // Hex color for route polyline and markers on map
}

export interface MissionStop {
  id: string;
  vehicleId: string;
  date: string; // YYYY-MM-DD
  client: string; // Ex: HEMORIO
  neighborhood: string; // Ex: CENTRO, ANGRA, RIO BRANCO
  fullAddress?: string;
  coordinates: LocationCoordinate;
  mechanicNames: string; // Ex: EMERSON, JACKSON / FELIPE
  helperNames: string; // Ex: BRUNO, ROBERTO (ELETRIC.)
  status: MissionStatus;
  priority: ServicePriority;
  order: number;
  timeWindow?: string;
  serviceType?: string;
  notes?: string;
  distanceKm?: number;
  durationMinutes?: number;
}

export interface OptimizedRouteResult {
  vehicleId: string;
  vehicleModel: string;
  vehiclePlate: string;
  driverName: string;
  stops: MissionStop[];
  totalDistanceKm: number;
  totalDurationMinutes: number;
  savingsDistanceKm?: number;
  savingsMinutes?: number;
  polylinePath?: LocationCoordinate[];
}

export interface RouteFilters {
  searchTerm: string;
  startDate: string;
  endDate: string;
  mechanic: string;
  client: string;
  helper: string;
  neighborhood: string;
  status: 'todos' | MissionStatus;
}

export const DEFAULT_ROUTE_FILTERS: RouteFilters = {
  searchTerm: '',
  startDate: '',
  endDate: '',
  mechanic: '',
  client: '',
  helper: '',
  neighborhood: '',
  status: 'todos',
};
