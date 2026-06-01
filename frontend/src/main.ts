import { io } from "socket.io-client";
import { VisualAnalyzer } from './vision';

const chatForm = document.getElementById('chat-form') as HTMLFormElement;
const chatInput = document.getElementById('chat-input') as HTMLInputElement;
const messagesBox = document.getElementById('messages-box') as HTMLDivElement;
const veracityEye = document.getElementById('veracity-eye') as HTMLDivElement;
const statusText = document.getElementById('status-text') as HTMLDivElement;
const micBtn = document.getElementById('mic-btn') as HTMLButtonElement;
const visualizer = document.getElementById('visualizer-container') as HTMLDivElement;
const visionToggle = document.getElementById('vision-toggle') as HTMLButtonElement;
const demoToggle = document.getElementById('demo-toggle') as HTMLButtonElement;
const voiceToggle = document.getElementById('voice-toggle') as HTMLButtonElement;
const clearBtn = document.getElementById('clear-btn') as HTMLButtonElement;
const scannerContainer = document.getElementById('scanner-container') as HTMLDivElement;
const webcamElement = document.getElementById('webcam') as HTMLVideoElement;
const canvasElement = document.getElementById('output_canvas') as HTMLCanvasElement;
const eyeOrbit = document.getElementById('eye-orbit') as HTMLDivElement;
const truthProbability = document.getElementById('truth-probability') as HTMLDivElement;
const barTruth = document.getElementById('bar-truth') as HTMLDivElement;
const rppgBpm = document.getElementById('rppg-bpm') as HTMLDivElement;
const rppgStatus = document.getElementById('rppg-status') as HTMLDivElement;
const rppgPolyline = document.getElementById('pulse-polyline') as unknown as SVGPolylineElement;

// ─────────────────────────────────────────────
// SFX GENERATOR (Web Audio API)
// ─────────────────────────────────────────────
const sfxCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
const SFX = {
  beep: () => {
    if (sfxCtx.state === 'suspended') sfxCtx.resume();
    const osc = sfxCtx.createOscillator();
    const gain = sfxCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, sfxCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(440, sfxCtx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.1, sfxCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, sfxCtx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(sfxCtx.destination);
    osc.start();
    osc.stop(sfxCtx.currentTime + 0.1);
  },
  alert: () => {
    if (sfxCtx.state === 'suspended') sfxCtx.resume();
    const osc = sfxCtx.createOscillator();
    const gain = sfxCtx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(300, sfxCtx.currentTime);
    osc.frequency.setValueAtTime(400, sfxCtx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.05, sfxCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, sfxCtx.currentTime + 0.2);
    osc.connect(gain);
    gain.connect(sfxCtx.destination);
    osc.start();
    osc.stop(sfxCtx.currentTime + 0.2);
  },
  error: () => {
    if (sfxCtx.state === 'suspended') sfxCtx.resume();
    const osc = sfxCtx.createOscillator();
    const gain = sfxCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, sfxCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, sfxCtx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.1, sfxCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, sfxCtx.currentTime + 0.3);
    osc.connect(gain);
    gain.connect(sfxCtx.destination);
    osc.start();
    osc.stop(sfxCtx.currentTime + 0.3);
  }
};

// ECG Graph logic
let ecgPhase = 0;
let lastEcgTime = performance.now();
const MAX_ECG_POINTS = 50;
let ecgData: number[] = Array(MAX_ECG_POINTS).fill(10);

