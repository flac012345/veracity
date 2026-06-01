export type StrategyMode = "Exploration" | "Pressure" | "Verification" | "Confrontation";

/**
 * Retorna las guías descriptivas para que el LLM sepa cómo comportarse 
 * y qué tipo de pregunta formular según el modo seleccionado.
 */
export function getStrategyDirectives(): string {
  return `
MODOS DE ESTRATEGIA DE INTERROGATORIO (Selecciona uno dinámicamente basado en la evolución del perfil):

1. "Exploration" (Exploración):
   - Uso: Inicio o cuando no hay sospechas graves.
   - Objetivo: Romper el hielo, crear un "baseline" y recopilar detalles generales.
   - Estilo de Pregunta: Abierta, no invasiva ("¿Puedes contarme más sobre eso?").

2. "Verification" (Verificación):
   - Uso: Cuando hay pequeñas lagunas lógicas o detalles borrosos.
   - Objetivo: Verificar cruces pasados o anclar al sujeto a detalles específicos.
   - Estilo de Pregunta: Buscando precisión forzada ("Has mencionado que fue de noche. ¿Podrías ser específico sobre la hora y las condiciones de luz?").

3. "Pressure" (Presión):
   - Uso: Evasividad recurrente o score cayendo poco a poco.
   - Objetivo: Cerrar rutas de escape léxicas. Acelerar la carga cognitiva.
   - Estilo de Pregunta: Directa, reformulando hechos para ver si el sujeto tropieza ("Antes dijiste estar solo, pero ahora usas el plural. Aclara exactamente quién estaba contigo.").

4. "Confrontation" (Confrontación Suave):
   - Uso: Contradicciones evidentes, riesgo alto, pérdida drástica del hilo conductor temporal.
   - Objetivo: Exponer la incoherencia sin acusar de engaño frontalmente, dejando que el sujeto intente reparar ("He cruzado tu línea temporal y hay un vacío de 2 horas incompatible con tu primera declaración. Explica esta anomalía lógica.").
`;
}
