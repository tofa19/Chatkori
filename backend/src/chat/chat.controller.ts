import {
  Body,
  Controller,
  Get,
  Patch,
  MessageEvent,
  Param,
  Post,
  Query,
  Sse,
  UseGuards,
} from '@nestjs/common';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  Observable,
  filter,
  defer,
  finalize,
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
  @IsOptional() @IsString() @MaxLength(100) replyToId?: string;
}

class GroupDto {
  @IsString() @MinLength(1) @MaxLength(60) name: string;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(19)
  @IsString({ each: true })
  memberIds: string[];
}
class PinDto {
  @IsBoolean() pinned: boolean;
}
class ReactionDto {
  @IsString() @MaxLength(20) emoji: string;
}

class ProfileDto {
  @IsString() @MaxLength(160) bio: string;
  @IsString() @MaxLength(10) avatar: string;
}
class ThemeDto {
  @IsString() @MaxLength(20) theme: string;
}
class HighlightDto {
  @IsOptional() @IsString() @MaxLength(100) messageId: string | null;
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
  @Get('profile/:id') profile(@Param('id') id: string) {
    return this.chat.profile(id);
  }
  @Patch('profile') updateProfile(
    @CurrentUser() user: CurrentUserProfile,
    @Body() body: ProfileDto,
  ) {
    return this.chat.updateProfile(user.id, body.bio, body.avatar);
  }
  @Post('groups/:id/remove') removeMember(
    @CurrentUser() user: CurrentUserProfile,
    @Param('id') id: string,
    @Body() body: StartChatDto,
  ) {
    return this.chat.removeMember(id, user.id, body.userId);
  }
  @Get('contacts') contacts(@CurrentUser() user: CurrentUserProfile) {
    return this.chat.contacts(user.id);
  }
  @Post('groups') group(
    @CurrentUser() user: CurrentUserProfile,
    @Body() body: GroupDto,
  ) {
    return this.chat.createGroup(user.id, body.name, body.memberIds);
  }
  @Post('groups/:id/members') addMember(
    @CurrentUser() user: CurrentUserProfile,
    @Param('id') id: string,
    @Body() body: StartChatDto,
  ) {
    return this.chat.addMember(id, user.id, body.userId);
  }
  @Post('groups/:id/leave') leave(
    @CurrentUser() user: CurrentUserProfile,
    @Param('id') id: string,
  ) {
    return this.chat.leaveGroup(id, user.id);
  }
  @Post('conversations/:id/read') read(
    @CurrentUser() user: CurrentUserProfile,
    @Param('id') id: string,
  ) {
    return this.chat.markRead(id, user.id);
  }
  @Post('conversations/:id/pin') pin(
    @CurrentUser() user: CurrentUserProfile,
    @Param('id') id: string,
    @Body() body: PinDto,
  ) {
    return this.chat.pin(id, user.id, body.pinned);
  }
  @Post('conversations/:id/theme') theme(
    @CurrentUser() user: CurrentUserProfile,
    @Param('id') id: string,
    @Body() body: ThemeDto,
  ) {
    return this.chat.setTheme(id, user.id, body.theme);
  }
  @Post('conversations/:id/highlight') highlight(
    @CurrentUser() user: CurrentUserProfile,
    @Param('id') id: string,
    @Body() body: HighlightDto,
  ) {
    return this.chat.highlight(id, user.id, body.messageId ?? null);
  }
  @Post('conversations/:id/typing') typing(
    @CurrentUser() user: CurrentUserProfile,
    @Param('id') id: string,
  ) {
    return this.chat.typing(id, user.id, user.username);
  }
  @Post('conversations/:id/messages/:messageId/reactions') react(
    @CurrentUser() user: CurrentUserProfile,
    @Param('id') id: string,
    @Param('messageId') messageId: string,
    @Body() body: ReactionDto,
  ) {
    return this.chat.react(id, messageId, user.id, body.emoji);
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
    return this.chat.send(id, user.id, body.content, body.replyToId);
  }
  @Sse('events') events(
    @CurrentUser() user: CurrentUserProfile,
  ): Observable<MessageEvent> {
    return defer(() => {
      const disconnect = this.chat.connect(user.id);
      return merge(
        this.chat.events.pipe(
          filter((event) => event.recipients.includes(user.id)),
          map((event) => ({
            data: {
              conversationId: event.conversationId,
              changed: !event.typing,
              typing: event.typing,
            },
          })),
        ),
        interval(20000).pipe(map(() => ({ data: { heartbeat: true } }))),
      ).pipe(takeUntil(timer(60000)), finalize(disconnect));
    });
  }
}
