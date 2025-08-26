import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as process from 'process';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: process.env.FRONTEND_URL || '*',
    credentials: true,
  });
  const port = parseInt(process.env.PORT || '3001', 10);
  await app.listen(port);
  console.log(`Server listening on ${port}`);
}
bootstrap();