function updatePulseGraph(bpm: number) {
  const now = performance.now();
  const dt = (now - lastEcgTime) / 1000;
  lastEcgTime = now;

  ecgPhase += (bpm / 60) * dt;
  if (ecgPhase > 1) {
    ecgPhase -= Math.floor(ecgPhase);
  }

  let y = 10;
  if (ecgPhase > 0.0 && ecgPhase < 0.1) {
    y = 10 - Math.sin((ecgPhase / 0.1) * Math.PI) * 2;
  } else if (ecgPhase > 0.15 && ecgPhase < 0.2) {
    y = 13;
  } else if (ecgPhase >= 0.2 && ecgPhase < 0.25) {
    y = 2;
  } else if (ecgPhase >= 0.25 && ecgPhase < 0.3) {
    y = 14;
  } else if (ecgPhase > 0.4 && ecgPhase < 0.6) {
    y = 10 - Math.sin(((ecgPhase - 0.4) / 0.2) * Math.PI) * 3;
  } else {
    y = 10 + (Math.random() * 0.5 - 0.25);
  }

  ecgData.push(y);
  if (ecgData.length > MAX_ECG_POINTS) ecgData.shift();

  if (rppgPolyline) {
    const points = ecgData.map((v, i) => `${(i / (MAX_ECG_POINTS - 1)) * 100},${v.toFixed(1)}`).join(' ');
    rppgPolyline.setAttribute('points', points);
  }
}

// Visual Analyzer se importó arriba
const visualAnalyzer = new VisualAnalyzer(webcamElement, canvasElement, (data) => {
  // Actualizar HUD
  if (truthProbability) truthProbability.textContent = `${Math.round(data.veracity)}%`;
  if (barTruth) {
    barTruth.style.width = `${data.veracity}%`;
    barTruth.style.background = data.veracity < 50 ? 'var(--warning-color)' : 'var(--accent-color)';
  }

  document.getElementById("bar-gaze")!.style.width = `${Math.min(data.gaze, 100)}%`;
  document.getElementById("bar-stress")!.style.width = `${Math.min(data.stress, 100)}%`;
  document.getElementById("bar-blink")!.style.width = `${Math.min(data.blink, 100)}%`;

  const alertBox = document.getElementById("alert-box")!;
  alertBox.textContent = data.alert;

  if (data.veracity < 50) {
    alertBox.classList.add('critical');
    scannerContainer.style.borderColor = 'var(--warning-color)';
  } else {
    alertBox.classList.remove('critical');
    scannerContainer.style.borderColor = 'var(--accent-color)';
  }

  // Update rPPG Widget
  if (rppgBpm && rppgStatus && rppgPolyline && data.rppgHR) {
    rppgBpm.textContent = `${Math.round(data.rppgHR)} BPM`;
    if (data.rppgHR > 90) {
      rppgStatus.textContent = 'TAQUICARDIA - ESTRÉS';
      rppgStatus.classList.add('high-hr');
      rppgStatus.classList.remove('standby');
      rppgPolyline.classList.add('high-hr');
    } else {
      rppgStatus.textContent = 'RITMO ESTABLE';
      rppgStatus.classList.remove('high-hr');
      rppgStatus.classList.remove('standby');
      rppgPolyline.classList.remove('high-hr');
    }

    updatePulseGraph(data.rppgHR);
  }
});
let isScannerActive = false;
let isVoiceEnabled = true;

const API_HOST = window.location.hostname || 'localhost';
const API_VOICE_URL = `http://${API_HOST}:3001/api/voice`;
const API_CLEAR_URL = `http://${API_HOST}:3001/api/clear`;

// Socket.io Connection
const socket = io(`http://${API_HOST}:3001`);

socket.on("status_update", (data: { status: string }) => {
  setThinking(true, data.status);
});

socket.on("chat_response", async (data: any) => {
  setThinking(false);
  if (data.response) addMessage(data.response, 'bot');
  if (data.analisis) updateHUDWithAnalysis(data.analisis);
  if (data.report) addReportButton(data.report.url, data.report.name);
  if (data.audio) await playAudio(data.audio);
});

socket.on("chat_error", (data: { error: string }) => {
  setThinking(false);
  SFX.error();
  addMessage(`Error: ${data.error}`, 'bot');
});

let mediaRecorder: MediaRecorder | null = null;
let audioChunks: Blob[] = [];
let isRecording = false;

// ─────────────────────────────────────────────
//  VOICE MONITOR — Web Audio API (real-time)
// ─────────────────────────────────────────────
class VoiceMonitor {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private stream: MediaStream | null = null;
  private rafId: number | null = null;
  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(0) as Uint8Array<ArrayBuffer>;

