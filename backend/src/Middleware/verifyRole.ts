import type { RequestHandler } from 'express';

import type { AuthenticatedRequest } from '../Types/auth.js';
import AppError from '../Utils/appError.js';

export const verifyRole = (allowedRoles: string[]): RequestHandler => {
    return (req, _res, next): void => {
        const user = (req as AuthenticatedRequest).user;

        if (!user) {
            next(AppError.unauthorized('Authentication is required'));
            return;
        }
        if (!user.role || !allowedRoles.includes(user.role)) {
            next(AppError.forbidden('Access denied: insufficient permissions'));
            return;
        }

        next();
    };
};
