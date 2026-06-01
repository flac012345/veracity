/**
 * Voice & Text Behavior Analysis
 * Analiza el texto derivado de la voz en busca de pausas o marcadores evasivos.
 */

export interface VoiceTextAnalysisResult {
  hasPauses: boolean;
  pauseCount: number;
  evasiveWordsCount: number;
  wordCount: number;
  flags: string[];
}

const EVASIVE_WORDS = [
  "quizás", "tal vez", "no sé", "no me acuerdo", "creo", "posiblemente", 
  "a lo mejor", "es probable", "depende", "supongo", "no estoy seguro",
  "quizas", "talvez", "me parece", "la verdad es que", "si te soy sincero",
  "bueno", "eh", "este", "digamos que", "para ser honesto",
  "sinceramente", "te lo juro por", "como te venía diciendo"
];

export function analyzeVoiceText(text: string): VoiceTextAnalysisResult {
  const flags: string[] = [];
  const lowerText = text.toLowerCase();
  
  // Detectar pausas (representadas como "..." por el engine STT)
  const pauseMatches = lowerText.match(/\.\.\./g);
  const pauseCount = pauseMatches ? pauseMatches.length : 0;
  if (pauseCount > 1) {
    flags.push(`Detectadas ${pauseCount} pausas titubeantes en la respuesta.`);
  }

  // Detectar palabras evasivas
  let evasiveWordsCount = 0;
  for (const word of EVASIVE_WORDS) {
    if (lowerText.includes(word)) {
      evasiveWordsCount++;
    }
  }

  if (evasiveWordsCount > 0) {
    flags.push(`Uso de ${evasiveWordsCount} término(s) evasivo(s) o justificativo(s).`);
  }

  // Detectar sobreexplicación
  const words = text.split(/\s+/).filter(w => w.length > 0);
  const wordCount = words.length;

  if (wordCount > 50) {
    flags.push(`Posible sobreexplicación u ofuscación (Respuesta extensa de ${wordCount} palabras)`);
  }

  return {
    hasPauses: pauseCount > 0,
    pauseCount,
    evasiveWordsCount,
    wordCount,
    flags
  };
}
