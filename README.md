# Veracity v3.0 - Terminal Forense de Credibilidad Multimodal

Veracity es una plataforma avanzada de auditoría conversacional y análisis forense conductual en tiempo real. Evalúa testimonios escritos y de voz mediante análisis cognitivo, detección de inconsistencias y reconocimiento de microexpresiones faciales/tensión a través de visión artificial.

---

## 🛠️ Arquitectura y Tecnologías
El sistema está estructurado como una aplicación desacoplada y reactiva:

*   **Servidor (Backend)**: Node.js (v22.5+) escrito en TypeScript, Express para APIs REST y Socket.io para la comunicación en tiempo real y transmisión bidireccional.
*   **Agente Inteligente (Core)**:
    *   **Motor de Credibilidad V3**: Clasificación semántica de contradicciones, cálculo de score (0-100) y perfilado psicológico.
    *   **Análisis Multimodal**: Análisis visual de expresión facial, mirada y nivel de estrés con modelos de visión.
    *   **Motor de Estrategias**: Adaptación en tiempo real del tono del interrogatorio (`Exploration`, `Verification`, `Pressure`, `Confrontation`).
*   **Base de Datos**: Base de datos local SQLite utilizando el módulo nativo `node:sqlite`. Conexión opcional a la nube mediante Firebase Firestore.
*   **Procesamiento de Voz**: Transcripción rápida (STT) con Groq Whisper y síntesis de voz (TTS) con servicios de voz profesionales.
*   **Generador de Reportes**: PDFKit para renderizar reportes forenses vectoriales firmados digitalmente.
*   **Cliente (Frontend)**: Interfaz web premium construida sobre HTML5, TypeScript y CSS con soporte reactivo para cámara, grabación de voz y widgets dinámicos de métricas forenses.

---

## 📋 Requisitos Previos e Instalación

### 1. Clonar e Instalar Dependencias
Instala los módulos necesarios tanto para el servidor backend como para el cliente web:

```bash
# Instalar dependencias del servidor (Backend)
npm install

# Instalar dependencias del cliente (Frontend)
cd frontend
npm install
cd ..
```

### 2. Configurar Variables de Entorno (`.env`)
Crea un archivo `.env` en la raíz del proyecto con la siguiente estructura de configuración (reemplaza con tus llaves correspondientes):

```env
GROQ_API_KEY="tu_clave_groq_aqui"
OPENROUTER_API_KEY="tu_clave_openrouter_aqui"
OPENROUTER_MODEL="openrouter/free"
DB_PATH="./memory.db"
GOOGLE_APPLICATION_CREDENTIALS="./service-account.json"
ELEVENLABS_API_KEY="tu_clave_elevenlabs_aqui"
```

*Nota: Asegúrate de colocar tu clave de cuenta de servicio de Firebase en `./service-account.json` si vas a utilizar persistencia en la nube.*

---

## 🚀 Ejecución del Proyecto

Para iniciar el entorno completo de desarrollo local, ejecuta los siguientes comandos en terminales separadas desde la raíz del proyecto:

### Paso 1: Iniciar el Servidor Backend (HTTP & WebSockets)
```bash
npm run api
```
El backend estará escuchando en `http://localhost:3001` y gestionará las conexiones a través de sockets en tiempo real.

### Paso 2: Iniciar el Servidor Frontend (Vite)
```bash
npm run web
```
El cliente web se iniciará por defecto en `http://localhost:5173`. Abre esta URL en tu navegador preferido.

---

## 🔬 Ejecución de Pruebas Unitarias
El proyecto incluye scripts de prueba aislados para validar el analizador de voz y los indicadores de estrés acústico sin necesidad de levantar toda la infraestructura:

```bash
npx tsx test-analyzer.ts
```

---

## ⚙️ Flujo Forense del Interrogatorio
1.  **Apertura del caso**: El auditor inicia la sesión. El sistema calibra el "baseline" conductual del sujeto a partir del saludo inicial (modo `Exploration`).
2.  **Declaración**: El sujeto ingresa su versión mediante texto o graba su voz. La cámara analiza su lenguaje corporal/rostro en cada interacción.
3.  **Auditoría**: El motor forense contrasta la declaración con el historial acumulado en la base de datos buscando lagunas o contradicciones léxicas y fisiológicas.
4.  **Presión**: Si el score de credibilidad disminuye, el agente cambia automáticamente de estrategia a `Pressure` o `Confrontation`, formulando preguntas incisivas para forzar la aclaración de las anomalías.
5.  **Cierre**: Al concluir, la IA genera el veredicto oficial y compila el reporte descargable en formato PDF (`reporte_VER-XXXX.pdf`).
