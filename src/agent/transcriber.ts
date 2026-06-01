import Groq from "groq-sdk";
import { config } from "../config.js";

const groq = new Groq({ apiKey: config.GROQ_API_KEY });

/**
 * Transcribe un buffer de audio usando Groq Whisper.
 * @param buffer - Buffer del archivo de audio
 * @param mimeType - Tipo MIME del audio
 * @param filename - Nombre del archivo (opcional)
 * @returns Texto transcrito
 */
export async function transcribeAudio(
  buffer: Buffer,
  mimeType: string,
  filename: string = "audio.ogg"
): Promise<string> {
  // 3. Determinar extensión según el MIME type si no se provee un nombre con extensión
  const ext = filename.split('.').pop() || (mimeType.includes("ogg") ? "ogg"
    : mimeType.includes("mp4") || mimeType.includes("m4a") ? "m4a"
      : mimeType.includes("mpeg") || mimeType.includes("mp3") ? "mp3"
        : "ogg");

  // 4. Crear File object y transcribir con Whisper (convertir Buffer a Uint8Array para compatibilidad)
  const file = new File([new Uint8Array(buffer)], `audio.${ext}`, { type: mimeType });

  const transcription = await groq.audio.transcriptions.create({
    file,
    model: "whisper-large-v3-turbo",
    language: "es",
    response_format: "text",
  });

  return (transcription as unknown as string).trim();
}

/**
 * Descarga un audio de Telegram y lo transcribe con Groq Whisper.
 * @param fileId  - ID del archivo en Telegram
 * @param mimeType - Tipo MIME del audio (e.g. "audio/ogg", "audio/mpeg")
 * @returns Texto transcrito
 */
export async function transcribeFromTelegram(
  fileId: string,
  mimeType: string = "audio/ogg"
): Promise<string> {
  // 1. Obtener la ruta del archivo en los servidores de Telegram
  const fileInfoRes = await fetch(
    `https://api.telegram.org/bot${config.TELEGRAM_BOT_TOKEN}/getFile?file_id=${fileId}`
  );
  if (!fileInfoRes.ok) throw new Error("No se pudo obtener info del archivo de Telegram");
  const fileInfo = await fileInfoRes.json();
  const filePath: string = fileInfo.result.file_path;

  // 2. Descargar el audio
  const audioRes = await fetch(
    `https://api.telegram.org/file/bot${config.TELEGRAM_BOT_TOKEN}/${filePath}`
  );
  if (!audioRes.ok) throw new Error("No se pudo descargar el audio de Telegram");
  const arrayBuffer = await audioRes.arrayBuffer();

  return transcribeAudio(Buffer.from(arrayBuffer), mimeType, filePath.split('/').pop());
}
