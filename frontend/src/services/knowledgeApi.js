import { apiClient } from './apiClient.js'

// Category keys used by the backend's generic CRUD endpoints
// (POST/PUT body.type, DELETE ?type=). Keep in sync with
// backend/src/modules/knowledge_base/repository.js TABLES.
export const KNOWLEDGE_CATEGORIES = {
  TECHNOLOGY: 'technology',
  SERVICE: 'service',
  CERTIFICATION: 'certification',
  DEPARTMENT: 'department',
  POLICY: 'policy',
  PAST_PROJECT: 'pastProject',
  PROPOSAL_TEMPLATE: 'proposalTemplate',
  COMPANY: 'company',
}

// Full knowledge base (company + every category + source documents) for a project.
export async function getKnowledgeBase(projectId) {
  const { data } = await apiClient.get('/knowledge-base', { params: { projectId } })
  return data
}

// Runs the deterministic, rule-based extractor against an already-uploaded document.
export async function extractFromDocument(documentId) {
  const { data } = await apiClient.post(`/knowledge-base/documents/${documentId}/extract`)
  return data
}

// type: one of KNOWLEDGE_CATEGORIES values.
export async function createKnowledgeRecord(type, fields) {
  const { data } = await apiClient.post('/knowledge-base', { type, ...fields })
  return data
}

export async function updateKnowledgeRecord(type, id, fields) {
  const { data } = await apiClient.put(`/knowledge-base/${id}`, { type, ...fields })
  return data
}

export async function deleteKnowledgeRecord(type, id) {
  await apiClient.delete(`/knowledge-base/${id}`, { params: { type } })
}
