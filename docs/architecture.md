# Architecture Notes

## Stack
- **Backend**: Node.js + Express
- **Frontend**: React + Vite
- **Vector DB**: ChromaDB (embeddings for company knowledge base + uploaded RFPs)
- **Structured data**: SQLite (`better-sqlite3`) for non-personal project data — RFP status, requirements, go/no-go results. No user accounts/personal data yet, per plan Sections 12 and 14.2.
- **AI**: Anthropic Claude API for extraction, classification, and response generation; RAG (via ChromaDB retrieval) for the chatbot (Phase 8)

## High-level flow (Section 14 of the plan)
1. User uploads RFP document(s) → `document_ingestion` module (OCR, PDF/Word/Excel parsing)
2. `extraction` module pulls structured data (Phase 2 modules 4.1–4.15)
3. `requirement_analysis` tags each requirement (priority, mandatory/optional, confidence)
4. `gap_analysis` compares requirements against `knowledge_base`
5. `go_no_go` produces a Go / Conditional Go / No-Go recommendation
6. `response_generation` drafts answers to extracted questions using the knowledge base
7. `proposal_generation` assembles the full proposal document (Word/PDF export)
8. Every AI output above is reviewed/approved by a human before use (Phase 9 workflow)
9. `chatbot` module (RAG) is a secondary, supporting feature layered on top of the same knowledge base + RFP data

## Data & privacy
Per the current plan, no personal/client identity data or long-term auth/user-accounts are implemented yet
(see plan Sections 12 and 14.2). This is deferred until specifically approved.
