import { Router } from 'express'
import multer from 'multer'
import path from 'node:path'
import fs from 'node:fs'
import { randomUUID } from 'node:crypto'
import * as controller from './controller.js'
import { UPLOAD_ROOT } from './service.js'

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
])

// Files are written to data/uploads/<projectId>/<timestamp>-<originalname>.
// For a brand-new project (POST /projects) the id doesn't exist yet, so
// assignProjectId() below generates it up front and reuses it both for the
// SQLite row and the folder name.
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const projectId = req.projectId || req.params.id
    const dir = path.join(UPLOAD_ROOT, projectId)
    fs.mkdirSync(dir, { recursive: true })
    cb(null, dir)
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_')
    cb(null, `${Date.now()}-${safeName}`)
  },
})

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB per file
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) return cb(null, true)
    cb(new Error(`Unsupported file type: ${file.mimetype}. Upload PDF, Word, or Excel files.`))
  },
})

function assignProjectId(req, res, next) {
  req.projectId = randomUUID()
  next()
}

const router = Router()

router.get('/projects', controller.listProjects)
router.post('/projects', assignProjectId, upload.array('files', 20), controller.createProject)
router.get('/projects/:id', controller.getProject)
router.post('/projects/:id/upload', upload.array('files', 20), controller.uploadToProject)
router.post('/projects/:id/analyze', controller.analyzeProject)

export default router