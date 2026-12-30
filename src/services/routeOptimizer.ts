import { DepotLocation, MissionStop, OptimizedRouteResult, Vehicle } from '../types/route';

// Central Fleet Garage / Depot in Rio de Janeiro (Base Central Padrão)
export const DEFAULT_DEPOT: DepotLocation = {
  name: 'Base Central - Santo Cristo',
  address: 'Av. Francisco Bicalho, 330 - Santo Cristo, Rio de Janeiro - RJ',
  coordinates: { lat: -22.9032, lng: -43.2089 },
};

// Backwards-compatible alias
export const FLEET_DEPOT = DEFAULT_DEPOT;

// Preset base locations across Rio de Janeiro metropolitan area
export const PRESET_DEPOTS: DepotLocation[] = [
  {
    name: 'Base Central - Santo Cristo (Rodoviária)',
    address: 'Av. Francisco Bicalho, 330 - Santo Cristo, Rio de Janeiro - RJ',
    coordinates: { lat: -22.9032, lng: -43.2089 },
  },
  {
    name: 'Base Centro / Castelo',
    address: 'Av. Rio Branco, 1 - Centro, Rio de Janeiro - RJ',
    coordinates: { lat: -22.8988, lng: -43.1795 },
  },
  {
    name: 'Base Zona Norte - São Cristóvão',
    address: 'Campo de São Cristóvão, 100 - São Cristóvão, Rio de Janeiro - RJ',
    coordinates: { lat: -22.8995, lng: -43.2205 },
  },
  {
    name: 'Base Barra da Tijuca',
    address: 'Av. Ayrton Senna, 3000 - Barra da Tijuca, Rio de Janeiro - RJ',
    coordinates: { lat: -22.9856, lng: -43.3642 },
  },
  {
    name: 'Base Niterói - Ponta d\'Areia',
    address: 'Rua Barão de Mauá, 150 - Ponta d\'Areia, Niterói - RJ',
    coordinates: { lat: -22.8876, lng: -43.1254 },
  },
  {
    name: 'Base Baixada Fluminense - Duque de Caxias',
    address: 'Rod. Washington Luís, km 120 - Duque de Caxias - RJ',
    coordinates: { lat: -22.7845, lng: -43.3052 },
  },
];

// Known coordinates for common Rio de Janeiro and regional hubs
export const KNOWN_LOCATIONS: Record<string, { lat: number; lng: number; defaultAddress: string }> = {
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

// Haversine distance in kilometers
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

// Estimate driving duration in minutes considering city traffic factor (avg 26 km/h)
export function estimateDurationMinutes(distanceKm: number): number {
  const speedKmH = 26;
  const minutes = (distanceKm / speedKmH) * 60;
  return Math.max(5, Math.round(minutes));
}

// Optimization algorithm: Computes the most efficient stop sequence from depot
export function optimizeStopsSequence(
  vehicle: Vehicle,
  stops: MissionStop[],
  startLocation = FLEET_DEPOT.coordinates
): OptimizedRouteResult {
  if (stops.length <= 1) {
    if (stops.length === 1) {
      const singleDist = calculateDistanceKm(
        startLocation.lat,
        startLocation.lng,
        stops[0].coordinates.lat,
        stops[0].coordinates.lng
      );
      const singleDuration = estimateDurationMinutes(singleDist);
      return {
        vehicleId: vehicle.id,
        vehicleModel: vehicle.model,
        vehiclePlate: vehicle.plate,
        driverName: vehicle.defaultDriverName || 'Motorista Não Definido',
        stops: [{ ...stops[0], order: 1, distanceKm: singleDist, durationMinutes: singleDuration }],
        totalDistanceKm: singleDist,
        totalDurationMinutes: singleDuration,
        savingsDistanceKm: 0,
        savingsMinutes: 0,
      };
    }
    return {
      vehicleId: vehicle.id,
      vehicleModel: vehicle.model,
      vehiclePlate: vehicle.plate,
      driverName: vehicle.defaultDriverName || 'Motorista Não Definido',
      stops: [],
      totalDistanceKm: 0,
      totalDurationMinutes: 0,
      savingsDistanceKm: 0,
      savingsMinutes: 0,
    };
  }

  // 1. Calculate original distance
  let originalDistance = 0;
  let curr = startLocation;
  for (const stop of stops) {
    originalDistance += calculateDistanceKm(curr.lat, curr.lng, stop.coordinates.lat, stop.coordinates.lng);
    curr = stop.coordinates;
  }

  // 2. Nearest Neighbor TSP algorithm for optimal sequence
  const unvisited = [...stops];
  const orderedStops: MissionStop[] = [];
  let currentLocation = startLocation;

  while (unvisited.length > 0) {
    let nearestIndex = 0;
    let shortestDistance = Infinity;

    for (let i = 0; i < unvisited.length; i++) {
      const d = calculateDistanceKm(
        currentLocation.lat,
        currentLocation.lng,
        unvisited[i].coordinates.lat,
        unvisited[i].coordinates.lng
      );
      if (d < shortestDistance) {
        shortestDistance = d;
        nearestIndex = i;
      }
    }

    const nextStop = unvisited.splice(nearestIndex, 1)[0];
    orderedStops.push({
      ...nextStop,
      order: orderedStops.length + 1,
    });
    currentLocation = nextStop.coordinates;
  }

  // 3. Calculate optimized distance and time
  let optimizedDistance = 0;
  curr = startLocation;
  for (const stop of orderedStops) {
    const legDist = calculateDistanceKm(curr.lat, curr.lng, stop.coordinates.lat, stop.coordinates.lng);
    stop.distanceKm = legDist;
    stop.durationMinutes = estimateDurationMinutes(legDist);
    optimizedDistance += legDist;
    curr = stop.coordinates;
  }

  const originalMinutes = estimateDurationMinutes(originalDistance);
  const optimizedMinutes = estimateDurationMinutes(optimizedDistance);

  const savingsDist = Math.max(0, Number((originalDistance - optimizedDistance).toFixed(1)));
  const savingsTime = Math.max(0, originalMinutes - optimizedMinutes);

  return {
    vehicleId: vehicle.id,
    vehicleModel: vehicle.model,
    vehiclePlate: vehicle.plate,
    driverName: vehicle.defaultDriverName || 'Motorista Não Definido',
    stops: orderedStops,
    totalDistanceKm: Number(optimizedDistance.toFixed(1)),
    totalDurationMinutes: optimizedMinutes,
    savingsDistanceKm: savingsDist,
    savingsMinutes: savingsTime,
  };
}
