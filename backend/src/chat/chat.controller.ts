import {
  Body,
  Controller,
  Get,
  MessageEvent,
  Param,
  Post,
  Query,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';
import {
  Observable,
  filter,
  interval,
  map,
  merge,
  takeUntil,
  timer,
} from 'rxjs';
import { JwtAuthGuard } from '../auth/guard/jwt-auth.guard';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import type { CurrentUserProfile } from '../auth/decorator/current-user.decorator';
import { ChatService } from './chat.service';

class StartChatDto {
  @IsString() @MinLength(1) @MaxLength(100) userId: string;
}
class SendMessageDto {
  @IsString() @MinLength(1) @MaxLength(4000) content: string;
}

@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chat: ChatService) {}
  @Get('users') users(
    @CurrentUser() user: CurrentUserProfile,
    @Query('q') q = '',
  ) {
    return this.chat.searchUsers(user.id, q);
  }
  @Get('requests') requests(@CurrentUser() user: CurrentUserProfile) {
    return this.chat.requests(user.id);
  }
  @Post('requests') request(
    @CurrentUser() user: CurrentUserProfile,
    @Body() body: StartChatDto,
  ) {
    return this.chat.request(user.id, body.userId);
  }
  @Post('requests/:id/accept') accept(
    @CurrentUser() user: CurrentUserProfile,
    @Param('id') id: string,
  ) {
    return this.chat.respond(user.id, id, true);
  }
  @Post('requests/:id/decline') decline(
    @CurrentUser() user: CurrentUserProfile,
    @Param('id') id: string,
  ) {
    return this.chat.respond(user.id, id, false);
  }
  @Get('conversations') conversations(@CurrentUser() user: CurrentUserProfile) {
    return this.chat.list(user.id);
  }
  @Post('conversations') start(
    @CurrentUser() user: CurrentUserProfile,
    @Body() body: StartChatDto,
  ) {
    return this.chat.start(user.id, body.userId);
  }
  @Get('conversations/:id/messages') messages(
    @CurrentUser() user: CurrentUserProfile,
    @Param('id') id: string,
  ) {
    return this.chat.messages(id, user.id);
  }
  @Post('conversations/:id/messages') send(
    @CurrentUser() user: CurrentUserProfile,
    @Param('id') id: string,
    @Body() body: SendMessageDto,
  ) {
    return this.chat.send(id, user.id, body.content);
  }
  @Sse('events') events(
    @CurrentUser() user: CurrentUserProfile,
  ): Observable<MessageEvent> {
    return merge(
      this.chat.events.pipe(
        filter((event) => event.recipients.includes(user.id)),
        map((event) => ({
          data: { conversationId: event.conversationId, changed: true },
        })),
      ),
      interval(20000).pipe(map(() => ({ data: { heartbeat: true } }))),
    ).pipe(takeUntil(timer(60000)));
  }
}
