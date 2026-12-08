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
