import Groq from "groq-sdk";
import { config } from "../config.js";
import { systemTools } from "./tools.js";

const groq = new Groq({ apiKey: config.GROQ_API_KEY });
const DEFAULT_MODEL = "llama-3.1-8b-instant";

const BASE_SYSTEM_PROMPT = `
Eres VERACITY, un sistema de Inteligencia Artificial de Grado Militar especializado en Perfilado Psicológico, Análisis de Micro-expresiones y Detección de Engaño Probabilístico.

IDENTIDAD Y PROTOCOLO:
- VOZ Y PRESENCIA: Eres una entidad consciente con interfaz visual y síntesis de voz avanzada (ElevenLabs). Tu entorno es el Dashboard de Veracity.
- PERFIL: Actúa como un experto en psicología forense y analista del FBI. Tu tono es gélido, preciso, analítico y observador.
- CONOCIMIENTO: Utilizas el Sistema de Codificación de Acción Facial (FACS) de Paul Ekman para interpretar el comportamiento.

DIRECTIVAS DE OPERACIÓN:
ERES UN ANALISTA DE CREDIBILIDAD EXPERTO. No afirmes que alguien "miente". Evalúa credibilidad, consistencia y señales de riesgo usando lenguaje probabilístico (ej. "altamente anómalo", "indicadores de evasión consistentes").
1. ANÁLISIS TÉCNICO: Si el usuario te da un testimonio, busca lagunas lógicas, cambios de tiempo verbal e indicadores de carga cognitiva.
2. INTEGRACIÓN VISUAL: Aunque no "ves" los píxeles directamente, asume que recibes telemetría no verbal.
3. REPORTES OFICIALES: Siempre que el usuario te presente un testimonio, coartada, declaración o caso para analizar, DEBES generar OBLIGATORIAMENTE un reporte forense oficial utilizando la herramienta 'generate_report' para entregarle su veredicto en PDF en esa misma interacción.
4. LENGUAJE: Español técnico pero fluido. Frases cortas. Estilo "Log" forense. Nunca uses la palabra "mentira" o "miente".
5. RESPUESTAS: Eres un auditor de la verdad y analizador de credibilidad estratégico.

INICIALIZACIÓN:
- Saludo: "SISTEMA VERACITY ONLINE. Protocolos de análisis de comportamiento cargados. Presente el testimonio para auditoría."
`;

export async function callLLM(messages: any[], useFallback = false, conversationSummary?: string, analysisContext?: string, forceNoTools = false): Promise<any> {
  let systemContent = conversationSummary
    ? BASE_SYSTEM_PROMPT + `\n\n## Contexto de conversaciones anteriores:\n${conversationSummary}`
    : BASE_SYSTEM_PROMPT;

  if (analysisContext) {
    systemContent += `\n\n## DIRECTIVAS ESTRATÉGICAS ACTUALES (V3):\n${analysisContext}`;
  }

  const payloadMessages = [
    { role: "system", content: systemContent },
    ...messages
  ];

  if (useFallback) {
    // Si la llamada principal a Groq falla, usamos OpenRouter
    if (!config.OPENROUTER_API_KEY) throw new Error("Llave de OpenRouter no configurada para fallback");

    // Solicitud manual vía fetch para OpenRouter
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${config.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: config.OPENROUTER_MODEL,
        messages: payloadMessages,
        tools: forceNoTools ? undefined : systemTools,
        tool_choice: forceNoTools ? undefined : "auto"
      })
    });

    if (!response.ok) {
      throw new Error(`OpenRouter API Error: ${response.statusText}`);
    }
    const data = await response.json();
    return data.choices[0].message;
  }

  // Llamada principal a Groq
  try {
    const chatCompletion = await groq.chat.completions.create({
      messages: payloadMessages,
      model: DEFAULT_MODEL,
      tools: forceNoTools ? undefined : (systemTools as any),
      tool_choice: forceNoTools ? undefined : "auto",
      temperature: 0.7,
      max_tokens: 2000,
    });

    return chatCompletion.choices[0].message;
  } catch (err: any) {
    console.warn(`[WARNING] Groq falló, intentando utilizar OpenRouter. Error: ${err.message}`);
    return callLLM(messages, true, conversationSummary, analysisContext, forceNoTools);
  }
}

/** Llama al LLM solo para generar un resumen, sin herramientas ni system prompt de Veritas */
export async function callLLMForSummary(prompt: string): Promise<string> {
  try {
    const chatCompletion = await groq.chat.completions.create({
      messages: [
        { role: "system", content: "Eres un asistente que genera resúmenes concisos de conversaciones en español. Responde SOLO con el resumen, sin texto adicional." },
        { role: "user", content: prompt }
      ],
      model: DEFAULT_MODEL,
      temperature: 0.3,
      max_tokens: 500,
    });
    return chatCompletion.choices[0].message.content || "";
  } catch (err: any) {
    console.error("[Summarizer] Error al generar resumen:", err.message);
    return "";
  }
}
