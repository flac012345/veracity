import { callLLMForSummary } from "./llm.js";
import {
  getLatestSummary,
  saveSummary,
  getLastMessageId,
  getMessagesBetween,
  MessageRow
} from "../db/memory.js";

// Genera un resumen nuevo cuando hay 30+ mensajes sin resumir
const SUMMARY_THRESHOLD = 30;
// Cuántos mensajes recientes dejar fuera del resumen (para no resumir lo recién dicho)
const KEEP_RECENT = 15;

/**
 * Revisa si hay suficientes mensajes nuevos para generar un resumen.
 * Si los hay, llama al LLM y guarda el resumen en la base de datos.
 */
export async function checkAndSummarize(): Promise<void> {
  try {
    const latestSummary = getLatestSummary();
    const lastSummarizedId = latestSummary?.last_message_id ?? 0;
    const lastMessageId = getLastMessageId();

    if (!lastMessageId) return;

    const newMessageCount = lastMessageId - lastSummarizedId;
    if (newMessageCount < SUMMARY_THRESHOLD) return;

    // Resumir todo excepto los últimos KEEP_RECENT mensajes
    const targetLastId = lastMessageId - KEEP_RECENT;
    if (targetLastId <= lastSummarizedId) return;

    const messagesToSummarize = getMessagesBetween(lastSummarizedId, targetLastId);
    if (messagesToSummarize.length === 0) return;

    // Solo incluir mensajes de usuario y asistente (ignorar tool calls)
    const conversationText = messagesToSummarize
      .filter((m: MessageRow) => m.content && (m.role === "user" || m.role === "assistant"))
      .map((m: MessageRow) => `${m.role === "user" ? "Usuario" : "Veracity"}: ${m.content}`)
      .join("\n");

    if (!conversationText.trim()) return;

    const prompt = [
      latestSummary ? `Resumen previo:\n${latestSummary.content}\n\n` : "",
      `Nueva conversación a resumir:\n${conversationText}\n\n`,
      `Crea un resumen conciso y actualizado de toda la conversación (incluyendo el resumen previo si existe). `,
      `Incluye: temas tratados, información importante del usuario, patrones de comportamiento relevantes para un detector de mentiras. `,
      `Máximo 300 palabras.`
    ].join("");

    const newSummary = await callLLMForSummary(prompt);

    if (newSummary.trim()) {
      saveSummary(newSummary, targetLastId);
      console.log(`[Memory] ✅ Resumen automático generado (hasta mensaje ID ${targetLastId})`);
    }
  } catch (err: any) {
    console.error("[Memory] Error en checkAndSummarize:", err.message);
  }
}
