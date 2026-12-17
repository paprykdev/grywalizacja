import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { AuthUser, LoginDto } from '@repo/api';

import { PrismaService } from '../prisma/prisma.service';
import { verifyPassword } from './password.util';

// After this many wrong passwords in a row, the account gets locked
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_TIME_IN_MS = 15 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async login(dto: LoginDto): Promise<AuthUser> {
    // Emails are stored in lowercase, so normalize before the lookup
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    // One message for every failure, so attackers can't tell which emails exist
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // A locked account is rejected before the password is checked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new ForbiddenException(
        'Account is temporarily locked. Try again in 15 minutes.',
      );
    }

    const passwordIsValid = await verifyPassword(
      user.passwordHash,
      dto.password,
    );

    if (!passwordIsValid) {
      // If an old lock has already expired, start counting from 1 again
      let attempts = user.failedLoginAttempts + 1;
      if (user.lockedUntil && user.lockedUntil <= new Date()) {
        attempts = 1;
      }

      if (attempts >= MAX_FAILED_ATTEMPTS) {
        await this.prisma.user.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: attempts,
            lockedUntil: new Date(Date.now() + LOCK_TIME_IN_MS),
          },
        });
      } else {
        await this.prisma.user.update({
          where: { id: user.id },
          data: { failedLoginAttempts: attempts, lockedUntil: null },
        });
      }

      // Same message as an unknown email
      throw new UnauthorizedException('Invalid email or password');
    }

    // Checked after the password, so only the real owner learns the status
    // (this rejects BLOCKED, PENDING_APPROVAL, PENDING_ACTIVATION and REJECTED)
    if (user.status !== 'ACTIVE') {
      throw new ForbiddenException('Account is not active');
    }

    // Correct password: forget earlier failed attempts and old locks
    if (user.failedLoginAttempts > 0 || user.lockedUntil !== null) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    }

    // Pick fields one by one so passwordHash can never leak
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
    };
  }

  async getMe(userId: number): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    // Re-check the database, so a blocked or deleted user loses access at once
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException();
    }

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
    };
  }
}
