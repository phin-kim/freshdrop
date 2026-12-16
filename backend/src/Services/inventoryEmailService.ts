import { prisma } from '../Config/DB.js';
import AppError from '../Utils/appError.js';
import createLogger from '../Utils/logger.js';
import emailService from './emailService.js';

const log = createLogger('inventoryEmailService.ts');
const TEMPLATE_ID = Number(process.env.BREVO_INVENTORY_TEMPLATE_ID);
const BATCH_SIZE = 40; // send 50 emails at a time
const CONCURRENCY = 5; // send 5 emails simultaneously

export interface SendResult {
    totalOptedIn: number;
    sent: number;
    failed: number;
}
async function* getOptedInUsers() {
    let cursor: string | undefined;
    while (true) {
        const users = await prisma.user.findMany({
            take: 100,
            ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
            where: {
                email: { not: null },
                emailVerified: true,
                banned: { not: true },
                discountEmailOptIn: true,
            },
            select: {
                id: true,
                email: true,
                name: true,
            },
            orderBy: {
                id: 'asc',
            },
        });
        if (users.length === 0) return;
        cursor = users[users.length - 1].id;

        for (const user of users) yield user;
    }
}
export async function sendInventoryEmail(
    adminId: string,
    headline: string
): Promise<SendResult> {
    if (!TEMPLATE_ID) {
        throw AppError.badRequest('Inventory Template Id is required');
    }
    const result: SendResult = { totalOptedIn: 0, sent: 0, failed: 0 };
    //fetch recipients
    const recipients: {
        id: string;
        email: string | null;
        name: string | null;
    }[] = [];
    for await (const user of getOptedInUsers()) {
        if (user.email) recipients.push(user);
    }
    result.totalOptedIn = recipients.length;
    log.debug('This are th recipients', { data: { recipients } });
    if (recipients.length === 0) {
        log.info('No Opted in recipients found, skipping send');
        return result;
    }
    for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
        const chunk = recipients.slice(i, 1 + BATCH_SIZE);
        for (let j = 0; j < chunk.length; j += CONCURRENCY) {
            const slice = chunk.slice(j, j + CONCURRENCY);
            const sendPromises = slice.map((user) =>
                emailService.sendEmail({
                    to: user.email!,
                    templateId: TEMPLATE_ID,
                    params: {
                        firstName: user.name ?? 'there',
                        headline: headline,
                        shopUrl: 'https://www.freshdrop.co.ke/discovery',
                        unsubscribeUrl: `${process.env.FRESHDROP_URL}/unsubscribe?uid=${user.id}`,
                    },
                })
            );
            const responses = await Promise.allSettled(sendPromises);
            for (const res of responses) {
                if (res.status === 'fulfilled') result.sent++;
                else {
                    result.failed++;
                    log.error('Failed to send email to user', {
                        data: res.reason,
                    });
                }
            }
        }
    }
    await prisma.inventoryEmailRun.create({
        data: {
            triggeredById: adminId,
            headline: headline,
            totalOptedIn: result.totalOptedIn,
            sent: result.sent,
            failed: result.failed,
        },
    });
    log.highlight('Inventory email blast completed', { data: { result } });
    return result;
}
