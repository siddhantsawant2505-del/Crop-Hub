import express from 'express';
import { getRecommendations, downloadPlanPdf } from '../controllers/fathomController.js';
import { optionalProtect } from '../middleware/auth.js';

const router = express.Router();

router.post('/recommend', optionalProtect, getRecommendations);
router.post('/plan-pdf', optionalProtect, downloadPlanPdf);

export default router;
