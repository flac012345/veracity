import { DatabaseSync } from 'node:sqlite';
try {
    const db = new DatabaseSync('./memory.db');
    console.log('Opening last message...');
    const last = db.prepare("SELECT * FROM messages ORDER BY id DESC LIMIT 1").get();
    console.log('Last message:', last);
} catch (e) {
    console.error('Error reading messages:', e.message);
}
