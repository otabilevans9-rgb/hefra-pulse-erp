import "server-only";
import { REGIONS, DISTRICTS } from "./ref";
import { NATIONALITIES } from "./countries";
import { COUNCILS, TITLES, type Lists } from "./appform";

export function formOpts(lists: Lists): Record<string, string[]> {
  return {
    titles: TITLES, nationalities: NATIONALITIES, regions: REGIONS.map((r) => r.toUpperCase()), councils: COUNCILS,
    districts: [...new Set(Object.values(DISTRICTS).flat().map((d) => d.toUpperCase()))].sort(),
    condition: lists.condition, entity: lists.entity, cadres: lists.cadres, equipment: lists.equipment, positions: lists.positions,
  };
}
