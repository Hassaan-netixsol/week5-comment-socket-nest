import { Module } from '@nestjs/common';
// import { AuthModule } from './auth/auth.module';/
import { CommentsModule } from './comments/comments.module';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [AuthModule, CommentsModule],
})
export class AppModule {}
