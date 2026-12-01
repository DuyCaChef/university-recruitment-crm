import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Notification, Prisma } from '@prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { QueryNotificationsDto } from '../dto/query-notifications.dto';

export interface CreateNotificationInput {
    userId: string;
    type: string;
    title: string;
    message: string;
    resourceType?: string | null;
    resourceId?: string | null;
    eventKey?: string | null;
}

@Injectable()
export class NotificationService {
    private readonly logger = new Logger(NotificationService.name);

    constructor(private readonly prisma: PrismaService) { }

    /**
     * Public Contract nội bộ cho toàn hệ thống (Module 04, 06, 08, 10...):
     * - Đảm bảo tính lũy đẳng (Idempotency) qua `eventKey` nếu được cung cấp.
     * - Cô lập lỗi (Fault Isolation - BR-NOT-12): Mọi lỗi phát sinh khi ghi thông báo
     *   được ghi log nội bộ và trả về `null`, tuyệt đối không làm hỏng giao dịch nghiệp vụ chính.
     */
    async createNotification(
        input: CreateNotificationInput,
    ): Promise<Notification | null> {
        if (!input.userId?.trim()) {
            this.logger.warn(
                `Bỏ qua gửi thông báo [${input.type}] do thiếu userId người nhận.`,
            );
            return null;
        }

        const normalizedEventKey = input.eventKey?.trim() || null;

        try {
            if (normalizedEventKey) {
                const existing = await this.prisma.notification.findFirst({
                    where: {
                        userId: input.userId,
                        eventKey: normalizedEventKey,
                    },
                });

                if (existing) {
                    return existing;
                }
            }

            return await this.prisma.notification.create({
                data: {
                    userId: input.userId,
                    type: input.type.trim(),
                    title: input.title.trim(),
                    message: input.message.trim(),
                    resourceType: input.resourceType?.trim() || null,
                    resourceId: input.resourceId || null,
                    eventKey: normalizedEventKey,
                    isRead: false,
                    readAt: null,
                },
            });
        } catch (error: unknown) {
            // Bắt xung đột đồng thời nếu 2 tiến trình gửi trùng eventKey cùng thời điểm
            if (
                normalizedEventKey &&
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2002'
            ) {
                return await this.prisma.notification.findFirst({
                    where: {
                        userId: input.userId,
                        eventKey: normalizedEventKey,
                    },
                });
            }

            this.logger.error(
                `Lỗi tạo thông báo [${input.type}] cho userId=${input.userId}: ${error instanceof Error ? error.message : String(error)
                }`,
            );
            return null;
        }
    }

    /**
     * Lấy danh sách thông báo của người dùng hiện tại (có phân trang, lọc isRead và kèm unreadCount).
     */
    async getMyNotifications(userId: string, query: QueryNotificationsDto) {
        const page = query.page ?? 1;
        const limit = query.limit ?? 10;

        const where: Prisma.NotificationWhereInput = {
            userId,
            ...(query.isRead !== undefined ? { isRead: query.isRead } : {}),
        };

        const [total, items, unreadCount] = await this.prisma.$transaction([
            this.prisma.notification.count({ where }),
            this.prisma.notification.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
                select: {
                    id: true,
                    type: true,
                    title: true,
                    message: true,
                    resourceType: true,
                    resourceId: true,
                    isRead: true,
                    readAt: true,
                    createdAt: true,
                },
            }),
            this.prisma.notification.count({
                where: { userId, isRead: false },
            }),
        ]);

        return {
            items,
            unreadCount,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    /**
     * Tra cứu nhanh số lượng thông báo chưa đọc (hiển thị badge trên Header).
     */
    async getUnreadCount(userId: string) {
        const unreadCount = await this.prisma.notification.count({
            where: {
                userId,
                isRead: false,
            },
        });

        return { unreadCount };
    }

    /**
     * Đánh dấu một thông báo là đã đọc (kiểm tra ownership chặt chẽ theo userId).
     */
    async markAsRead(userId: string, notificationId: string) {
        const notification = await this.prisma.notification.findFirst({
            where: {
                id: notificationId,
                userId,
            },
        });

        if (!notification) {
            throw new NotFoundException(
                `Không tìm thấy thông báo với mã định danh ${notificationId}.`,
            );
        }

        if (notification.isRead) {
            return {
                id: notification.id,
                type: notification.type,
                title: notification.title,
                message: notification.message,
                resourceType: notification.resourceType,
                resourceId: notification.resourceId,
                isRead: notification.isRead,
                readAt: notification.readAt,
                createdAt: notification.createdAt,
            };
        }

        return await this.prisma.notification.update({
            where: { id: notification.id },
            data: {
                isRead: true,
                readAt: new Date(),
            },
            select: {
                id: true,
                type: true,
                title: true,
                message: true,
                resourceType: true,
                resourceId: true,
                isRead: true,
                readAt: true,
                createdAt: true,
            },
        });
    }

    /**
     * Đánh dấu tất cả thông báo chưa đọc của người dùng hiện tại thành đã đọc.
     */
    async markAllAsRead(userId: string) {
        const result = await this.prisma.notification.updateMany({
            where: {
                userId,
                isRead: false,
            },
            data: {
                isRead: true,
                readAt: new Date(),
            },
        });

        return {
            updatedCount: result.count,
        };
    }
}