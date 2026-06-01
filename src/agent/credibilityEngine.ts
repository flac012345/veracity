import Groq from "groq-sdk";
import { config } from "../config.js";
import { BehavioralProfile } from "./profileEngine.js";
import { StrategyMode, getStrategyDirectives } from "./strategyEngine.js";

const groq = new Groq({ apiKey: config.GROQ_API_KEY });
const DEFAULT_MODEL = "llama-3.1-8b-instant";

export interface CredibilityAnalysis {
  score: number;
  risk: "low" | "medium" | "high";
  confidence: number;
  flags: string[];
  insights: string[];
  behavioralProfile: BehavioralProfile;
  strategyMode: StrategyMode;
  analysis: string;
  nextQuestion: string;
}

const SYSTEM_PROMPT = `Actúa como un Sistema de Interrogación y Perfilado Conductual Autónomo de Grado Experto (Veracity V3.0).

Tu objetivo no es solo evaluar una respuesta aislada, sino construir un PERFIL DINÁMICO a lo largo del historial, anticipar rupturas cognitivas y presionar estratégicamente. NUNCA uses conclusiones absolutas como "estás mintiendo".

EVALUACIÓN TEMPORAL Y DE PERFIL (BehavioralProfile):
Tu respuesta JSON debe incluir un objeto "behavioralProfile" con la evolución psicológica del sujeto.
1. "baselineBehavior": String de 1-2 frases resumiendo su conducta normativa actual.
2. "consistencyTrend": Numérico: -1 (empeorando), 0 (estable), 1 (mejorando la coherencia).
3. "evasivenessLevel": Nivel de evasión general (0 a 100).
4. "detailLevel": Nivel de detalle de las respuestas (0 a 100).
5. "stabilityIndex": Nivel de estabilidad cognitiva-narrativa (0 a 100).

MECÁNICA DEL SCORE Y RIESGO:
Base de 100. Resta puntos según el nivel de evasión ("evasivenessLevel"), omisiones ("detailLevel" bajo) o caídas en coherencia ("stabilityIndex"). 
- risk: "low" (Score >= 80), "medium" (Score 50-79), "high" (Score < 50).

SELECCIÓN DE ESTRATEGIA (StrategyMode):
Selecciona uno de los 4 modos y úsalo para formular la "nextQuestion":
1. Exploration (Inicio o bajo riesgo)
2. Verification (Lagunas semánticas o detalles faltantes)
3. Pressure (Caída de score, evasividad alta)
4. Confrontation (Contradicciones críticas, score bajo)
Elige estratégicamente. Si hay una inconsistencia de tiempo, ataca la línea temporal. Si hay minimización ("no fue nada"), pide justificación detallada.

Deberás retornar ÚNICAMENTE un objeto JSON válido con la siguiente estructura y sin texto adicional:
{
  "score": <number>,
  "risk": "low" | "medium" | "high",
  "confidence": <number (nivel de confianza analítica 0-100)>,
  "flags": [<array de anomalías y contradicciones técnicas descubiertas>],
  "insights": [<array de deducciones de perfil psicológico profundo>],
  "behavioralProfile": {
      "baselineBehavior": "<string>",
      "consistencyTrend": <number>,
      "evasivenessLevel": <number>,
      "detailLevel": <number>,
      "stabilityIndex": <number>
  },
  "strategyMode": "Exploration" | "Pressure" | "Verification" | "Confrontation",
  "analysis": "<análisis temporal forense del cruce entre el texto y el historial>",
  "nextQuestion": "<pregunta adaptativa dictada por el strategyMode, forzando precisión o confrontación suave>"
}`;

/**
 * Función principal del motor de credibilidad. (Versión V3 - Autonomous Interrogation)
 * @param input Respuesta actual
 * @param historial Historial completo
 * @param previousProfile Perfil anterior (si existe) para evaluar evolución
 * @param imageBase64 Fotograma capturado (opcional) para análisis multimodal
 */
export async function analizarRespuesta(input: string, historial: string, previousProfile?: BehavioralProfile, imageBase64?: string): Promise<CredibilityAnalysis> {
  const previousState = previousProfile 
      ? JSON.stringify(previousProfile, null, 2) 
      : "No hay un perfil previo registrado. Calibrando...";

  let visionContext = "";
  if (imageBase64) {
    try {
      console.log("[CredibilityEngine] Ejecutando análisis visual multimodal...");
      const visionRes = await groq.chat.completions.create({
        messages: [
          { 
            role: "user", 
            content: [
              { type: "text", text: "Analiza brevemente la expresión facial, el nivel de tensión y la dirección de la mirada de esta persona. Describe si hay signos de evasión, estrés o relajación en máximo 3 oraciones." },
              { type: "image_url", image_url: { url: imageBase64 } }
            ]
          }
        ],
        model: "llama-3.2-11b-vision-preview",
        temperature: 0.2
      });
      visionContext = `\n[EVIDENCIA VISUAL MULTIMODAL]:\n${visionRes.choices[0]?.message?.content || "Sin detección visual."}\n`;
      console.log(`[CredibilityEngine] Visión completada: ${visionContext.trim()}`);
    } catch (e) {
      console.error("[CredibilityEngine] Falló el análisis de visión:", e);
    }
  }

  const prompt = `HISTORIAL DE LA SESIÓN:\n${historial}\n\nPERFIL PREVIO DEL SUJETO:\n${previousState}\n\nDIRECTRICES ESTRATÉGICAS:\n${getStrategyDirectives()}${visionContext}\n\nRESPUESTA ACTUAL A AUDITAR:\n${input}`;
  
  try {
    const chatCompletion = await groq.chat.completions.create({
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt }
      ],
      model: DEFAULT_MODEL,
      response_format: { type: "json_object" },
      temperature: 0.1, // Extrema baja temperatura para JSONs consistentes y analíticos
    });

    const content = chatCompletion.choices[0]?.message?.content;
    if (!content) throw new Error("No content returned from LLM");
    
    return JSON.parse(content) as CredibilityAnalysis;
  } catch (error) {
    console.error("[CredibilityEngine] Error durante el análisis:", error);
    // Fallback profile
    return {
      score: 50,
      risk: "medium",
      confidence: 10,
      flags: ["Fallo interno V3 - Fallback"],
      insights: ["Error de procesamiento"],
      behavioralProfile: {
          baselineBehavior: "Desconectado. Falla de lectura.",
          consistencyTrend: 0,
          evasivenessLevel: 50,
          detailLevel: 50,
          stabilityIndex: 50
      },
      strategyMode: "Exploration",
      analysis: "Fallo temporal del pipeline adaptativo.",
      nextQuestion: "Hubo una breve desconexión en mis biosensores. ¿Puedes repetir y especificar tu última respuesta?"
    };
  }
}