  // Accumulated metrics
  private pitchSamples: number[] = [];
  private volSamples: number[] = [];
  private silenceFrames = 0;
  private pauseCount = 0;
  private totalFrames = 0;
  private isSpeaking = false;

  private mediaRecorder: MediaRecorder | null = null;
  private voiceChunks: Blob[] = [];

  // DOM
  private dot = document.getElementById('voice-indicator-dot')!;
  private label = document.getElementById('voice-status-label')!;
  private volBar = document.getElementById('voice-vol-bar') as HTMLElement;
  private pitchBar = document.getElementById('voice-pitch-bar') as HTMLElement;
  private veredictoBtn = document.getElementById('veredicto-btn') as HTMLButtonElement;

  public isActive = false;

  async start() {
    console.log('[VoiceMonitor] Iniciando captura en tiempo real...');
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.audioCtx = new AudioContext();
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    this.source = this.audioCtx.createMediaStreamSource(this.stream);
    this.source.connect(this.analyser);

    // Reset accumulators
    this.pitchSamples = [];
    this.volSamples = [];
    this.silenceFrames = 0;
    this.pauseCount = 0;
    this.totalFrames = 0;
    this.isSpeaking = false;
    this.isActive = true;

    this.label.textContent = 'ESCUCHANDO';
    console.log('[VoiceMonitor] Monitor de voz activo.');

    // Iniciar grabación de audio real
    this.voiceChunks = [];
    this.mediaRecorder = new MediaRecorder(this.stream);
    this.mediaRecorder.ondataavailable = (e) => {
      this.voiceChunks.push(e.data);
    };
    this.mediaRecorder.start();

    this.loop();
  }

  stop(): Promise<Blob | null> {
    this.isActive = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);

    return new Promise((resolve) => {
      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.onstop = () => {
          const blob = new Blob(this.voiceChunks, { type: 'audio/webm' });
          resolve(blob);
          this.cleanup();
        };
        this.mediaRecorder.stop();
      } else {
        resolve(null);
        this.cleanup();
      }
    });
  }

  private cleanup() {
    this.stream?.getTracks().forEach(t => t.stop());
    this.source?.disconnect();
    this.audioCtx?.close();
    this.audioCtx = null;
    this.label.textContent = 'STANDBY';
    this.dot.className = 'voice-dot stable';
    this.volBar.style.width = '0%';
    this.pitchBar.style.width = '0%';
  }

  private loop() {
    if (!this.isActive || !this.analyser) return;
    this.analyser.getByteFrequencyData(this.freqData);

    // Volume (RMS)
    let sum = 0;
    for (let i = 0; i < this.freqData.length; i++) sum += this.freqData[i] ** 2;
    const rms = Math.sqrt(sum / this.freqData.length);
    const volPct = Math.min((rms / 128) * 100, 100);

    // Dominant frequency (pitch proxy)
    let maxVal = 0, maxIdx = 0;
    for (let i = 0; i < this.freqData.length; i++) {
      if (this.freqData[i] > maxVal) { maxVal = this.freqData[i]; maxIdx = i; }
    }
    const sampleRate = this.audioCtx!.sampleRate;
    const hz = (maxIdx * sampleRate) / (this.analyser!.fftSize);
    const pitchPct = Math.min((hz / 600) * 100, 100);

    // Update bars
    this.volBar.style.width = `${volPct}%`;
    this.pitchBar.style.width = `${pitchPct}%`;
    this.volBar.style.background = volPct > 70 ? 'var(--warning-color)' : 'var(--accent-color)';

    // Accumulate
    this.totalFrames++;
    if (volPct > 5) {
      this.pitchSamples.push(hz);
      this.volSamples.push(rms);
      if (!this.isSpeaking) this.isSpeaking = true;
      this.silenceFrames = 0;
    } else {
      this.silenceFrames++;
      if (this.isSpeaking && this.silenceFrames > 15) {
        this.pauseCount++;
        this.isSpeaking = false;
      }
    }

    // Update indicator
    const tension = volPct > 70 || (hz > 300 && volPct > 30) ? 'critical'
      : volPct > 30 ? 'warning' : 'stable';
    this.dot.className = `voice-dot ${tension}`;
    this.label.textContent = tension === 'critical' ? 'TENSIÓN ALTA'
      : tension === 'warning' ? 'HABLANDO'
        : this.isSpeaking ? 'HABLANDO' : 'ESCUCHANDO';

    // Enable veredicto when we have data
    if (this.pitchSamples.length > 10) this.veredictoBtn.disabled = false;

    this.rafId = requestAnimationFrame(() => this.loop());
  }

  getMetrics() {
    const avgHz = this.pitchSamples.length
      ? this.pitchSamples.reduce((a, b) => a + b, 0) / this.pitchSamples.length : 0;
    const avgVol = this.volSamples.length
      ? this.volSamples.reduce((a, b) => a + b, 0) / this.volSamples.length : 0;
    const maxHz = this.pitchSamples.length ? Math.max(...this.pitchSamples) : 0;
    const variation = maxHz - (this.pitchSamples.length ? Math.min(...this.pitchSamples) : 0);
    const duration = Math.round((this.totalFrames / 60));
    return { avgHzRounded: Math.round(avgHz), avgVol: Math.round(avgVol), variation: Math.round(variation), pauseCount: this.pauseCount, duration };
  }
}

