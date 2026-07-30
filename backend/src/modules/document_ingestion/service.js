// Business logic for the "document_ingestion" module.
// Handles: creating projects, storing uploaded RFP files on disk (data/uploads/<projectId>/...),
// and recording project + document metadata in SQLite.

import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { db } from '../../db/sqlite.js'
import { config } from '../../config/index.js'

// Absolute path to the local uploads folder (data/uploads at the repo root).
export const UPLOAD_ROOT = path.resolve(process.cwd(), config.uploadDir)

export function createProjectId() {
  return randomUUID()
}

export function insertProject(id, name) {
  db.prepare('INSERT INTO projects (id, name) VALUES (?, ?)').run(id, name)
}

export function projectExists(id) {
  return !!getProject(id)
}

export function getProject(id) {
  return db.prepare('SELECT id, name, created_at FROM projects WHERE id = ?').get(id)
}

export function listProjects() {
  return db.prepare(`
    SELECT p.id, p.name, p.created_at, COUNT(d.id) AS document_count
    FROM projects p
    LEFT JOIN rfp_documents d ON d.project_id = p.id
    GROUP BY p.id
    ORDER BY p.created_at DESC
  `).all()
}

export function listDocumentsForProject(projectId) {
  return db.prepare(`
    SELECT id, file_name, mime_type, size_bytes, status, created_at
    FROM rfp_documents
    WHERE project_id = ?
    ORDER BY created_at ASC
  `).all(projectId)
}

// Used by the knowledge_base module (Phase 3) to look up an already-uploaded
// document's file path before running the rule-based extractor over it.
export function getDocumentById(id) {
  return db.prepare('SELECT * FROM rfp_documents WHERE id = ?').get(id)
}

export function insertDocument({ projectId, fileName, storedFileName, filePath, mimeType, sizeBytes }) {
  const id = randomUUID()
  db.prepare(`
    INSERT INTO rfp_documents (id, project_id, file_name, stored_file_name, file_path, mime_type, size_bytes, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'uploaded')
  `).run(id, projectId, fileName, storedFileName, filePath, mimeType, sizeBytes)
  return id
}