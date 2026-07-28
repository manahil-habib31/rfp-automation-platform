# Modules (mapped to Project Plan Phases)

| Folder                  | Plan Phase                                   |
|--------------------------|-----------------------------------------------|
| knowledge_base            | Phase 1 — Company Knowledge Base              |
| document_ingestion        | Upload, OCR, PDF/Word/Excel parsing           |
| extraction                 | Phase 2 — RFP Information Extraction          |
| requirement_analysis      | Phase 3 — Requirement Analysis                |
| gap_analysis                | Phase 4 — Gap Analysis                        |
| go_no_go                    | Phase 5 — Go / No-Go Decision                 |
| response_generation       | Phase 6 — AI Response Generation              |
| proposal_generation        | Phase 7 — Proposal Generation                 |
| chatbot                      | Phase 8 — AI Chatbot (RAG, supporting feature)|

Each module has:
- `routes.js` — Express router (mount it in `src/api/v1/index.js`)
- `controller.js` — request/response handling
- `service.js` — business logic (talks to `src/db/chroma.js` for vector search, `src/db/sqlite.js` for structured data)
