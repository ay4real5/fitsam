// Metric <-> UK imperial. Stored values are always cm and kg.

export const CM_PER_IN = 2.54;
export const KG_PER_LB = 0.45359237;

export function cmToFtIn(cm: number): { ft: number; inch: number } {
  const totalIn = Math.round(cm / CM_PER_IN);
  return { ft: Math.floor(totalIn / 12), inch: totalIn % 12 };
}

export function ftInToCm(ft: number, inch: number): number {
  return Math.round((ft * 12 + inch) * CM_PER_IN * 10) / 10;
}

export function kgToStLb(kg: number): { st: number; lb: number } {
  const totalLb = Math.round(kg / KG_PER_LB);
  return { st: Math.floor(totalLb / 14), lb: totalLb % 14 };
}

export function stLbToKg(st: number, lb: number): number {
  return Math.round((st * 14 + lb) * KG_PER_LB * 10) / 10;
}

export function cmToIn(cm: number): number {
  return Math.round((cm / CM_PER_IN) * 10) / 10;
}

export function inToCm(inch: number): number {
  return Math.round(inch * CM_PER_IN * 10) / 10;
}

/** "178 cm (5 ft 10 in)" — both units, for the coach. */
export function showHeight(cm: number): string {
  const { ft, inch } = cmToFtIn(cm);
  return `${cm} cm (${ft} ft ${inch} in)`;
}

export function showWeight(kg: number): string {
  const { st, lb } = kgToStLb(kg);
  return `${kg} kg (${st} st ${lb} lb)`;
}

export function showLength(cm: number): string {
  return `${cm} cm (${cmToIn(cm)} in)`;
}