const voiceMonitor = new VoiceMonitor();
const listenBtn = document.getElementById('listen-btn') as HTMLButtonElement;
const veredictoBtn = document.getElementById('veredicto-btn') as HTMLButtonElement;

listenBtn.addEventListener('click', async () => {
  if (!voiceMonitor.isActive) {
    try {
      SFX.beep();
      await voiceMonitor.start();
      listenBtn.textContent = '⏹ DETENER';
      listenBtn.classList.add('listening');
      veredictoBtn.disabled = true;
    } catch (e) {
      alert('No se pudo acceder al micrófono.');
    }
  } else {
    SFX.beep();
    await voiceMonitor.stop();
    listenBtn.textContent = '🎙 ESCUCHA';
    listenBtn.classList.remove('listening');
  }
});

veredictoBtn.addEventListener('click', async () => {
  SFX.alert();
  const m = voiceMonitor.getMetrics();
  const audioBlob = await voiceMonitor.stop();

  listenBtn.textContent = '🎙 ESCUCHA';
  listenBtn.classList.remove('listening');
  veredictoBtn.disabled = true;

  const msgContext = `[MÉTRICAS ACÚSTICAS COMPLEMENTARIAS AL AUDIO ENVIADO]\n` +
    `• Frecuencia promedio: ${m.avgHzRounded} Hz\n` +
    `• Variación de tono: ${m.variation} Hz\n` +
    `• Pausas detectadas: ${m.pauseCount}\n` +
    `• Intensidad vocal promedio: ${m.avgVol}/128\n` +
    `• Duración del análisis: ~${m.duration}s\n\n` +
    `Analiza todo lo dicho y toma en cuenta estrechamente estas métricas para el Behavior Profile.`;

  addMessage('[GENERANDO VEREDICTO DE LA SESIÓN VOCAL]', 'user');
  setThinking(true); // Activamos rotación de fases de análisis forense

  if (audioBlob) {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'voice_input.webm');
    formData.append('context', msgContext);

    const snapshot = visualAnalyzer.captureSnapshot();
    if (snapshot) {
      formData.append('image', snapshot);
      console.log('[Frontend] Fotograma multimodal adjuntado.');
    }

    try {
      const response = await fetch(API_VOICE_URL, {
        method: 'POST',
        body: formData
      });
      const data = await response.json();

      if (data.transcript) addMessage(`(Transcripción): "${data.transcript}"`, 'user');
      if (data.response) addMessage(data.response, 'bot');

      if (data.analisis) {
        updateHUDWithAnalysis(data.analisis);
      }

      if (data.report) addReportButton(data.report.url, data.report.name);
      if (data.audio) await playAudio(data.audio);
    } catch (e) {
      SFX.error();
      addMessage('Error al procesar el veredicto de voz.', 'bot');
    } finally {
      setThinking(false);
    }
  } else {
    addMessage('No se pudo recuperar el audio.', 'bot');
    setThinking(false);
  }
});


