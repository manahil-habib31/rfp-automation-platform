import { ChromaClient } from 'chromadb'
import { config } from '../config/index.js'

export const chromaClient = new ChromaClient({ path: config.chromaUrl })

// Collections used across modules:
// - "company_knowledge_base" -> Phase 1 embeddings (services, portfolio, policies, templates)
// - "rfp_documents"          -> Phase 2 embeddings for the currently uploaded RFP(s)
export async function getOrCreateCollection(name) {
  return chromaClient.getOrCreateCollection({ name })
}
