// knowledgeService.js
//
// Business logic for the Company Knowledge Base module (Phase 3). Talks to
// knowledgeRepository.js for persistence and knowledgeExtractor.js for
// turning an uploaded document into structured records. Controllers should
// stay thin and only call functions exported here.

import { z } from 'zod'
import * as repository from './repository.js'
import { extractKnowledgeFromFile } from './extractor.js'
import { getProject, getDocumentById } from '../document_ingestion/service.js'

// ---------------------------------------------------------------------------
// Validation schemas (one per category, all extending a common base shape)
// ---------------------------------------------------------------------------

const baseFields = {
  projectId: z.string().min(1, 'projectId is required'),
  title: z.string().min(1, 'title is required'),
  description: z.string().optional().nullable(),
  sourceDocument: z.string().optional().nullable(),
  pageNumber: z.number().int().positive().optional().nullable(),
}

const SCHEMAS = {
  company: z.object({ ...baseFields, name: z.string().optional().nullable(), mission: z.string().optional().nullable(), vision: z.string().optional().nullable() }),
  technology: z.object({ ...baseFields, category: z.string().optional().nullable() }),
  service: z.object({ ...baseFields, category: z.string().optional().nullable() }),
  certification: z.object({ ...baseFields, issuedBy: z.string().optional().nullable(), validUntil: z.string().optional().nullable() }),
  department: z.object({ ...baseFields }),
  policy: z.object({ ...baseFields, policyType: z.string().optional().nullable() }),
  pastProject: z.object({ ...baseFields, clientName: z.string().optional().nullable(), completedYear: z.string().optional().nullable() }),
  proposalTemplate: z.object({ ...baseFields, templateType: z.string().optional().nullable() }),
}

// Partial versions for PUT (patch semantics — every field optional).
const PARTIAL_SCHEMAS = Object.fromEntries(
  Object.entries(SCHEMAS).map(([key, schema]) => [key, schema.partial()])
)

function validationError(zodError) {
  const err = new Error(zodError.errors.map((e) => e.message).join('; '))
  err.status = 400
  return err
}

// ---------------------------------------------------------------------------
// Generic CRUD (used by the /knowledge REST endpoints)
// ---------------------------------------------------------------------------

export const CATEGORIES = Object.keys(repository.TABLES)

export function listCategory(category, projectId) {
  return repository.listByCategory(category, projectId)
}

export function getFullKnowledgeBase(projectId) {
  const result = {}
  for (const category of CATEGORIES) {
    // Company is conceptually a single profile per project; expose it as an
    // object (or null) instead of an array for a nicer frontend shape.
    if (category === 'company') {
      const rows = repository.listByCategory('company', projectId)
      result.company = rows[0] || null
    } else {
      result[toPluralKey(category)] = repository.listByCategory(category, projectId)
    }
  }
  result.sources = repository.listKnowledgeSources(projectId)
  return result
}

function toPluralKey(category) {
  const map = {
    technology: 'technologies',
    service: 'services',
    certification: 'certifications',
    department: 'departments',
    policy: 'policies',
    pastProject: 'pastProjects',
    proposalTemplate: 'proposalTemplates',
  }
  return map[category] || `${category}s`
}

export function createRecord(category, payload) {
  const schema = SCHEMAS[category]
  if (!schema) throw badCategoryError(category)

  const parsed = schema.safeParse(payload)
  if (!parsed.success) throw validationError(parsed.error)

  if (!getProject(parsed.data.projectId)) {
    const err = new Error(`Project ${parsed.data.projectId} not found`)
    err.status = 404
    throw err
  }

  return repository.insert(category, parsed.data)
}

export function updateRecord(category, id, payload) {
  const schema = PARTIAL_SCHEMAS[category]
  if (!schema) throw badCategoryError(category)

  const parsed = schema.safeParse(payload)
  if (!parsed.success) throw validationError(parsed.error)

  const updated = repository.update(category, id, parsed.data)
  if (!updated) {
    const err = new Error(`${category} record ${id} not found`)
    err.status = 404
    throw err
  }
  return updated
}

export function deleteRecord(category, id) {
  const deleted = repository.remove(category, id)
  if (!deleted) {
    const err = new Error(`${category} record ${id} not found`)
    err.status = 404
    throw err
  }
  return true
}

/** Resolves which knowledge category an id belongs to (for PUT/DELETE /knowledge/:id without an explicit type). */
export function resolveCategoryForId(id) {
  return repository.findCategoryForId(id)
}

function badCategoryError(category) {
  const err = new Error(`Unknown knowledge category "${category}". Valid categories: ${CATEGORIES.join(', ')}`)
  err.status = 400
  return err
}

// ---------------------------------------------------------------------------
// Extraction pipeline
// ---------------------------------------------------------------------------

/**
 * Runs the deterministic knowledge extractor against an already-uploaded
 * RFP/company document and persists every extracted item into the
 * appropriate kb_* tables. Records a row in kb_knowledge_sources so the
 * same file's extraction status/history is visible and it isn't silently
 * reprocessed.
 *
 * @param {string} documentId id of a row in rfp_documents (reuses the
 *   existing document_ingestion upload pipeline — no new upload endpoint).
 */
export async function extractFromDocument(documentId) {
  const document = getDocumentById(documentId)
  if (!document) {
    const err = new Error(`Document ${documentId} not found`)
    err.status = 404
    throw err
  }

  const sourceId = repository.insertKnowledgeSource({
    projectId: document.project_id,
    rfpDocumentId: document.id,
    fileName: document.file_name,
    filePath: document.file_path,
  })

  try {
    const extracted = await extractKnowledgeFromFile(document.file_path, document.mime_type, document.file_name)
    const summary = persistExtractedKnowledge(document.project_id, extracted)
    const totalItems = Object.values(summary).reduce((sum, n) => sum + n, 0)

    repository.updateKnowledgeSourceStatus(sourceId, { status: 'processed', itemsExtracted: totalItems })
    return { sourceId, documentId, itemsExtracted: totalItems, summary }
  } catch (err) {
    repository.updateKnowledgeSourceStatus(sourceId, { status: 'failed', errorMessage: err.message })
    // Re-throw as a controlled 422 rather than a raw 500 — the upload itself
    // succeeded, only the (best-effort, rule-based) extraction failed. This
    // matters in practice: some valid PDFs trip up the pdf-parse library's
    // bundled PDF.js (e.g. certain cross-reference table formats) — that
    // failure should surface as a clear per-document error, not crash the
    // request or the process.
    const wrapped = new Error(`Extraction failed for "${document.file_name}": ${err.message}`)
    wrapped.status = 422
    throw wrapped
  }
}

/** Writes every item from an extractor result into its matching kb_* table. Returns per-category counts. */
function persistExtractedKnowledge(projectId, extracted) {
  const counts = {}

  if (extracted.company) {
    repository.insert('company', { ...extracted.company, projectId })
    counts.company = 1
  }

  const listCategories = [
    ['technologies', 'technology'],
    ['services', 'service'],
    ['certifications', 'certification'],
    ['departments', 'department'],
    ['pastProjects', 'pastProject'],
    ['policies', 'policy'],
    ['proposalTemplates', 'proposalTemplate'],
  ]

  for (const [extractedKey, category] of listCategories) {
    const items = extracted[extractedKey] || []
    for (const item of items) {
      repository.insert(category, { ...item, projectId })
    }
    counts[extractedKey] = items.length
  }

  return counts
}