function addMessage(text: string, role: 'user' | 'bot') {
  console.log(`[Frontend] Agregando mensaje (${role}):`, text.substring(0, 30) + (text.length > 30 ? '...' : ''));
  const msgDiv = document.createElement('div');
  msgDiv.className = `message ${role}`;

  if (role === 'bot') {
    // @ts-ignore - Verificamos si marked está disponible
    if (typeof marked !== 'undefined' && marked.parse) {
      // @ts-ignore
      msgDiv.innerHTML = marked.parse(text);
    } else {
      console.warn('[Frontend] marked.js no está cargado. Renderizando como texto plano.');
      msgDiv.textContent = text;
      msgDiv.style.whiteSpace = 'pre-wrap';
    }
  } else {
    msgDiv.textContent = text;
  }

  messagesBox.appendChild(msgDiv);
  messagesBox.scrollTop = messagesBox.scrollHeight;
}

let thinkingInterval: number | null = null;
const statusPhases = [
  'Inicializando protocolos biométricos...',
  'Procesando telemetría de voz...',
  'Transcribiendo testimonio forense...',
  'Analizando inconsistencias cognitivas...',
  'Evaluando perfil de estrés (rPPG)...',
  'Cruzando base de datos conductual...',
  'Generando reporte de veracidad...',
  'Sintetizando respuesta oficial...'
];

function setThinking(isThinking: boolean, textOverride?: string) {
  if (isThinking) {
    veracityEye.classList.add('thinking');
    statusText.textContent = textOverride || statusPhases[0];

    let phase = 0;
    if (thinkingInterval) clearInterval(thinkingInterval);

    thinkingInterval = setInterval(() => {
      phase = (phase + 1) % statusPhases.length;
      if (!textOverride) {
        statusText.textContent = statusPhases[phase];
      }
    }, 2500) as unknown as number;

  } else {
    veracityEye.classList.remove('thinking');
    if (thinkingInterval) clearInterval(thinkingInterval);
    thinkingInterval = null;
    statusText.textContent = 'Analizador de Veracidad Online';
  }
}

async function playAudio(base64: string) {
  const audio = new Audio(base64);
  statusText.textContent = 'Veracity está hablando...';
  await audio.play();
  audio.onended = () => {
    statusText.textContent = 'Analizador de Veracidad Online';
  };
}

// Lógica de Visión
visionToggle.addEventListener('click', async () => {
  if (!isScannerActive) {
    try {
      statusText.textContent = 'Iniciando escáner bio-visual...';
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      webcamElement.srcObject = stream;

      await visualAnalyzer.init();
      visualAnalyzer.start();

      isScannerActive = true;
      visionToggle.classList.add('active');
      eyeOrbit.classList.add('hidden');
      scannerContainer.classList.remove('hidden');
      statusText.textContent = 'Escáner Visual Activo';
    } catch (err) {
      console.error('Error al iniciar cámara:', err);
      alert('No se pudo acceder a la cámara.');
    }
  } else {
    const stream = webcamElement.srcObject as MediaStream;
    stream?.getTracks().forEach(track => track.stop());
    webcamElement.srcObject = null;
    visualAnalyzer.stop();

    isScannerActive = false;
    visionToggle.classList.remove('active');
    scannerContainer.classList.add('hidden');
    eyeOrbit.classList.remove('hidden');
    statusText.textContent = 'Analizador de Veracidad Online';

    // Reset rPPG UI
    if (rppgBpm && rppgStatus && rppgPolyline) {
      rppgBpm.textContent = `-- BPM`;
      rppgStatus.textContent = 'STANDBY';
      rppgStatus.classList.add('standby');
      rppgStatus.classList.remove('high-hr');
      rppgPolyline.classList.remove('high-hr');
      ecgData = Array(MAX_ECG_POINTS).fill(10);
      rppgPolyline.setAttribute('points', `0,10 100,10`);
    }
  }
});

