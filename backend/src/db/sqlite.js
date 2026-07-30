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

    -- ===================================================================
    -- Phase 3 — Company Knowledge Base
    -- ---------------------------------------------------------------
    -- One table per knowledge category. Every table shares the common
    -- columns requested by the plan (id, project_id, title, description,
    -- source_document, page_number, created_at, updated_at) so the
    -- generic /api/v1/knowledge-base CRUD endpoints can operate on any
    -- of them uniformly. A few tables add 1-2 category-specific columns
    -- (e.g. technologies.category, certifications.issued_by) that the
    -- rule-based extractor is able to fill in deterministically.
    -- ===================================================================

    CREATE TABLE IF NOT EXISTS kb_company (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL,
      description TEXT,
      name TEXT,
      mission TEXT,
      vision TEXT,
      source_document TEXT,
      page_number INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS kb_technologies (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL,
      description TEXT,
      category TEXT,
      source_document TEXT,
      page_number INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS kb_services (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL,
      description TEXT,
      category TEXT,
      source_document TEXT,
      page_number INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS kb_certifications (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL,
      description TEXT,
      issued_by TEXT,
      valid_until TEXT,
      source_document TEXT,
      page_number INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS kb_departments (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL,
      description TEXT,
      source_document TEXT,
      page_number INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS kb_policies (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL,
      description TEXT,
      policy_type TEXT,
      source_document TEXT,
      page_number INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS kb_past_projects (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL,
      description TEXT,
      client_name TEXT,
      completed_year TEXT,
      source_document TEXT,
      page_number INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS kb_proposal_templates (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL,
      description TEXT,
      template_type TEXT,
      source_document TEXT,
      page_number INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Tracks every document that has been run through the knowledge
    -- extractor, so the same file isn't silently re-processed and so the
    -- UI can show extraction status/history per source document.
    CREATE TABLE IF NOT EXISTS kb_knowledge_sources (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      rfp_document_id TEXT REFERENCES rfp_documents(id),
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      items_extracted INTEGER DEFAULT 0,
      error_message TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_kb_company_project_id ON kb_company(project_id);
    CREATE INDEX IF NOT EXISTS idx_kb_technologies_project_id ON kb_technologies(project_id);
    CREATE INDEX IF NOT EXISTS idx_kb_services_project_id ON kb_services(project_id);
    CREATE INDEX IF NOT EXISTS idx_kb_certifications_project_id ON kb_certifications(project_id);
    CREATE INDEX IF NOT EXISTS idx_kb_departments_project_id ON kb_departments(project_id);
    CREATE INDEX IF NOT EXISTS idx_kb_policies_project_id ON kb_policies(project_id);
    CREATE INDEX IF NOT EXISTS idx_kb_past_projects_project_id ON kb_past_projects(project_id);
    CREATE INDEX IF NOT EXISTS idx_kb_proposal_templates_project_id ON kb_proposal_templates(project_id);
    CREATE INDEX IF NOT EXISTS idx_kb_knowledge_sources_project_id ON kb_knowledge_sources(project_id);
  `)
}