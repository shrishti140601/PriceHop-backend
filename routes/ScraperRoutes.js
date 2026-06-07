import express from 'express';
import { GetReviewUsingLimitedData } from '../controllers/LimitedDataReviewHandler.js';

const router = express.Router();

router.post('/GetReviewUsingLimitedData', GetReviewUsingLimitedData);

export default router;
    