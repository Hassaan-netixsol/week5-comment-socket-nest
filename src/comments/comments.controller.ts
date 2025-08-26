import { Controller, Get, Post, Body, Headers } from '@nestjs/common';
import { CommentsGateway } from './comments.gateway';
import { AuthService } from '../auth/auth.service';

@Controller('comments')
export class CommentsController {
  constructor(
    private gateway: CommentsGateway,
    private auth: AuthService,
  ) {}

  @Get()
  getAll() {
    return this.gateway.getAllComments();
  }

  @Post()
  add(@Body() body: { text: string }, @Headers('authorization') auth?: string) {
    const token = (auth || '').replace('Bearer ', '');
    const payload = this.auth.verifyToken(token);
    if (!payload) return { error: 'Unauthorized' };
    const comment = this.gateway.createCommentFromHttp(body.text, payload);
    return comment;
  }
}
