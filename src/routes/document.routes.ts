// src/routes/document.routes.ts
import { Router } from 'express';
import { documentController } from '../controllers/document.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get my documents
router.get('/my-documents', documentController.getMyDocuments.bind(documentController));

// Upload document
router.post('/', documentController.uploadDocument.bind(documentController));

// Get all documents (HR only)
router.get('/', authorize('HR_MANAGER', 'SUPER_ADMIN'), documentController.getAllDocuments.bind(documentController));

// Get document by ID
router.get('/:id', documentController.getDocumentById.bind(documentController));

// Update document
router.put('/:id', documentController.updateDocument.bind(documentController));

// Verify document (HR only)
router.patch('/:id/verify', authorize('HR_MANAGER', 'SUPER_ADMIN'), documentController.verifyDocument.bind(documentController));

// Delete document
router.delete('/:id', documentController.deleteDocument.bind(documentController));

export default router;
