import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { config } from '../config.js';

// Inicializar Firebase
initializeApp({
  credential: cert(config.GOOGLE_APPLICATION_CREDENTIALS)
});

export const db = getFirestore();
export const messagesCollection = db.collection('messages');

export interface MessageRow {
  role: string;
  content: string | null;
  tool_calls: string | null;
  tool_call_id: string | null;
  name: string | null;
  timestamp: string;
}

export async function addMessage(data: { role: string; content?: string | null; tool_calls?: any; tool_call_id?: string; name?: string }) {
  try {
    await messagesCollection.add({
      role: data.role,
      content: data.content || null,
      tool_calls: data.tool_calls ? JSON.stringify(data.tool_calls) : null,
      tool_call_id: data.tool_call_id || null,
      name: data.name || null,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("[Firestore] Error guardando mensaje:", error);
  }
}

export async function getRecentHistory(limitValue: number = 20): Promise<MessageRow[]> {
  try {
    const snapshot = await messagesCollection
      .orderBy('timestamp', 'desc')
      .limit(limitValue)
      .get();

    const rows: MessageRow[] = [];
    snapshot.forEach(doc => {
      rows.push(doc.data() as MessageRow);
    });

    // Obtenemos los mensajes y los revertimos (más antiguo primero)
    return rows.reverse();
  } catch (error) {
    console.error("[Firestore] Error leyendo historial:", error);
    return [];
  }
}

export async function clearHistory() {
  try {
    const snapshot = await messagesCollection.get();
    const batch = db.batch();
    snapshot.docs.forEach((doc) => {
      batch.delete(doc.ref);
    });
    await batch.commit();
  } catch (error) {
    console.error("[Firestore] Error limpiando base de datos:", error);
  }
}
