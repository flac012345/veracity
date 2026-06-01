import { addMessage, getRecentHistory, getLatestSummary, getLatestProfile, saveProfile } from "../db/memory.js";
import { callLLM } from "./llm.js";
import { executeTool } from "./tools.js";
import { checkAndSummarize } from "./summarizer.js";
import { analizarRespuesta, CredibilityAnalysis } from "./credibilityEngine.js";
import { analyzeVoiceText } from "./voiceAnalysis.js";
import { getDefaultProfile } from "./profileEngine.js";

const MAX_ITERATIONS = 3; // Evitar loops infinitos al usar herramientas

function formatHistoryForLLM(historyRows: any[]) {
  return historyRows.map((row) => {
    const msg: any = { role: row.role };
    if (row.content) msg.content = row.content;
    if (row.tool_calls) {
      try {
        msg.tool_calls = typeof row.tool_calls === "string"
          ? JSON.parse(row.tool_calls)
          : row.tool_calls;
      } catch (e) {
        // Fallback
      }
    }
    if (row.tool_call_id) msg.tool_call_id = row.tool_call_id;
    if (row.name) msg.name = row.name;
    return msg;
  });
}

function isGreetingOrShort(text: string): boolean {
  const clean = text.trim().toLowerCase();
  const cleanAlpha = clean.replace(/[¿?¡!.,]/g, "").trim();
  
  if (cleanAlpha.length === 0) return true;
  if (cleanAlpha.length > 30) return false;
  
  const greetings = [
    "hola", "buenas", "buenos dias", "buenas tardes", "buenas noches", 
    "hello", "hi", "hey", "hola bro", "que tal", "como estas", "cómo estás",
    "test", "prueba", "iniciar", "empezar", "saludos", "buen día", "buendia",
    "ok", "okay", "listo", "entendido", "gracias"
  ];
  
  return greetings.some(g => cleanAlpha === g || cleanAlpha.startsWith(g + " ") || cleanAlpha.startsWith(g + ","));
}

export interface AgentResponse {
  text: string;
  publicUrl?: string;
  fileName?: string;
  analisis?: CredibilityAnalysis;
}

