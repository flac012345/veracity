import express from "express";
import cors from "cors";
import { processUserMessage } from "./agent/loop.js";
import { textToSpeech } from "./agent/tts.js";
import { transcribeAudio } from "./agent/transcriber.js";
import multer from "multer";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { clearHistory } from "./db/memory.js";
import { createServer } from "node:http";
import { Server } from "socket.io";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const upload = multer();
const app = express();
const PORT = 3001;

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.json({ limit: '50mb' })); // Para permitir imágenes base64
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use("/reports", express.static(path.join(__dirname, "public")));


// Endpoint para limpiar el historial y perfiles
app.post("/api/clear", async (req, res) => {
  try {
    console.log("[API Clear] <--- Solicitud de limpieza de historial recibida.");
    clearHistory();
    res.json({ status: "success", message: "Historial de conversación y perfiles limpiados." });
  } catch (error: any) {
    console.error("[API Clear Error]", error);
    res.status(500).json({ error: error.message });
  }
});

// Endpoint para chat de texto
app.post("/api/chat", async (req, res) => {
  const { message, voice } = req.body;
  console.log(`[API Chat] <--- Recibido: "${message}" (Voz: ${voice})`);

  if (!message) {
    return res.status(400).json({ error: "Mensaje no proporcionado" });
  }

  try {
    const agentRes = await processUserMessage(message);
    console.log(`[API Chat] ---> Respuesta generada: "${agentRes.text.substring(0, 50)}..."`);
    let audioUrl = null;

    if (voice) {
      console.log(`[API Chat] Generando TTS para la respuesta...`);
      const audioBuffer = await textToSpeech(agentRes.text);
      if (audioBuffer) {
        audioUrl = `data:audio/mpeg;base64,${audioBuffer.toString("base64")}`;
      } else {
        console.warn(`[API Chat] No se pudo generar el audio, enviando solo texto.`);
      }
    }

    res.json({
      response: agentRes.text,
      audio: audioUrl,
      report: agentRes.publicUrl ? { name: agentRes.fileName, url: agentRes.publicUrl } : null,
      analisis: agentRes.analisis || null
    });
  } catch (error: any) {
    console.error("[API Error]", error);
    res.status(500).json({ error: error.message });
  }
});

// Endpoint para procesar audio (STT + LLM + TTS)
app.post("/api/voice", upload.single("audio"), async (req, res) => {
  console.log(`[API Voice] <--- Archivo de audio recibido: ${req.file?.originalname} (${req.file?.size} bytes)`);
  if (!req.file) {
    return res.status(400).json({ error: "Archivo de audio no proporcionado" });
  }

  try {
    // 1. Transcribir el audio (STT)
    console.log(`[API Voice] Iniciando transcripción con Groq Whisper...`);
    const transcribedText = await transcribeAudio(
      req.file.buffer,
      req.file.mimetype,
      req.file.originalname
    );

    console.log(`[API Voice] Transcripción: "${transcribedText}"`);

    const customContext = req.body.context || "";
    const finalInputPrompt = customContext 
      ? `${customContext}\n\n[TEXTO TRANSCRITO DEL USUARIO]:\n"${transcribedText}"` 
      : transcribedText;

    const imageBase64 = req.body.image || undefined;
    
    // 2. Procesar con el LLM
    const agentRes = await processUserMessage(finalInputPrompt, imageBase64);

    // 3. Convertir respuesta a voz (TTS)
    console.log(`[API Voice] Generando TTS para la respuesta...`);
    const audioBuffer = await textToSpeech(agentRes.text);
    const audioUrl = audioBuffer
      ? `data:audio/mpeg;base64,${audioBuffer.toString("base64")}`
      : null;

    if (!audioUrl) console.warn(`[API Voice] No se pudo generar el audio, enviando solo texto.`);

    res.json({
      transcript: transcribedText,
      response: agentRes.text,
      audio: audioUrl,
      report: agentRes.publicUrl ? { name: agentRes.fileName, url: agentRes.publicUrl } : null,
      analisis: agentRes.analisis || null
    });
  } catch (error: any) {
    console.error("[API Voice Error]", error);
    res.status(500).json({ error: error.message });
  }
});

// Socket.io connection
io.on("connection", (socket) => {
  console.log(`[Socket] Nuevo cliente conectado: ${socket.id}`);

  socket.on("chat_message", async (data) => {
    const { message, voice, image } = data;
    console.log(`[Socket Chat] <--- Recibido: "${message}"`);
    
    try {
      socket.emit("status_update", { status: "Analizando testimonio..." });
      
      const agentRes = await processUserMessage(message, image);
      console.log(`[Socket Chat] ---> Respuesta generada.`);
      
      let audioUrl = null;
      if (voice) {
        socket.emit("status_update", { status: "Sintetizando voz..." });
        const audioBuffer = await textToSpeech(agentRes.text);
        if (audioBuffer) {
          audioUrl = `data:audio/mpeg;base64,${audioBuffer.toString("base64")}`;
        }
      }

      socket.emit("chat_response", {
        response: agentRes.text,
        audio: audioUrl,
        report: agentRes.publicUrl ? { name: agentRes.fileName, url: agentRes.publicUrl } : null,
        analisis: agentRes.analisis || null
      });
      socket.emit("status_update", { status: "Analizador de Veracidad Online" });

    } catch (error: any) {
      console.error("[Socket Error]", error);
      socket.emit("chat_error", { error: error.message });
    }
  });

  socket.on("disconnect", () => {
    console.log(`[Socket] Cliente desconectado: ${socket.id}`);
  });
});

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`[Server] 🚀 Backend de Veracity (HTTP & WS) listo en http://0.0.0.0:${PORT}`);
});
