// Request handlers for the "document_ingestion" module.
import * as service from './service.js'

// POST /api/v1/documents/projects
// multipart/form-data: name (text), files (one or more RFP files)
export async function createProject(req, res) {
  const name = (req.body.name || '').trim()

  if (!name) {
    return res.status(400).json({ error: 'Project name is required' })
  }
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'At least one RFP file is required' })
  }

  service.insertProject(req.projectId, name)

  const documents = req.files.map((file) => {
    const id = service.insertDocument({
      projectId: req.projectId,
      fileName: file.originalname,
      storedFileName: file.filename,
      filePath: file.path,
      mimeType: file.mimetype,
      sizeBytes: file.size,
    })
    return { id, fileName: file.originalname, sizeBytes: file.size }
  })

  res.status(201).json({ id: req.projectId, name, documents })
}

// GET /api/v1/documents/projects
export async function listProjects(req, res) {
  res.json(service.listProjects())
}

// GET /api/v1/documents/projects/:id
export async function getProject(req, res) {
  const project = service.getProject(req.params.id)
  if (!project) {
    return res.status(404).json({ error: 'Project not found' })
  }
  const documents = service.listDocumentsForProject(project.id)
  res.json({ ...project, documents })
}

// POST /api/v1/documents/projects/:id/upload
// multipart/form-data: files (one or more additional RFP files for an existing project)
export async function uploadToProject(req, res) {
  const projectId = req.params.id

  if (!service.projectExists(projectId)) {
    return res.status(404).json({ error: 'Project not found' })
  }
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'At least one RFP file is required' })
  }

  const documents = req.files.map((file) => {
    const id = service.insertDocument({
      projectId,
      fileName: file.originalname,
      storedFileName: file.filename,
      filePath: file.path,
      mimeType: file.mimetype,
      sizeBytes: file.size,
    })
    return { id, fileName: file.originalname, sizeBytes: file.size }
  })

  res.status(201).json({ documents })
}

// POST /api/v1/documents/projects/:id/analyze
// Looks up every RFP stored under this project id and hands them to the AI pipeline.
// NOTE: Phase 2-7 (extraction, requirement analysis, gap analysis, go/no-go, response
// generation) are not implemented yet — this currently returns a placeholder so the
// AI Analysis page has something real to call end-to-end. Replace the placeholder
// block below once those modules exist.
export async function analyzeProject(req, res) {
  const project = service.getProject(req.params.id)
  if (!project) {
    return res.status(404).json({ error: 'Project not found' })
  }

  const documents = service.listDocumentsForProject(project.id)
  if (documents.length === 0) {
    return res.status(400).json({ error: 'No RFP documents uploaded for this project yet' })
  }

  // --- placeholder result ---
  res.json({
    projectId: project.id,
    projectName: project.name,
    status: 'pending_implementation',
    message:
      'AI analysis pipeline (extraction, requirement analysis, gap analysis, go/no-go) is not wired up yet. ' +
      'This confirms which RFP documents, by id, would be sent into that pipeline for this project.',
    documentsAnalyzed: documents.map((d) => ({ id: d.id, fileName: d.file_name })),
  })
}