// Lógica de Demo
demoToggle.addEventListener('click', async () => {
  if (!isScannerActive) {
    statusText.textContent = 'Iniciando Feed Sintético...';
    // Video con múltiples personas pasando
    webcamElement.src = 'https://raw.githubusercontent.com/intel-iot-devkit/sample-videos/master/face-demographics-walking-and-pause.mp4';
    webcamElement.loop = true;
    webcamElement.crossOrigin = "anonymous";
    await webcamElement.play();

    await visualAnalyzer.init();
    visualAnalyzer.demoMode = true;
    visualAnalyzer.faceCount = 0; // REINICIAR CONTEO
    visualAnalyzer.start();

    isScannerActive = true;
    demoToggle.classList.add('active');
    eyeOrbit.classList.add('hidden');
    scannerContainer.classList.remove('hidden');
    statusText.textContent = 'SIMULACIÓN ACTIVA';
  } else {
    webcamElement.pause();
    webcamElement.src = "";
    webcamElement.srcObject = null;
    visualAnalyzer.demoMode = false;
    visualAnalyzer.stop();
    isScannerActive = false;
    demoToggle.classList.remove('active');
    scannerContainer.classList.add('hidden');
    eyeOrbit.classList.remove('hidden');
    statusText.textContent = 'Analizador de Veracidad Online';

    // Reset rPPG UI
    if (rppgBpm && rppgStatus && rppgPolyline) {
      rppgBpm.textContent = `-- BPM`;
      rppgStatus.textContent = 'STANDBY';
      rppgStatus.classList.add('standby');
      rppgStatus.classList.remove('high-hr');
      rppgPolyline.classList.remove('high-hr');
      ecgData = Array(MAX_ECG_POINTS).fill(10);
      rppgPolyline.setAttribute('points', `0,10 100,10`);
    }
  }
});

// Lógica de Voz Toggle
voiceToggle.addEventListener('click', () => {
  isVoiceEnabled = !isVoiceEnabled;
  voiceToggle.classList.toggle('active', isVoiceEnabled);
  const span = voiceToggle.querySelector('span');
  if (span) span.textContent = `Voz: ${isVoiceEnabled ? 'ON' : 'OFF'}`;
});

// Nueva Interrogación (Limpiar Historial)
clearBtn.addEventListener('click', async () => {
  if (confirm('¿Estás seguro de que deseas iniciar una nueva interrogación? Esto borrará todo el historial.')) {
    try {
      statusText.textContent = 'Reiniciando sistema forense...';
      const response = await fetch(API_CLEAR_URL, { method: 'POST' });
      if (response.ok) {
        // Limpiar mensajes en pantalla
        messagesBox.innerHTML = '<div class="message bot">SISTEMA VERACITY ONLINE. Protocolos de análisis de comportamiento cargados. Presente el testimonio para auditoría.</div>';

        // Reiniciar HUD de telemetría a su estado basal
        if (truthProbability) truthProbability.textContent = '--%';
        if (barTruth) {
          barTruth.style.width = '0%';
          barTruth.style.background = 'var(--accent-color)';
        }

        document.getElementById("bar-gaze")!.style.width = '0%';
        document.getElementById("bar-stress")!.style.width = '0%';
        document.getElementById("bar-blink")!.style.width = '0%';

        // Reset rPPG UI
        if (rppgBpm && rppgStatus && rppgPolyline) {
          rppgBpm.textContent = `-- BPM`;
          rppgStatus.textContent = 'STANDBY';
          rppgStatus.classList.add('standby');
          rppgStatus.classList.remove('high-hr');
          rppgPolyline.classList.remove('high-hr');
          rppgPolyline.setAttribute('points', `0,10 100,10`);
        }

        statusText.textContent = 'Nueva sesión cargada';
        setTimeout(() => {
          statusText.textContent = 'Analizador de Veracidad Online';
        }, 3000);
      } else {
        alert('Error al reiniciar el historial del backend.');
      }
    } catch (e) {
      console.error(e);
      alert('Error de conexión al reiniciar el historial.');
    }
  }
});

