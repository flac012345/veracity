/**
 * VERACITY VOICE ANALYZER
 * Módulo avanzado de análisis de voz para detectar estrés, nerviosismo y evasión.
 */

export interface VoiceData {
  pitch: number;            // Frecuencia en Hz
  volume: number;           // Intensidad (0-100 o escala relativa)
  speech_rate: "lenta" | "normal" | "rápida";
  pauses: number;           // Cantidad de pausas significativas
  pause_duration: number;   // Duración total de pausas en ms
  pitch_variation: number;  // Desviación estándar o variación del tono
  response_delay: number;   // Tiempo en responder en ms
}

export interface AnalysisResult {
  indicator: "🟢 Estable" | "🟡 Inusual" | "🔴 Alta tensión";
  stress_level: number;     // 0-100
  evasion_probability: number; // 0-100
  control_level: number;    // 0-100
  messages: string[];
  summary: string;
}

export function analyzeVoice(data: VoiceData): AnalysisResult {
  const messages: string[] = [];
  let stress_score = 0;
  let evasion_score = 0;
  let control_score = 0;

  // 1. ESTRÉS / NERVIOSISMO
  // Pitch alto (> 200Hz para hombres, > 250Hz para mujeres?Simplificamos a tendencia) + rate rápido
  if (data.speech_rate === "rápida") {
    stress_score += 30;
    messages.push("Ritmo acelerado, posible nerviosismo.");
  }
  if (data.pitch_variation > 50) { // Umbral arbitrario de variación
    stress_score += 20;
    messages.push("Alta variación de pitch, inestabilidad emocional detectada.");
  }

  // 2. EVASIÓN
  if (data.pauses > 3 || data.pause_duration > 2000) {
    evasion_score += 40;
    messages.push("Patrón de pausas inusual.");
  }
  if (data.response_delay > 1500) {
    evasion_score += 30;
    messages.push("Respuesta con latencia elevada.");
  }

  // 3. CONTROL EXCESIVO
  if (data.pitch_variation < 5 && data.pauses === 0 && data.speech_rate === "normal") {
    control_score += 50;
    messages.push("Voz extremadamente estable, posible discurso preparado o control excesivo.");
  }

  // Determinación del indicador
  let indicator: "🟢 Estable" | "🟡 Inusual" | "🔴 Alta tensión" = "🟢 Estable";
  const max_score = Math.max(stress_score, evasion_score, control_score);

  if (max_score > 60) {
    indicator = "🔴 Alta tensión";
  } else if (max_score > 30) {
    indicator = "🟡 Inusual";
  }

  // Conclusión combinada
  let summary = "";
  if (stress_score > 50 && evasion_score > 50) {
    summary = "Se detectan múltiples indicadores de tensión y posible evasión.";
  } else if (stress_score > 50) {
    summary = "Aumento significativo en los indicadores de estrés vocal.";
  } else if (evasion_score > 50) {
    summary = "El patrón de habla sugiere un proceso cognitivo de evasión o latencia excesiva.";
  } else if (control_score > 40) {
    summary = "Voz inusualmente controlada, podría indicar un discurso precocinado.";
  } else {
    summary = "Parámetros dentro de los rangos basales de estabilidad.";
  }

  return {
    indicator,
    stress_level: stress_score,
    evasion_probability: evasion_score,
    control_level: control_score,
    messages,
    summary
  };
}
