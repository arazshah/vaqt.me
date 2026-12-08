import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { createZodDto, ZodValidationPipe } from 'nestjs-zod';
import { z } from 'zod';
import { prisma } from '@vaqt/db';
import { ADMIN_LOGIN, SystemRole } from '@vaqt/shared';
import { Roles } from '../common/decorators/roles.decorator';
import { toAdminDirectoryEntry } from '../auth/user-view';

class ListUsersDto extends createZodDto(
  z.object({
    page: z.number().int().min(1).max(10000000),
  }),
) {}

@Controller('admin/users')
@Roles(SystemRole.ADMIN)
export class AdminUsersController {
  @Post('growth')
  @HttpCode(200)
  async growth() {
    const active = { status: 'ACTIVE', username: { not: null } } as const;
    const publishedTotal = await prisma.user.count({ where: active });
    const periods = await Promise.all(
      [7, 30].map(async (days) => {
        const since = new Date(Date.now() - days * 86_400_000);
        const published = { ...active, cardPublishedAt: { gte: since } };
        const [newCards, referredCards, engagedCards, referralClicks] =
          await Promise.all([
            prisma.user.count({ where: published }),
            prisma.user.count({
              where: { ...published, cardReferral: { not: null } },
            }),
            prisma.user.count({
              where: {
                ...active,
                cardEvents: {
                  some: {
                    createdAt: { gte: since },
                    type: { in: ['link_click', 'save_contact', 'book_click'] },
                  },
                },
              },
            }),
            prisma.cardEvent.count({
              where: { type: 'referral_click', createdAt: { gte: since } },
            }),
          ]);
        return { days, newCards, referredCards, engagedCards, referralClicks };
      }),
    );
    return { publishedTotal, periods };
  }

  @Post('list')
  @HttpCode(200)
  async list(@Body(new ZodValidationPipe(ListUsersDto)) body: ListUsersDto) {
    const pageSize = 25;
    const rows = await prisma.user.findMany({
      where: { OR: [{ email: null }, { email: { not: ADMIN_LOGIN } }] },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (body.page - 1) * pageSize,
      take: pageSize + 1,
      select: {
        id: true,
        displayName: true,
        username: true,
        email: true,
        phone: true,
        createdAt: true,
      },
    });
    return {
      hasMore: rows.length > pageSize,
      accounts: rows.slice(0, pageSize).map(toAdminDirectoryEntry),
    };
  }
}
