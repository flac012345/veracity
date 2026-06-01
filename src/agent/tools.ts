import { generateForensicPDF } from "./pdf.js";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export const systemTools = [
  {
    type: "function",
    function: {
      name: "get_current_time",
      description: "Obtiene la hora y fecha actual del sistema local",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "generate_report",
      description: "Genera un reporte forense oficial en PDF con el veredicto del caso.",
      parameters: {
        type: "object",
        properties: {
          testimony: { type: "string", description: "El testimonio literal que se analizó." },
          executiveSummary: { type: "string", description: "Breve resumen ejecutivo de alto nivel." },
          analysis: { type: "string", description: "Detalle profundo del análisis psicológico forense." },
          risk: { type: "string", enum: ["low", "medium", "high"], description: "Nivel de riesgo evaluado en la credibilidad." },
          score: { type: "number", description: "Score matemático de credibilidad (0-100)." },
          confidence: { type: "number", description: "Nivel de confianza en este reporte (0-100)." },
          indicators: { type: "array", items: { type: "string" }, description: "Lista de señales algorítmicas de evasión o contradicciones." },
          insights: { type: "array", items: { type: "string" }, description: "Lista de deducciones psicológicas de perfilado." },
          behavioralProfile: { 
            type: "object", 
            properties: { 
              baselineBehavior: { type: "string" }, 
              stabilityIndex: { type: "number" },
              evasivenessLevel: { type: "number" }
            } 
          },
          strategyMode: { type: "string" }
        },
        required: ["testimony", "executiveSummary", "analysis", "risk", "score", "confidence", "behavioralProfile", "strategyMode"]
      }
    }
  }
];

export async function executeTool(toolName: string, args: string): Promise<string> {
  try {
    const parsedArgs = args ? JSON.parse(args) : {};

    switch (toolName) {
      case "get_current_time":
        const now = new Date();
        return JSON.stringify({
          time: now.toLocaleTimeString(),
          date: now.toLocaleDateString(),
          iso: now.toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
        });

      case "generate_report":
        const caseId = `VER-${Math.floor(1000 + Math.random() * 9000)}`;
        const pdfBuffer = await generateForensicPDF({
          caseId,
          ...parsedArgs
        });

        const fileName = `reporte_${caseId}.pdf`;
        const publicDir = join(process.cwd(), "src", "public");
        const filePath = join(publicDir, fileName);
        writeFileSync(filePath, pdfBuffer);

        return JSON.stringify({
          status: "SUCCESS",
          message: "Reporte generado correctamente.",
          file_name: fileName,
          public_url: `http://localhost:3001/reports/${fileName}`
        });

      default:
        throw new Error(`Tool ${toolName} not found`);
    }
  } catch (error: any) {
    return JSON.stringify({ error: error.message || "Unknown tool execution error" });
  }
}
