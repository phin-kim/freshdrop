import type { NextFunction, Request, Response } from 'express';

import { prisma } from '../../Config/DB.js';
import { sendInventoryEmail } from '../../Services/inventoryEmailService.js';
import createLogger from '../../Utils/logger.js';

const log = createLogger('sendEmailInventory.ts');
export async function triggerInventoryEmail(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        // const authReq = req as AuthenticatedRequest;
        // const userId = authReq?.user?.id;
        // log.debug('This is the authenticated response', { data: authReq.user });
        // if (!userId) {
        //     throw AppError.unauthorized('Unauthorized user');
        // }
        const { headline, dryRun } = req.body;
        //dry run just count and return
        if (dryRun === true) {
            const count = await prisma.user.count({
                where: {
                    email: { not: null },
                    emailVerified: true,
                    banned: { not: true },
                    discountEmailOptIn: true,
                },
            });
            return res.status(200).json({
                success: true,
                message: `Dry run: Wou;d send to ${count} users`,
                data: {
                    wouldSendTo: count,
                },
            });
        }
        log.info(`Admin  triggered inventory emails`);
        const result = await sendInventoryEmail(
            'Phinehas',
            headline || 'Fresh stock just landed!'
        );
        return res.json({
            success: true,
            message: 'Inventory emails are being sent',
            data: result,
        });
    } catch (error) {
        // Safely handle the unknown error type for TypeScript
        const msg =
            error instanceof Error
                ? error.message
                : 'An unknown error occurred';
        const stack = error instanceof Error ? error.stack : undefined;

        log.error('Trigger inventory email failed', {
            data: {
                message: msg,
                stack: stack,
                error,
            },
        });
        // Pass it to your global error handler
        next(error);
    }
}
