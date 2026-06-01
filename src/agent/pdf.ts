import PDFDocument from "pdfkit";
import { Buffer } from "node:buffer";

export interface ReportData {
    caseId: string;
    testimony: string;
    executiveSummary?: string;
    analysis: string;
    risk: "low" | "medium" | "high";
    score: number;
    confidence: number;
    indicators?: string[];
    insights?: string[];
    behavioralProfile?: {
      baselineBehavior: string;
      stabilityIndex: number;
      evasivenessLevel: number;
    };
    strategyMode?: string;
}

/**
 * Genera un PDF forense profesional basado en los datos del caso.
 */
export async function generateForensicPDF(data: ReportData): Promise<Buffer> {
    console.log(`[PDF] Generando reporte para Caso: ${data.caseId}...`);
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({ margin: 50, size: "A4" });
            const chunks: Buffer[] = [];

            doc.on("data", (chunk) => {
                chunks.push(chunk);
            });

            doc.on("end", () => {
                console.log(`[PDF] Reporte ${data.caseId} generado con éxito (${chunks.length} chunks).`);
                resolve(Buffer.concat(chunks));
            });

            doc.on("error", (err) => {
                console.error(`[PDF] Error en el stream de PDF:`, err);
                reject(err);
            });

            // --- ENCABEZADO ---
            doc
                .fontSize(20)
                .font("Helvetica-Bold")
                .text("SISTEMA VERACITY: REPORTE DE AUDITORÍA", { align: "center" });

            doc
                .fontSize(10)
                .font("Helvetica")
                .text("GRADO MILITAR - PROTOCOLO DE ANÁLISIS CONDUCTUAL", { align: "center" });

            doc.moveDown();
            doc.lineCap("butt").moveTo(50, doc.y).lineTo(550, doc.y).stroke();
            doc.moveDown();

            // --- INFORMACIÓN DEL CASO ---
            doc
                .fontSize(12)
                .font("Helvetica-Bold")
                .text(`ID DEL CASO: `, { continued: true })
                .font("Helvetica")
                .text(data.caseId);

            doc
                .font("Helvetica-Bold")
                .text(`FECHA: `, { continued: true })
                .font("Helvetica")
                .text(new Date().toLocaleString());

            doc.moveDown();

            // --- TESTIMONIO ---
            doc
                .fontSize(14)
                .font("Helvetica-Bold")
                .fillColor("#2c3e50")
                .text("1. TESTIMONIO PRESENTADO");

            doc.moveDown(0.5);
            doc
                .fontSize(11)
                .font("Helvetica-Oblique")
                .fillColor("#000")
                .text(`"${data.testimony}"`, { align: "justify" });

            doc.moveDown();

            // --- RESUMEN EJECUTIVO ---
            if (data.executiveSummary) {
                doc
                    .fontSize(14)
                    .font("Helvetica-Bold")
                    .fillColor("#2c3e50")
                    .text("2. RESUMEN EJECUTIVO");

                doc.moveDown(0.5);
                doc
                    .fontSize(11)
                    .font("Helvetica")
                    .fillColor("#000")
                    .text(data.executiveSummary, { align: "justify" });

                doc.moveDown();
            }

            // --- ANÁLISIS ---
            doc
                .fontSize(14)
                .font("Helvetica-Bold")
                .fillColor("#2c3e50")
                .text("3. ANÁLISIS FORENSE CONDUCTUAL");

            doc.moveDown(0.5);
            doc
                .fontSize(11)
                .font("Helvetica")
                .fillColor("#000")
                .text(data.analysis, { align: "justify" });

            doc.moveDown();

            // --- INDICADORES ---
            if (data.indicators && data.indicators.length > 0) {
                doc
                    .fontSize(12)
                    .font("Helvetica-Bold")
                    .text("INDICADORES DE ANOMALÍA DETECTADOS:");

                data.indicators.forEach((indicator) => {
                    doc
                        .fontSize(10)
                        .font("Helvetica")
                        .text(`• ${indicator}`);
                });
                doc.moveDown();
            }

            // --- INSIGHTS ---
            if (data.insights && data.insights.length > 0) {
                doc
                    .fontSize(12)
                    .font("Helvetica-Bold")
                    .text("DEDUCCIONES DE PERFILADO (INSIGHTS):");

                data.insights.forEach((insight) => {
                    doc
                        .fontSize(10)
                        .font("Helvetica")
                        .fillColor("#4b6584")
                        .text(`• ${insight}`);
                });
                doc.fillColor("#000");
                doc.moveDown();
            }

            // --- BEHAVIORAL PROFILE & STRATEGY ---
            if (data.behavioralProfile) {
                 doc
                    .fontSize(12)
                    .font("Helvetica-Bold")
                    .text("MÉTRICAS DEL PERFIL CONDUCTUAL:");

                 doc.fontSize(10).font("Helvetica")
                    .text(`• Estabilidad Cognitiva: ${data.behavioralProfile.stabilityIndex} / 100`)
                    .text(`• Nivel de Evasión: ${data.behavioralProfile.evasivenessLevel} / 100`)
                    .text(`• Baseline: ${data.behavioralProfile.baselineBehavior}`);
                 doc.moveDown();
            }

            if (data.strategyMode) {
                 doc
                    .fontSize(10)
                    .font("Helvetica-Bold")
                    .fillColor("#e67e22")
                    .text(`ESTRATEGIA INTERROGATIVA AUTOMÁTICA SUGERIDA: [${data.strategyMode.toUpperCase()}]`);
                 doc.fillColor("#000");
                 doc.moveDown();
            }

            // --- VERDICTO / RIESGO ---
            // Posición actual para el cuadro
            const verdictY = doc.y;
            doc.rect(50, verdictY, 500, 80).fill("#f8f9fa").stroke("#dee2e6");
            doc.fillColor("#000");

            const riskText = data.risk === "low" ? "BAJO RIESGO" : data.risk === "high" ? "ALTO RIESGO" : "RIESGO MEDIO";
            const verdictColor = data.risk === "low" ? "#1b5e20" : data.risk === "high" ? "#b71c1c" : "#e65100";

            doc
                .fontSize(14)
                .font("Helvetica-Bold")
                .text("EVALUACIÓN DE CREDIBILIDAD:", 70, verdictY + 20);

            doc
                .fontSize(24)
                .font("Helvetica-Bold")
                .fillColor(verdictColor)
                .text(riskText, 320, verdictY + 15);

            doc
                .fontSize(12)
                .fillColor("#000")
                .font("Helvetica")
                .text(`Score de Credibilidad: ${data.score} / 100`, 70, verdictY + 50);

            doc
                .fontSize(10)
                .fillColor("#7f8c8d")
                .font("Helvetica-Oblique")
                .text(`Nivel de Confianza Biométrico/Textual: ${data.confidence}%`, 250, verdictY + 50);

            // --- PIE DE PÁGINA ---
            doc
                .fontSize(8)
                .font("Helvetica")
                .fillColor("#95a5a6")
                .text(
                    "Este documento es un análisis probabilístico generado por una IA y debe ser utilizado solo con fines informativos.",
                    50,
                    750,
                    { align: "center", width: 500 }
                );

            doc.end();
        } catch (err) {
            console.error("[PDF] Excepción síncrona en generación:", err);
            reject(err);
        }
    });
}
