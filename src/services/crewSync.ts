import { CrewMember, MissionStop, Vehicle } from '../types/route';

/**
 * Normalizes a string for case- and accent-insensitive name comparison.
 */
function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

/**
 * Splits a crew text field (e.g. "JACKSON / FELIPE, BRUNO") into normalized individual tokens.
 */
function splitCrewNames(raw: string): string[] {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(/\s*(?:\/|,|;|\+|\||\be\b)\s*/i)
    .map((part) => normalizeText(part))
    .filter(Boolean);
}

/**
 * Checks whether a registered crew member name matches a mission's mechanic or helper string.
 */
export function isCrewNameInField(memberName: string, rawField: string): boolean {
  const normalizedMember = normalizeText(memberName);
  if (!normalizedMember || !rawField || !rawField.trim()) return false;

  const tokens = splitCrewNames(rawField);
  if (tokens.includes(normalizedMember)) {
    return true;
  }

  // Fallback for exact full-phrase match (e.g. names with punctuation like "ROBERTO (ELETRIC.)")
  const normalizedField = normalizeText(rawField);
  if (normalizedField === normalizedMember) {
    return true;
  }

  // Check if member's full normalized name appears as a delimited segment inside rawField
  const escaped = normalizedMember.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const boundaryRegex = new RegExp(`(?:^|[^A-Z0-9])${escaped}(?:$|[^A-Z0-9])`);
  return boundaryRegex.test(normalizedField);
}

/**
 * Returns a Map of crewMemberId -> list of active mission clients assigned on targetDate.
 * A mission is considered active when its status is NOT 'concluido'.
 */
export function getActiveCrewAssignments(
  crew: CrewMember[],
  missions: MissionStop[],
  vehicles: Vehicle[],
  targetDate: string
): Map<string, MissionStop[]> {
  const assignments = new Map<string, MissionStop[]>();

  const activeMissions = missions.filter(
    (m) => m.date === targetDate && m.status !== 'concluido'
  );

  for (const mission of activeMissions) {
    const matchedIds = new Set<string>();

    // 1. Default driver of the selected vehicle
    const vehicle = vehicles.find((v) => v.id === mission.vehicleId);
    if (vehicle) {
      if (vehicle.defaultDriverId) {
        const driverById = crew.find((c) => c.id === vehicle.defaultDriverId);
        if (driverById) matchedIds.add(driverById.id);
      } else if (vehicle.defaultDriverName) {
        const normalizedDriver = normalizeText(vehicle.defaultDriverName);
        const driverByName = crew.find((c) => normalizeText(c.name) === normalizedDriver);
        if (driverByName) matchedIds.add(driverByName.id);
      }
    }

    // 2. Mechanics and helpers listed in the mission
    for (const member of crew) {
      if (matchedIds.has(member.id)) continue;
      if (
        isCrewNameInField(member.name, mission.mechanicNames) ||
        isCrewNameInField(member.name, mission.helperNames)
      ) {
        matchedIds.add(member.id);
      }
    }

    for (const id of matchedIds) {
      const existing = assignments.get(id) || [];
      existing.push(mission);
      assignments.set(id, existing);
    }
  }

  return assignments;
}

export interface SyncCrewOptions {
  /**
   * When true, crew members newly assigned in a mission will override 'folga' -> 'em_rota'.
   * When false (e.g. initial load or pure date change), 'folga' is preserved unless explicitly reassigned.
   */
  overrideFolgaForIds?: Set<string>;
  /**
   * Optional previous assigned IDs to detect newly added or removed crew members.
   */
  previousAssignedIds?: Set<string>;
}

/**
 * Synchronizes each crew member's availability status with active missions on targetDate.
 * - Assigned to >= 1 active mission on targetDate -> 'em_rota'
 * - Not assigned to any active mission on targetDate:
 *     - 'em_rota' -> 'disponivel'
 *     - 'folga' -> preserved as 'folga'
 *     - 'disponivel' -> stays 'disponivel'
 */
export function syncCrewAvailability(
  crew: CrewMember[],
  missions: MissionStop[],
  vehicles: Vehicle[],
  targetDate: string,
  options: SyncCrewOptions = {}
): CrewMember[] {
  const assignments = getActiveCrewAssignments(crew, missions, vehicles, targetDate);
  const { overrideFolgaForIds, previousAssignedIds } = options;

  let changed = false;
  const nextCrew = crew.map((member) => {
    const isAssignedNow = assignments.has(member.id);
    const wasAssignedBefore = previousAssignedIds ? previousAssignedIds.has(member.id) : false;

    if (isAssignedNow) {
      const shouldOverrideFolga =
        overrideFolgaForIds?.has(member.id) || (previousAssignedIds ? !wasAssignedBefore : false);

      if (member.status === 'disponivel' || (member.status === 'folga' && shouldOverrideFolga)) {
        changed = true;
        return { ...member, status: 'em_rota' as const };
      }
      return member;
    }

    // Not assigned to any active mission on targetDate
    if (member.status === 'em_rota') {
      // If previousAssignedIds is given, only auto-release if they were previously assigned or we're doing full reconcile
      if (!previousAssignedIds || wasAssignedBefore) {
        changed = true;
        return { ...member, status: 'disponivel' as const };
      }
    }

    return member;
  });

  return changed ? nextCrew : crew;
}

/**
 * Toggles a crew member name inside a slash-separated text field (e.g. "JACKSON / FELIPE").
 */
export function toggleCrewNameInField(currentRaw: string, memberName: string): string {
  const targetNorm = normalizeText(memberName);
  const parts = currentRaw
    .split(/\s*(?:\/|,|;)\s*/)
    .map((p) => p.trim())
    .filter(Boolean);

  const existingIndex = parts.findIndex((p) => normalizeText(p) === targetNorm);
  if (existingIndex >= 0) {
    parts.splice(existingIndex, 1);
  } else {
    parts.push(memberName.toUpperCase().trim());
  }

  return parts.join(' / ');
}
