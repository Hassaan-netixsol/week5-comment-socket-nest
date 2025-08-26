import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { User } from '../common/types';

@Injectable()
export class AuthService {
  private users: User[] = [];
  private nextId = 1;
  private JWT_SECRET = process.env.JWT_SECRET || 'very-secret';

  async register(username: string, password: string, name?: string) {
    if (this.users.find(u => u.username === username)) {
      throw new Error('User exists');
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user: User = {
      id: String(this.nextId++),
      username,
      passwordHash,
      name: name || username,
    };
    this.users.push(user);
    return this.signToken(user);
  }

  async validateUser(username: string, password: string) {
    const user = this.users.find(u => u.username === username);
    if (!user) return null;
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return null;
    return user;
  }

  signToken(user: User) {
    const payload = { sub: user.id, username: user.username, name: user.name };
    return jwt.sign(payload, this.JWT_SECRET, { expiresIn: '7d' });
  }

  verifyToken(token: string) {
    try {
      return jwt.verify(token, this.JWT_SECRET) as any;
    } catch (err) {
      return null;
    }
  }

  // optional seed
  seedTestUser() {
    (async () => {
      try {
        await this.register('alice', 'password', 'Alice');
        await this.register('bob', 'password', 'Bob');
        console.log('Seeded users: alice, bob (password)');
      } catch {}
    })();
  }

  getUserById(id: string) {
    return this.users.find(u => u.id === id) || null;
  }
}