// Lógica de Grabación
micBtn.addEventListener('click', async () => {
  if (!isRecording) {
    try {
      SFX.beep();
      console.log('[Frontend] Iniciando captura de audio...');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder = new MediaRecorder(stream);
      audioChunks = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunks.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
        console.log(`[Frontend] Captura de audio finalizada. Tamaño: ${audioBlob.size} bytes`);
        await sendVoiceMessage(audioBlob);
      };

      mediaRecorder.start();
      isRecording = true;
      micBtn.classList.add('recording');
      visualizer.classList.remove('hidden');
      statusText.textContent = 'Escuchando...';
    } catch (err) {
      console.error('[Frontend] Error al acceder al micrófono:', err);
      alert('No se pudo acceder al micrófono.');
    }
  } else {
    SFX.beep();
    console.log('[Frontend] Deteniendo captura de audio...');
    mediaRecorder?.stop();
    isRecording = false;
    micBtn.classList.remove('recording');
    visualizer.classList.add('hidden');
    statusText.textContent = 'Procesando audio...';
  }
});

async function sendVoiceMessage(blob: Blob) {
  console.log('[Frontend] Enviando audio al servidor...');
  setThinking(true); // Activamos rotación de fases para análisis de voz corta

  const formData = new FormData();
  formData.append('audio', blob, 'voice_input.webm');

  try {
    const response = await fetch(API_VOICE_URL, {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      throw new Error(`Error en el servidor: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    console.log('[Frontend] Respuesta de voz recibida:', data);


    if (data.transcript) {
      addMessage(data.transcript, 'user');
    }

    if (data.response) {
      addMessage(data.response, 'bot');
    }

    if (data.analisis) {
      updateHUDWithAnalysis(data.analisis);
    }

    if (data.report) {
      addReportButton(data.report.url, data.report.name);
    }

    if (data.audio) {
      console.log('[Frontend] Reproduciendo respuesta de voz...');
      await playAudio(data.audio);
    }
  } catch (error) {
    SFX.error();
    addMessage('Error: No se pudo procesar el audio.', 'bot');
    console.error('[Frontend] Error al enviar/procesar voz:', error);
  } finally {
    setThinking(false);
  }
}

function addReportButton(url: string, name: string) {
  const btn = document.createElement('button');
  btn.className = 'report-download-btn';
  btn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg> Descargar Reporte Forense (${name})`;
  btn.onclick = () => window.open(url, '_blank');

  const container = document.createElement('div');
  container.className = 'message bot report-container';
  container.appendChild(btn);
  messagesBox.appendChild(container);
  messagesBox.scrollTop = messagesBox.scrollHeight;
}

chatForm.addEventListener('submit', async (e: SubmitEvent) => {
  e.preventDefault();
  SFX.beep();
  const text = chatInput.value.trim();
  if (!text) return;

  chatInput.value = '';
  addMessage(text, 'user');

  setThinking(true);

  const snapshot = visualAnalyzer.captureSnapshot();

  // Usar Socket.io para el chat de texto
  socket.emit("chat_message", {
    message: text,
    voice: isVoiceEnabled,
    image: snapshot || undefined
  });
});
function updateHUDWithAnalysis(a: any) {
  if (typeof a.score === 'number') {
    if (truthProbability) truthProbability.textContent = `${Math.round(a.score)}%`;
    if (barTruth) {
      barTruth.style.width = `${a.score}%`;
      barTruth.style.background = a.score < 50 ? 'var(--warning-color)' : 'var(--accent-color)';
    }
  }
}
