import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { createZodDto, ZodValidationPipe } from 'nestjs-zod';
import {
  cardContactSchema,
  guestHistorySchema,
  guestMessageSchema,
  inboxPageSchema,
  ownerReplySchema,
  ownerReadSchema,
  ownerThreadSchema,
} from '@vaqt/shared';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AccessTokenPayload } from '../auth/session/token.service';
import { Public } from '../common/decorators/public.decorator';
import { CardMessagingService } from './card-messaging.service';

class ContactDto extends createZodDto(cardContactSchema) {}
class GuestHistoryDto extends createZodDto(guestHistorySchema) {}
class GuestMessageDto extends createZodDto(guestMessageSchema) {}
class InboxPageDto extends createZodDto(inboxPageSchema) {}
class OwnerThreadDto extends createZodDto(ownerThreadSchema) {}
class OwnerReadDto extends createZodDto(ownerReadSchema) {}
class OwnerReplyDto extends createZodDto(ownerReplySchema) {}

@Controller('card-messaging')
export class CardMessagingController {
  constructor(private readonly messaging: CardMessagingService) {}

  @Post('me/settings')
  settings(@CurrentUser() user: AccessTokenPayload) {
    return this.messaging.settings(user.sub);
  }

  @Post('me/settings/update')
  update(
    @CurrentUser() user: AccessTokenPayload,
    @Body(new ZodValidationPipe(ContactDto)) body: ContactDto,
  ) {
    return this.messaging.updateSettings(user.sub, body);
  }

  @Post('me/heartbeat')
  heartbeat(@CurrentUser() user: AccessTokenPayload) {
    return this.messaging.heartbeat(user.sub);
  }

  @Post('me/unread')
  unread(@CurrentUser() user: AccessTokenPayload) {
    return this.messaging.unreadCount(user.sub);
  }

  @Post('me/inbox')
  inbox(
    @CurrentUser() user: AccessTokenPayload,
    @Body(new ZodValidationPipe(InboxPageDto)) body: InboxPageDto,
  ) {
    return this.messaging.inbox(user.sub, body.page);
  }

  @Post('me/thread')
  thread(
    @CurrentUser() user: AccessTokenPayload,
    @Body(new ZodValidationPipe(OwnerThreadDto)) body: OwnerThreadDto,
  ) {
    return this.messaging.ownerHistory(user.sub, body.threadId, body.before);
  }

  @Post('me/read')
  read(
    @CurrentUser() user: AccessTokenPayload,
    @Body(new ZodValidationPipe(OwnerReadDto)) body: OwnerReadDto,
  ) {
    return this.messaging.ownerRead(user.sub, body.threadId, body.through);
  }

  @Post('me/reply')
  reply(
    @CurrentUser() user: AccessTokenPayload,
    @Body(new ZodValidationPipe(OwnerReplyDto)) body: OwnerReplyDto,
  ) {
    return this.messaging.ownerReply(user.sub, body.threadId, body.body);
  }

  @Public()
  @Get(':username/presence')
  @Header('Cache-Control', 'no-store')
  presence(@Param('username') username: string) {
    return this.messaging.presence(username);
  }

  @Public()
  @Post(':username/history')
  history(
    @Param('username') username: string,
    @Body(new ZodValidationPipe(GuestHistoryDto)) body: GuestHistoryDto,
  ) {
    return this.messaging.guestHistory(username, body.guestToken, body.before);
  }

  @Public()
  @Post(':username/send')
  send(
    @Param('username') username: string,
    @Req() req: Request,
    @Body(new ZodValidationPipe(GuestMessageDto)) body: GuestMessageDto,
  ) {
    return this.messaging.guestSend(username, req.ip ?? 'unknown', body);
  }
}
