import { Router } from 'express';

import { handleScrapperPriceSync } from '../Controllers/scraperController.js';
import { verifyScrapperRequest } from '../Middleware/scraperAuth.js';

export const scraperRouter: Router = Router();
scraperRouter.post(
    '/scraper/prices',
    verifyScrapperRequest,
    handleScrapperPriceSync
);
