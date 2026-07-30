// knowledgeRepository.js
//
// Raw data-access layer for the Company Knowledge Base. Every function here
// talks directly to SQLite (via ../../db/sqlite.js) and does no business
// logic — validation, extraction, and orchestration live in service.js.
//
// All eight knowledge categories share the same generic CRUD shape, so
// rather than hand-writing eight nearly-identical sets of functions, this
// module builds them once from a small table-definition map and exposes:
//   - TABLES              (category key -> { table, extraColumns })
//   - listByCategory(category, projectId)
//   - getById(category, id)
//   - insert(category, record)
//   - update(category, id, record)
//   - remove(category, id)
//   - getKnowledgeSource / insertKnowledgeSource / updateKnowledgeSourceStatus

import { randomUUID } from 'node:crypto'
import { db } from '../../db/sqlite.js'

// category key (used in the REST API / extractor output) -> SQL table +
// the extra, category-specific columns beyond the common base columns.
export const TABLES = {
  company: { table: 'kb_company', extraColumns: ['name', 'mission', 'vision'] },
  technology: { table: 'kb_technologies', extraColumns: ['category'] },
  service: { table: 'kb_services', extraColumns: ['category'] },
  certification: { table: 'kb_certifications', extraColumns: ['issued_by', 'valid_until'] },
  department: { table: 'kb_departments', extraColumns: [] },
  policy: { table: 'kb_policies', extraColumns: ['policy_type'] },
  pastProject: { table: 'kb_past_projects', extraColumns: ['client_name', 'completed_year'] },
  proposalTemplate: { table: 'kb_proposal_templates', extraColumns: ['template_type'] },
}

const BASE_COLUMNS = ['id', 'project_id', 'title', 'description', 'source_document', 'page_number', 'created_at', 'updated_at']

/** camelCase <-> snake_case helpers so callers can use camelCase everywhere. */
function toSnake(key) {
  return key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)
}
function rowToCamel(row) {
  if (!row) return row
  const out = {}
  for (const [key, value] of Object.entries(row)) {
    out[key.replace(/_([a-z])/g, (_, c) => c.toUpperCase())] = value
  }
  return out
}

function assertKnownCategory(category) {
  if (!TABLES[category]) {
    const valid = Object.keys(TABLES).join(', ')
    const err = new Error(`Unknown knowledge category "${category}". Valid categories: ${valid}`)
    err.status = 400
    throw err
  }
}

export function listByCategory(category, projectId) {
  assertKnownCategory(category)
  const { table } = TABLES[category]
  const rows = projectId
    ? db.prepare(`SELECT * FROM ${table} WHERE project_id = ? ORDER BY created_at DESC`).all(projectId)
    : db.prepare(`SELECT * FROM ${table} ORDER BY created_at DESC`).all()
  return rows.map(rowToCamel)
}

export function getById(category, id) {
  assertKnownCategory(category)
  const { table } = TABLES[category]
  const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id)
  return rowToCamel(row)
}

/**
 * Searches for a category's id across all knowledge tables (used by
 * PUT/DELETE /knowledge/:id when the caller doesn't already know the type).
 */
export function findCategoryForId(id) {
  for (const [category, { table }] of Object.entries(TABLES)) {
    const row = db.prepare(`SELECT id FROM ${table} WHERE id = ?`).get(id)
    if (row) return category
  }
  return null
}

export function insert(category, record) {
  assertKnownCategory(category)
  const { table, extraColumns } = TABLES[category]
  const id = randomUUID()
  const now = new Date().toISOString()

  const columns = ['id', 'project_id', 'title', 'description', 'source_document', 'page_number', ...extraColumns, 'created_at', 'updated_at']
  const values = [
    id,
    record.projectId,
    record.title,
    record.description ?? null,
    record.sourceDocument ?? null,
    record.pageNumber ?? null,
    ...extraColumns.map((col) => record[toCamelFromSnake(col)] ?? null),
    now,
    now,
  ]

  const placeholders = columns.map(() => '?').join(', ')
  db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`).run(...values)
  return getById(category, id)
}

export function update(category, id, patch) {
  assertKnownCategory(category)
  const { table, extraColumns } = TABLES[category]
  const existing = getById(category, id)
  if (!existing) return null

  const updatableColumns = ['title', 'description', 'source_document', 'page_number', ...extraColumns]
  const setClauses = []
  const values = []

  for (const col of updatableColumns) {
    const camelKey = toCamelFromSnake(col)
    if (Object.prototype.hasOwnProperty.call(patch, camelKey)) {
      setClauses.push(`${col} = ?`)
      values.push(patch[camelKey])
    }
  }

  setClauses.push('updated_at = ?')
  values.push(new Date().toISOString())
  values.push(id)

  db.prepare(`UPDATE ${table} SET ${setClauses.join(', ')} WHERE id = ?`).run(...values)
  return getById(category, id)
}

export function remove(category, id) {
  assertKnownCategory(category)
  const { table } = TABLES[category]
  const result = db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id)
  return result.changes > 0
}

function toCamelFromSnake(key) {
  return key.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
}

// ---------------------------------------------------------------------------
// Knowledge sources (tracks which uploaded documents have been extracted)
// ---------------------------------------------------------------------------

export function insertKnowledgeSource({ projectId, rfpDocumentId, fileName, filePath }) {
  const id = randomUUID()
  const now = new Date().toISOString()
  db.prepare(`
    INSERT INTO kb_knowledge_sources (id, project_id, rfp_document_id, file_name, file_path, status, items_extracted, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'pending', 0, ?, ?)
  `).run(id, projectId, rfpDocumentId ?? null, fileName, filePath, now, now)
  return id
}

export function updateKnowledgeSourceStatus(id, { status, itemsExtracted = 0, errorMessage = null }) {
  db.prepare(`
    UPDATE kb_knowledge_sources
    SET status = ?, items_extracted = ?, error_message = ?, updated_at = ?
    WHERE id = ?
  `).run(status, itemsExtracted, errorMessage, new Date().toISOString(), id)
}

export function listKnowledgeSources(projectId) {
  const rows = projectId
    ? db.prepare('SELECT * FROM kb_knowledge_sources WHERE project_id = ? ORDER BY created_at DESC').all(projectId)
    : db.prepare('SELECT * FROM kb_knowledge_sources ORDER BY created_at DESC').all()
  return rows.map(rowToCamel)
}

export { BASE_COLUMNS }
