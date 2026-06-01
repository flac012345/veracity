import { config } from "../config.js";

// Voz Charlotte - suena natural en español (ElevenLabs multilingual)
// Puedes cambiar este ID por cualquier voz de tu cuenta de ElevenLabs
const VOICE_ID = "XB0fDUnXU5powFXDhCwa";
const MODEL_ID = "eleven_multilingual_v2";

/**
 * Convierte texto a audio usando ElevenLabs y devuelve el buffer MP3.
 */
export async function textToSpeech(text: string): Promise<Buffer | null> {
  if (!config.ELEVENLABS_API_KEY) {
    console.warn("[TTS] ELEVENLABS_API_KEY no configurada. Saltando voz.");
    return null;
  }

  try {
    console.log(`[TTS] Generando audio para: "${text.substring(0, 30)}..."`);
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": config.ELEVENLABS_API_KEY,
          "Content-Type": "application/json",
          "Accept": "audio/mpeg",
        },
        body: JSON.stringify({
          text,
          model_id: MODEL_ID,
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
            style: 0.3,
            use_speaker_boost: true,
          },
        }),
      }
    );

    if (!response.ok) {
      const err = await response.text();
      console.error(`[TTS] ElevenLabs error: ${response.status} - ${err}`);
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();
    console.log(`[TTS] Audio generado exitosamente (${arrayBuffer.byteLength} bytes)`);
    return Buffer.from(arrayBuffer);
  } catch (error: any) {
    console.error("[TTS] Error de red o ejecución:", error.message);
    return null;
  }
}
