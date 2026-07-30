// knowledgeController.js
// Request handlers for the "knowledge_base" module. Kept thin — all
// validation and business logic lives in service.js.
import * as service from './service.js'

// GET /api/v1/knowledge-base?projectId=...
// Returns the full knowledge base (all categories) for a project.
export async function getFullKnowledgeBase(req, res) {
  res.json(service.getFullKnowledgeBase(req.query.projectId))
}

// Generic GET for a single category, e.g.
// GET /api/v1/knowledge-base/company?projectId=...
// GET /api/v1/knowledge-base/technologies?projectId=...
export function listCategoryHandler(category) {
  return async (req, res) => {
    res.json(service.listCategory(category, req.query.projectId))
  }
}

// POST /api/v1/knowledge-base
// Body: { type: 'technology' | 'service' | ..., projectId, title, ... }
export async function createRecord(req, res) {
  const { type, ...payload } = req.body
  if (!type) {
    return res.status(400).json({ error: `"type" is required. Valid types: ${service.CATEGORIES.join(', ')}` })
  }
  const record = service.createRecord(type, payload)
  res.status(201).json(record)
}

// PUT /api/v1/knowledge-base/:id
// Body: { type: 'technology', title?, description?, ... } — type tells us
// which table the id lives in. If omitted, we look it up automatically.
export async function updateRecord(req, res) {
  const { type, ...payload } = req.body
  const category = type || service.resolveCategoryForId(req.params.id)
  if (!category) {
    return res.status(404).json({ error: `No knowledge record found with id ${req.params.id}` })
  }
  const record = service.updateRecord(category, req.params.id, payload)
  res.json(record)
}

// DELETE /api/v1/knowledge-base/:id
// Optional ?type=technology query param — if omitted, the category is
// resolved automatically by searching every table for the id.
export async function deleteRecord(req, res) {
  const category = req.query.type || service.resolveCategoryForId(req.params.id)
  if (!category) {
    return res.status(404).json({ error: `No knowledge record found with id ${req.params.id}` })
  }
  service.deleteRecord(category, req.params.id)
  res.status(204).send()
}

// POST /api/v1/knowledge-base/documents/:documentId/extract
// Runs the deterministic rule-based extractor against an already-uploaded
// document (from the document_ingestion module) and persists the results.
export async function extractFromDocument(req, res) {
  const result = await service.extractFromDocument(req.params.documentId)
  res.status(201).json(result)
}
