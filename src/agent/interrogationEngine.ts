/**
 * Interrogation Engine
 * Proporciona lógicas o heurísticas de interrogación para suplementar
 * la generación de preguntas de la IA.
 */

export function getInterrogationGuidelines(): string {
  return `
TÉCNICAS DE INTERROGATORIO DISPONIBLES PARA LA PREGUNTA:
1. Reformulación: Si el usuario es evasivo, pregunta lo mismo desde otro ángulo (ej. en lugar de "¿Qué hacías a las 10?", pregunta "¿Quién estuvo contigo a mitad de la mañana?").
2. Preguntas Cruzadas: Si cuenta una historia secuencial, pide que la relate en orden inverso o salta a un detalle aleatorio del medio para probar la memoria.
3. Profundización en Detalles: Si falta detalle, exige especificaciones sobre tiempo, lugar, colores, personas involucradas. No acuses, muestra "curiosidad".
  `;
}
