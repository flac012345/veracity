import { validateConfig } from "./config.js";

async function main() {
  console.log("=== Iniciando Veracity Agent (Solo Interfaz Web) ===");

  // 1. Validar la configuración antes de arrancar
  validateConfig();

  console.log("[Veracity] Listo para procesar auditorías vía Web API.");
}

// Control de cierre (Graceful shutdown)
process.once("SIGINT", () => {
  console.log("Deteniendo agente (SIGINT)...");
  process.exit(0);
});
process.once("SIGTERM", () => {
  console.log("Deteniendo agente (SIGTERM)...");
  process.exit(0);
});

main();
