import { Router } from 'express'
import * as controller from './controller.js'
import { asyncHandler } from '../../utils/asyncHandler.js'

const router = Router()

// Full knowledge base for a project: GET /api/v1/knowledge-base?projectId=...
router.get('/', asyncHandler(controller.getFullKnowledgeBase))

// Category-specific reads.
router.get('/company', asyncHandler(controller.listCategoryHandler('company')))
router.get('/technologies', asyncHandler(controller.listCategoryHandler('technology')))
router.get('/services', asyncHandler(controller.listCategoryHandler('service')))
router.get('/certifications', asyncHandler(controller.listCategoryHandler('certification')))
router.get('/departments', asyncHandler(controller.listCategoryHandler('department')))
router.get('/policies', asyncHandler(controller.listCategoryHandler('policy')))
router.get('/projects', asyncHandler(controller.listCategoryHandler('pastProject'))) // "past projects"
router.get('/proposal-templates', asyncHandler(controller.listCategoryHandler('proposalTemplate')))

// Trigger rule-based extraction on an already-uploaded document.
router.post('/documents/:documentId/extract', asyncHandler(controller.extractFromDocument))

// Generic create/update/delete — the record's category is given via
// body.type (POST/PUT) or resolved automatically from the id (PUT/DELETE).
router.post('/', asyncHandler(controller.createRecord))
router.put('/:id', asyncHandler(controller.updateRecord))
router.delete('/:id', asyncHandler(controller.deleteRecord))

export default router