export async function processUserMessage(userContent: string, imageBase64?: string): Promise<AgentResponse> {
  console.log(`[Agent] <--- Mensaje de usuario recibido: "${userContent}"`);
  // 1. Guardar mensaje de usuario
  addMessage({ role: "user", content: userContent });

  // 2. Obtener el resumen de conversaciones anteriores (si existe)
  const latestSummary = getLatestSummary();
  const conversationSummary = latestSummary?.content;

  // Atajar saludos o mensajes cortos para evitar falsos reportes y agilizar respuestas
  if (isGreetingOrShort(userContent)) {
    console.log(`[Agent] Mensaje detectado como saludo o corto. Saltando análisis conductual.`);
    const rawHistory = getRecentHistory(20);
    const messages = formatHistoryForLLM(rawHistory);
    
    const greetingContext = `EL USUARIO ESTÁ SALUDANDO O ENVIANDO UN MENSAJE CORTO DE CORTESÍA/INICIALIZACIÓN.
NO realices ningún análisis conductual ni de credibilidad en este momento.
NO utilices ninguna herramienta ni intentes generar reportes de credibilidad bajo ningún concepto.
Responde con un saludo profesional, frío e inteligente de VERACITY, invitando al usuario a presentar su testimonio o declaración para comenzar la auditoría forense.`;

    const responseMsg = await callLLM(messages, false, conversationSummary, greetingContext, true);
    
    if (responseMsg.content) {
      addMessage({ role: "assistant", content: responseMsg.content });
      return {
        text: responseMsg.content
      };
    }
  }

  let iteration = 0;
  let reportPublicUrl: string | undefined;
  let reportFileName: string | undefined;
  let analysisResult: CredibilityAnalysis | undefined;

  while (iteration < MAX_ITERATIONS) {
    iteration++;
    // 3. Traer el historial reciente (últimos 20 mensajes) - Optimizado para velocidad V3
    const rawHistory = getRecentHistory(20);
    const messages = formatHistoryForLLM(rawHistory);

    // [NUEVO] Ejecutar motor de credibilidad V3 en la primera iteración
    if (iteration === 1) {
      console.log(`[Agent] Iniciando análisis de credibilidad V3...`);
      // Construir historial simple
      const historyString = rawHistory.map(m => `${m.role}: ${m.content}`).join("\n");
      
      // Obtener perfil previo
      const previousProfile = getLatestProfile() || getDefaultProfile();

      analysisResult = await analizarRespuesta(userContent, historyString, previousProfile, imageBase64);
      
      // Aplicar análisis heurístico de voz/texto
      const voiceAnalysis = analyzeVoiceText(userContent);
      if (voiceAnalysis.flags.length > 0) {
        analysisResult.flags.push(...voiceAnalysis.flags);
      }
      
      // Guardar el nuevo perfil extraído
      if (analysisResult.behavioralProfile) {
        saveProfile(analysisResult.behavioralProfile);
      }

      console.log(`[Agent] Score V3: ${analysisResult.score} (${analysisResult.risk}) - Modo: ${analysisResult.strategyMode}`);
    }

    // 4. Llamar al LLM con el historial + resumen de contexto anterior + Análisis Estratégico
    console.log(`[Agent] Iteración ${iteration} - Llamando al LLM (con ${messages.length} mensajes en el historial)...`);
    
    const analysisContext = (iteration === 1 && analysisResult)
      ? `MODO DE INTERROGATORIO: ${analysisResult.strategyMode}
ANÁLISIS CONDUCTUAL: ${analysisResult.analysis}
INSIGHTS: ${analysisResult.insights.join(", ")}

⚠️ INSTRUCCIÓN OBLIGATORIA: Tienes un análisis forense completo disponible. DEBES invocar la herramienta 'generate_report' en esta respuesta para generar el reporte PDF con los hallazgos. Usa el score: ${analysisResult.score}, risk: "${analysisResult.risk}" y confidence: ${analysisResult.confidence} del análisis ya calculado. No omitas este paso bajo ninguna circunstancia.`
      : undefined;

    const responseMsg = await callLLM(messages, false, conversationSummary, analysisContext);
    console.log(`[Agent] Iteración ${iteration} - Respuesta LLM recibida:`, responseMsg.content ? `"${responseMsg.content.substring(0, 50)}..."` : "Sin contenido", responseMsg.tool_calls ? `(${responseMsg.tool_calls.length} herramientas)` : "");

    // 5. Si el modelo devuelve tool_calls, ejecutamos herramientas
    if (responseMsg.tool_calls && responseMsg.tool_calls.length > 0) {
      addMessage({
        role: "assistant",
        content: responseMsg.content || null,
        tool_calls: responseMsg.tool_calls
      });

      for (const toolCall of responseMsg.tool_calls) {
        const functionName = toolCall.function.name;
        const functionArgs = toolCall.function.arguments;

        console.log(`[Agent] Ejecutando herramienta: ${functionName} con args: ${functionArgs}`);
        const toolResult = await executeTool(functionName, functionArgs);

        // Si es el reporte, guardamos la ruta para el bot
        if (functionName === "generate_report") {
          try {
            const res = JSON.parse(toolResult);
            if (res.public_url) {
              reportPublicUrl = res.public_url;
              reportFileName = res.file_name;
            }
          } catch (e) { }
        }

        addMessage({
          role: "tool",
          tool_call_id: toolCall.id,
          name: functionName,
          content: toolResult
        });
      }
      continue;
    }

    // 6. Respuesta final
    if (responseMsg.content) {
      addMessage({ role: "assistant", content: responseMsg.content });

      // 7. Disparar summarizer en segundo plano (no bloquea la respuesta)
      checkAndSummarize().catch(err =>
        console.error("[Memory] Error en summarizer:", err)
      );

      return {
        text: responseMsg.content,
        publicUrl: reportPublicUrl,
        fileName: reportFileName,
        analisis: analysisResult // [NUEVO] Devolver análisis
      };
    }

    break;
  }

  return { text: "Perdón, tuve un problema procesando la solicitud y alcancé el límite de iteraciones." };
}
