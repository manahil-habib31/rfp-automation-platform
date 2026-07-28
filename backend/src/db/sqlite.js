import Database from 'better-sqlite3'
import { config } from '../config/index.js'

// Structured, non-personal project data (RFP metadata, requirements, go/no-go results, etc.)
// Real embeddings/semantic search live in ChromaDB (see db/chroma.js).
export const db = new Database(config.sqliteFile)

db.pragma('journal_mode = WAL')

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS rfp_documents (
      id TEXT PRIMARY KEY,
      file_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'uploaded',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS requirements (
      id TEXT PRIMARY KEY,
      rfp_id TEXT NOT NULL REFERENCES rfp_documents(id),
      category TEXT,
      priority TEXT,
      mandatory INTEGER,
      match_status TEXT,
      confidence_score REAL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS go_no_go_results (
      id TEXT PRIMARY KEY,
      rfp_id TEXT NOT NULL REFERENCES rfp_documents(id),
      decision TEXT,
      win_probability REAL,
      reasoning TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `)
}
