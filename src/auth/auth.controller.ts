import { Controller, Post, Body, Get, Headers } from '@nestjs/common';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {
    this.authService.seedTestUser();
  }

  @Post('register')
  async register(@Body() body: { username: string; password: string; name?: string; }) {
    try {
      const token = await this.authService.register(body.username, body.password, body.name);
      return { token };
    } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
    }
  }

  @Post('login')
  async login(@Body() body: { username: string; password: string; }) {
    const user = await this.authService.validateUser(body.username, body.password);
    if (!user) return { error: 'Invalid credentials' };
    const token = this.authService.signToken(user);
    return { token };
  }

  @Get('me')
  me(@Headers('authorization') auth?: string) {
    const token = (auth || '').replace('Bearer ', '');
    const payload = this.authService.verifyToken(token);
    return payload || { error: 'Invalid token' };
  }
}
