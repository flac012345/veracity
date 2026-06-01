import { DatabaseSync } from "node:sqlite";
import { config } from "../config.js";

// Inicializar la base de datos usando el módulo nativo de Node.js v22.5+
const db = new DatabaseSync(config.DB_PATH);
db.exec('PRAGMA journal_mode = WAL');

// Tabla de mensajes
db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL,
    content TEXT,
    tool_calls TEXT,
    tool_call_id TEXT,
    name TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Migración automática: si content tiene NOT NULL en la BD vieja, recrear la tabla
try {
  const colInfo = db.prepare("PRAGMA table_info(messages)").all() as any[];
  const contentCol = colInfo.find((c: any) => c.name === "content");
  if (contentCol && contentCol.notnull === 1) {
    console.log("[Memory] Migrando tabla messages para hacer content nullable...");
    db.exec(`
      CREATE TABLE messages_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        role TEXT NOT NULL,
        content TEXT,
        tool_calls TEXT,
        tool_call_id TEXT,
        name TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO messages_new SELECT id, role, content, tool_calls, tool_call_id, name, timestamp FROM messages;
      DROP TABLE messages;
      ALTER TABLE messages_new RENAME TO messages;
    `);
    console.log("[Memory] ✅ Migración completada.");
  }
} catch (e: any) {
  console.error("[Memory] Error en migración:", e.message);
}

// Tabla de resúmenes automáticos de conversaciones antiguas
db.exec(`
  CREATE TABLE IF NOT EXISTS summaries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL,
    last_message_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Tabla de perfiles conductuales (V3)
db.exec(`
  CREATE TABLE IF NOT EXISTS profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    data TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

export interface MessageRow {
  id: number;
  role: string;
  content: string | null;
  tool_calls: string | null;
  tool_call_id: string | null;
  name: string | null;
  timestamp: string;
}

export interface SummaryRow {
  content: string;
  last_message_id: number;
}

export function addMessage(data: { role: string; content?: string | null; tool_calls?: any; tool_call_id?: string; name?: string }) {
  const stmt = db.prepare(`
    INSERT INTO messages (role, content, tool_calls, tool_call_id, name)
    VALUES (?, ?, ?, ?, ?)
  `);
  stmt.run(
    data.role,
    data.content || null,
    data.tool_calls ? JSON.stringify(data.tool_calls) : null,
    data.tool_call_id || null,
    data.name || null
  );
}

export function getRecentHistory(limit: number = 20): MessageRow[] {
  const stmt = db.prepare(`SELECT * FROM messages ORDER BY id DESC LIMIT ?`);
  const rows = stmt.all(limit) as unknown as MessageRow[];
  return rows.reverse();
}

/** Obtiene el resumen más reciente generado */
export function getLatestSummary(): SummaryRow | null {
  const stmt = db.prepare(`SELECT content, last_message_id FROM summaries ORDER BY id DESC LIMIT 1`);
  const row = stmt.get() as SummaryRow | undefined;
  return row ?? null;
}

/** Guarda un nuevo resumen en la base de datos */
export function saveSummary(content: string, lastMessageId: number): void {
  db.prepare(`INSERT INTO summaries (content, last_message_id) VALUES (?, ?)`).run(content, lastMessageId);
}

/** Devuelve el último perfil conductual guardado */
export function getLatestProfile(): any | null {
  const stmt = db.prepare(`SELECT data FROM profiles ORDER BY id DESC LIMIT 1`);
  const row = stmt.get() as { data: string } | undefined;
  return row ? JSON.parse(row.data) : null;
}

/** Guarda un nuevo perfil conductual */
export function saveProfile(profile: any): void {
  db.prepare(`INSERT INTO profiles (data) VALUES (?)`).run(JSON.stringify(profile));
}

/** Devuelve el ID del último mensaje guardado */
export function getLastMessageId(): number | null {
  const row = db.prepare(`SELECT MAX(id) as max_id FROM messages`).get() as { max_id: number | null } | undefined;
  return row?.max_id ?? null;
}

/** Devuelve mensajes con id > afterId y id <= beforeId, en orden cronológico */
export function getMessagesBetween(afterId: number, beforeId: number): MessageRow[] {
  const stmt = db.prepare(`SELECT * FROM messages WHERE id > ? AND id <= ? ORDER BY id ASC`);
  return stmt.all(afterId, beforeId) as unknown as MessageRow[];
}

export function clearHistory() {
  db.prepare(`DELETE FROM messages`).run();
  db.prepare(`DELETE FROM summaries`).run();
  db.prepare(`DELETE FROM profiles`).run();
}

