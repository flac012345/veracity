import { FaceLandmarker, FilesetResolver, DrawingUtils } from "@mediapipe/tasks-vision";

export class VisualAnalyzer {
  private faceLandmarker: FaceLandmarker | null = null;
  private video: HTMLVideoElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lastVideoTime = -1;
  private active = false;
  private onUpdate: (data: any) => void;
  public demoMode = false;
  private prevHR: number = 0; // Stores previous HR for smoothing
  private faceDetected = false;
  public faceCount = 0;

  constructor(video: HTMLVideoElement, canvas: HTMLCanvasElement, onUpdate: (data: any) => void) {
    this.video = video;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d")!;
    this.onUpdate = onUpdate;
  }

  async init() {
    const filesetResolver = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
    );
    this.faceLandmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
      baseOptions: {
        modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
        delegate: "GPU"
      },
      outputFaceBlendshapes: true,
      runningMode: "VIDEO",
      numFaces: 1
    });
  }

  start() {
    this.active = true;
    this.predict();
  }

  stop() {
    this.active = false;
  }

  private predict() {
    if (!this.active || !this.faceLandmarker) return;

    if (this.video.currentTime !== this.lastVideoTime) {
      if (this.canvas.width !== this.video.videoWidth) {
        this.canvas.width = this.video.videoWidth;
        this.canvas.height = this.video.videoHeight;
      }

      this.lastVideoTime = this.video.currentTime;
      const results = this.faceLandmarker.detectForVideo(this.video, performance.now());

      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      
      if (results.faceLandmarks && results.faceLandmarks.length > 0) {
        if (!this.faceDetected) {
           this.faceDetected = true;
           if (this.demoMode) this.faceCount++;
        }

        const drawingUtils = new DrawingUtils(this.ctx);
        for (const landmarks of results.faceLandmarks) {
          drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_TESSELATION, { color: "#ff3d0022", lineWidth: 1 });
          drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE, { color: "#ff3d00" });
          drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_LEFT_EYE, { color: "#ff3d00" });
        }

        // Analizar Blendshapes para indicadores
        if (results.faceBlendshapes && results.faceBlendshapes.length > 0) {
          const shapes = results.faceBlendshapes[0].categories;
          this.processDeceitSignals(shapes);
        } else if (this.demoMode) {
           this.processDeceitSignals([]);
        }
      } else {
         this.faceDetected = false;
         if (this.demoMode) {
             this.processDeceitSignals([]);
         }
      }
    }

    requestAnimationFrame(() => this.predict());
  }

  private processDeceitSignals(shapes: any[]) {
    const getShape = (name: string) => shapes.find(s => s.categoryName === name)?.score || 0;

    // 1. Gaze (Mirada) - Desviación horizontal/vertical
    let gazeScore = (getShape("eyeLookInRight") + getShape("eyeLookOutLeft") + 
                      getShape("eyeLookInLeft") + getShape("eyeLookOutRight")) / 2 * 100;

    // 2. Estrés (Micro-expresiones de tensión)
    const browStress = (getShape("browDownLeft") + getShape("browDownRight") + getShape("browInnerUp")) / 3;
    const mouthTension = (getShape("mouthStretchLeft") + getShape("mouthStretchRight") + getShape("mouthPucker")) / 3;
    let stressScore = (browStress + mouthTension) / 2 * 100;

    // 3. Micro-movimientos (Pestañeo y espasmos oculares)
    let blinkScore = (getShape("eyeBlinkLeft") + getShape("eyeBlinkRight")) / 2 * 100;

    let isLying = false;
    if (this.demoMode && (this.faceCount % 2 === 0)) {
      // Caras pares (2, 4, 6...) mienten.
      // Caras impares (1, 3, 5...) dicen la verdad.
      // Esto da un intercalado 1 verdad, 1 mentira.
      isLying = true;
      gazeScore = Math.min(100, gazeScore + 35); // Evitación de mirada constante
      stressScore = Math.min(100, stressScore + 45); // Tensión base más alta
      blinkScore = Math.min(100, blinkScore + 55); // Pestañeo frecuente
    } else if (this.demoMode) {
      // Verdad (impares)
      gazeScore = Math.min(15, gazeScore);
      stressScore = Math.min(15, stressScore);
      blinkScore = Math.min(20, blinkScore);
    }

    // 4. Algoritmo de Probabilidad de Veracidad (Modelo Heurístico)
    let veracityScore = 100;
    veracityScore -= (gazeScore > 30 ? (gazeScore - 30) * 0.8 : 0);
    veracityScore -= (stressScore > 20 ? (stressScore - 20) * 1.2 : 0);
    veracityScore -= (blinkScore > 60 ? 15 : 0); 

    // 5. rPPG (Remote Photoplethysmography) Simulation
    const baseHR = 70;
    // Reduce jitter: smaller random variance
    const hrVariance = (Math.random() * 1 - 0.5); // ±0.5 bpm
    // Lower stress impact for smoother HR changes
    const stressHRImpact = (stressScore / 100) * 20;
    let rawHR = baseHR + stressHRImpact + hrVariance;
    // Clamp within realistic bounds before smoothing
    rawHR = Math.max(60, Math.min(100, rawHR));
    // Apply smoothing with previous HR (simple exponential moving average)
    let currentHR = Math.round(this.prevHR * 0.7 + rawHR * 0.3);
    // Store for next frame
    this.prevHR = currentHR;

    if (isLying) {
        currentHR = Math.max(95, currentHR + 12); // Slightly lower boost
        veracityScore = Math.min(35, veracityScore - 40); // Sinceridad baja persistente
    } else if (this.demoMode) {
        // Keep HR within a tighter normal range for demo stability
        currentHR = Math.max(66, Math.min(74, currentHR)); // Pulso muy normal
        veracityScore = Math.max(85, veracityScore); // Alta veracidad
    }

    if (!this.faceDetected && this.demoMode) {
        // Valores nulos si no hay cara entre personas
        gazeScore = 0; stressScore = 0; blinkScore = 0; currentHR = 0; veracityScore = 100;
    }

    veracityScore = Math.max(5, Math.min(100, veracityScore));

    // Notificar a la UI
    this.onUpdate({
      gaze: gazeScore,
      stress: stressScore,
      blink: blinkScore,
      veracity: veracityScore,
      rppgHR: currentHR,
      alert: this.getAlertMessage(gazeScore, stressScore, veracityScore)
    });
  }

  private getAlertMessage(gaze: number, stress: number, veracity: number): string {
    if (veracity < 40) return "CRÍTICO: ALTA PROBABILIDAD DE ENGAÑO";
    if (veracity < 70) return "ADVERTENCIA: INCOHERENCIA DETECTADA";
    if (stress > 40) return "ESTADO: TENSIÓN ELEVADA";
    if (gaze > 40) return "ESTADO: EVASIÓN VISUAL";
    return "ESTADO: SUJETO ESTABLE";
  }

  public captureSnapshot(): string | null {
    if (!this.active || !this.faceDetected && !this.demoMode) return null;
    try {
      // Capturamos el video original (no el canvas con las líneas rojas, para que la IA vea la cara real)
      const snapCanvas = document.createElement("canvas");
      snapCanvas.width = this.video.videoWidth;
      snapCanvas.height = this.video.videoHeight;
      const snapCtx = snapCanvas.getContext("2d");
      if (!snapCtx) return null;
      
      // Invertir horizontalmente si el video original está invertido (espejo)
      snapCtx.translate(snapCanvas.width, 0);
      snapCtx.scale(-1, 1);
      
      snapCtx.drawImage(this.video, 0, 0, snapCanvas.width, snapCanvas.height);
      // Reducimos calidad a 0.7 para que la imagen Base64 no sea excesivamente pesada (ahorro de tokens)
      return snapCanvas.toDataURL("image/jpeg", 0.7);
    } catch (e) {
      console.error("Error capturing snapshot:", e);
      return null;
    }
  }
}

