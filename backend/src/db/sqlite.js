import Database from 'better-sqlite3'
import { config } from '../config/index.js'

// Structured, non-personal project data (RFP metadata, requirements, go/no-go results, etc.)
export const db = new Database(config.sqliteFile)

db.pragma('journal_mode = WAL')

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS rfp_documents (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      file_name TEXT NOT NULL,
      stored_file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      mime_type TEXT,
      size_bytes INTEGER,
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

    CREATE INDEX IF NOT EXISTS idx_rfp_documents_project_id ON rfp_documents(project_id);
  `)
}