# AI-Powered RFP Response Automation Platform

Automates the RFP response lifecycle — document analysis, requirement extraction, gap analysis,
Go/No-Go decisioning, AI-drafted responses, and final proposal generation. Every AI output is
reviewed and approved by a human before use. See `docs/architecture.md` and `docs/roadmap.md` for details,
and the original combined plan document for full context.

## Project structure

```
backend/     Node.js + Express service — one module per project phase (see backend/src/modules/README.md)
frontend/    React + Vite UI — one component folder per screen (Section 11 of the plan)
data/        Dummy knowledge base, sample RFPs, uploads (gitignored contents)
docs/        Architecture notes, roadmap
scripts/     Dev/setup scripts
```

## Getting started

### Option A — Docker (recommended)
```bash
docker compose up --build
```
- Backend: http://localhost:8000/health
- ChromaDB: http://localhost:8001
- Frontend: http://localhost:5173

### Option B — Manual

**ChromaDB** (needs Python + `pip install chromadb`, or just use Docker for this one service)
```bash
chroma run --path ./data/chroma --port 8001
```

**Backend**
```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

**Frontend**
```bash
cd frontend
npm install
npm run dev
```

## Team workflow
- Create a feature branch per module: `git checkout -b feature/<module-name>`
- One module = one phase from the plan (see `backend/src/modules/README.md`)
- Open a PR into `main` when a module is ready for review

## Status
Scaffolding stage — folder structure and stubs only. Implementation starts per
`docs/roadmap.md` → "Immediate Next Steps".
