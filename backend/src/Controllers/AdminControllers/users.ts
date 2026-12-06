import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';

import { prisma } from '../../Config/DB.js';
import type { AuthenticatedRequest } from '../../Types/auth.js';
import AppError from '../../Utils/appError.js';
import createLogger from '../../Utils/logger.js';

const log = createLogger('AdminUsers.ts');

function getAdminId(req: Request): string {
    const adminId = (req as AuthenticatedRequest).user?.id;
    if (!adminId) {
        throw AppError.unauthorized('Authentication is required');
    }
    return adminId;
}

function getUserId(req: Request): string {
    const userId = req.params.id;
    if (typeof userId !== 'string' || !userId.trim()) {
        throw AppError.badRequest('A valid user ID is required');
    }
    return userId;
}

export async function getAdminUsers(
    req: Request,
    res: Response
): Promise<Response> {
    const page = Math.max(1, Number.parseInt(req.query.page as string, 10) || 1);
    const limit = Math.min(
        50,
        Math.max(1, Number.parseInt(req.query.limit as string, 10) || 10)
    );
    const search =
        typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const where = search
        ? {
              OR: [
                  { name: { contains: search, mode: 'insensitive' as const } },
                  { email: { contains: search, mode: 'insensitive' as const } },
              ],
          }
        : {};

    try {
        const [users, total] = await Promise.all([
            prisma.user.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                    banned: true,
                    banReason: true,
                    createdAt: true,
                    wallet: { select: { balance: true, currency: true } },
                    _count: { select: { Order: true } },
                    Order: {
                        orderBy: { createdAt: 'desc' },
                        take: 5,
                        select: {
                            id: true,
                            reference: true,
                            status: true,
                            createdAt: true,
                            rider: { select: { name: true } },
                        },
                    },
                },
            }),
            prisma.user.count({ where }),
        ]);

        return res.status(200).json({
            success: true,
            data: {
                users: users.map(({ wallet, _count, Order, ...user }) => ({
                    ...user,
                    walletBalance: wallet[0]?.balance ?? 0,
                    currency: wallet[0]?.currency ?? 'KES',
                    orderCount: _count.Order,
                    recentOrders: Order,
                })),
                pagination: {
                    total,
                    page,
                    limit,
                    totalPages: Math.ceil(total / limit),
                },
            },
        });
    } catch (error) {
        log.error('Unable to fetch users for admin dashboard', {
            data: { error },
        });
        throw AppError.database('Unable to fetch users for admin dashboard');
    }
}

export async function creditUserWallet(
    req: Request,
    res: Response
): Promise<Response> {
    const adminId = getAdminId(req);
    const userId = getUserId(req);
    const { amount, reason } = req.body as {
        amount?: unknown;
        reason?: unknown;
    };

    if (
        typeof amount !== 'number' ||
        !Number.isFinite(amount) ||
        amount <= 0 ||
        Math.round(amount * 100) !== amount * 100
    ) {
        throw AppError.badRequest(
            'Credit amount must be a positive amount with up to two decimal places'
        );
    }
    if (
        typeof reason !== 'string' ||
        !reason.trim() ||
        reason.trim().length > 500
    ) {
        throw AppError.badRequest(
            'A credit reason of 1 to 500 characters is required'
        );
    }

    try {
        const result = await prisma.$transaction(async (tx) => {
            const user = await tx.user.findUnique({
                where: { id: userId },
                select: { id: true },
            });
            if (!user) {
                throw AppError.notFound('User not found');
            }

            const wallet = await tx.wallet.upsert({
                where: { userId },
                update: { balance: { increment: amount } },
                create: { userId, balance: amount, currency: 'KES' },
            });
            const transaction = await tx.walletTransaction.create({
                data: {
                    walletId: wallet.id,
                    amount,
                    type: 'ADMIN_CREDIT',
                    status: 'SUCCESS',
                    transactionStatus: 'SUCCESS',
                    reference: `PLATFORM-CREDIT-${randomUUID()}`,
                    description: `Credited by platform: ${reason.trim()}`,
                    creditedById: adminId,
                    completedAt: new Date(),
                },
            });

            return { balance: wallet.balance, transaction };
        });

        return res.status(200).json({
            success: true,
            message: 'Wallet credited successfully',
            data: result,
        });
    } catch (error) {
        if (error instanceof AppError) {
            throw error;
        }
        log.error('Unable to credit user wallet', { data: { error, userId } });
        throw AppError.database('Unable to credit user wallet');
    }
}

export async function banAdminUser(
    req: Request,
    res: Response
): Promise<Response> {
    const adminId = getAdminId(req);
    const userId = getUserId(req);
    const { reason } = req.body as { reason?: unknown };
    if (
        typeof reason !== 'string' ||
        !reason.trim() ||
        reason.trim().length > 500
    ) {
        throw AppError.badRequest(
            'A ban reason of 1 to 500 characters is required'
        );
    }
    if (adminId === userId) {
        throw AppError.badRequest('You cannot ban your own account');
    }

    try {
        const user = await prisma.$transaction(async (tx) => {
            const target = await tx.user.findUnique({
                where: { id: userId },
                select: { id: true, role: true },
            });
            if (!target) {
                throw AppError.notFound('User not found');
            }
            if (target.role === 'admin') {
                throw AppError.badRequest(
                    'Administrator accounts cannot be banned here'
                );
            }

            const updatedUser = await tx.user.update({
                where: { id: userId },
                data: {
                    banned: true,
                    banReason: reason.trim(),
                    banExpires: null,
                },
                select: { id: true, banned: true, banReason: true },
            });
            await tx.session.deleteMany({ where: { userId } });
            return updatedUser;
        });

        return res.status(200).json({
            success: true,
            message: 'User banned successfully',
            data: user,
        });
    } catch (error) {
        if (error instanceof AppError) {
            throw error;
        }
        log.error('Unable to ban user', { data: { error, userId } });
        throw AppError.database('Unable to ban user');
    }
}

export async function unbanAdminUser(
    req: Request,
    res: Response
): Promise<Response> {
    const userId = getUserId(req);
    try {
        const target = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, role: true },
        });
        if (!target) {
            throw AppError.notFound('User not found');
        }
        if (target.role === 'admin') {
            throw AppError.badRequest(
                'Administrator accounts cannot be changed here'
            );
        }

        const user = await prisma.user.update({
            where: { id: userId },
            data: { banned: false, banReason: null, banExpires: null },
            select: { id: true, banned: true, banReason: true },
        });
        return res.status(200).json({
            success: true,
            message: 'User unbanned successfully',
            data: user,
        });
    } catch (error) {
        if (error instanceof AppError) {
            throw error;
        }
        log.error('Unable to unban user', { data: { error, userId } });
        throw AppError.database('Unable to unban user');
    }
}
