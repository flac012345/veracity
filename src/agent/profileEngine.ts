export interface BehavioralProfile {
  baselineBehavior: string;
  consistencyTrend: number; // -1 (worsening), 0 (stable), 1 (improving)
  evasivenessLevel: number; // 0-100
  detailLevel: number; // 0-100
  stabilityIndex: number; // 0-100 (Overall psychological stability)
}

/**
 * Retorna un perfil inicial por defecto para el primer contacto con el usuario.
 */
export function getDefaultProfile(): BehavioralProfile {
  return {
    baselineBehavior: "Desconocido. Fase inicial de calibración.",
    consistencyTrend: 0,
    evasivenessLevel: 0,
    detailLevel: 50,
    stabilityIndex: 100
  };
}
