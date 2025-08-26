import { Module } from '@nestjs/common';
import { CommentsGateway } from './comments.gateway';
// import { CommentsController } from './comments.controller';
import { AuthModule } from '../auth/auth.module';
import { CommentsController } from './comments.controller';

@Module({
  imports: [AuthModule],
  providers: [CommentsGateway],
  controllers: [CommentsController],
  exports: [CommentsGateway],
})
export class CommentsModule {}
