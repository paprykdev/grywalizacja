import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { describe, it, expect, beforeEach, jest } from '@jest/globals';

import { PrismaService } from '../prisma/prisma.service';

// @swc/jest does not hoist jest.mock() above static imports,
// so we mock password.util before loading AuthService with require()
const verifyPasswordMock =
  jest.fn<(hash: string, plain: string) => Promise<boolean>>();

jest.mock('./password.util', () => ({
  verifyPassword: verifyPasswordMock,
}));

const { AuthService } = require('./auth.service');

const prismaMock = {
  user: {
    findUnique: jest.fn<(args: unknown) => Promise<unknown>>(),
    update: jest.fn<(args: unknown) => Promise<unknown>>(),
  },
};

// A normal, active user. Each test changes only the fields it cares about.
const activeUser = {
  id: 1,
  email: 'student@example.com',
  firstName: 'Student',
  lastName: 'User',
  role: 'STUDENT',
  status: 'ACTIVE',
  passwordHash: 'fake-hash',
  failedLoginAttempts: 0,
  lockedUntil: null as Date | null,
};

const loginDto = { email: 'student@example.com', password: 'Password123!' };

describe('AuthService', () => {
  let service: InstanceType<typeof AuthService>;

  beforeEach(async () => {
    // Clears calls and fake answers from the previous test
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  describe('login', () => {
    it('returns the user without passwordHash and normalizes the email', async () => {
      prismaMock.user.findUnique.mockResolvedValue(activeUser);
      verifyPasswordMock.mockResolvedValue(true);

      const result = await service.login({
        email: '  Student@EXAMPLE.com ',
        password: 'Password123!',
      });

      expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'student@example.com' },
      });
      expect(result).toEqual({
        id: 1,
        email: 'student@example.com',
        firstName: 'Student',
        lastName: 'User',
        role: 'STUDENT',
        status: 'ACTIVE',
      });
      expect(result).not.toHaveProperty('passwordHash');
      // Nothing to reset, so no database write
      expect(prismaMock.user.update).not.toHaveBeenCalled();
    });

    it('resets failedLoginAttempts after a successful login', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        ...activeUser,
        failedLoginAttempts: 3,
      });
      verifyPasswordMock.mockResolvedValue(true);

      await service.login(loginDto);

      expect(prismaMock.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    });

    it('clears an expired lock after a successful login', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        ...activeUser,
        failedLoginAttempts: 5,
        lockedUntil: new Date(Date.now() - 60 * 1000),
      });
      verifyPasswordMock.mockResolvedValue(true);

      await service.login(loginDto);

      expect(prismaMock.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    });

    it('throws UnauthorizedException when the user does not exist', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      await expect(service.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(verifyPasswordMock).not.toHaveBeenCalled();
    });

    it('counts a wrong password and throws UnauthorizedException', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        ...activeUser,
        failedLoginAttempts: 1,
      });
      verifyPasswordMock.mockResolvedValue(false);

      await expect(service.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(prismaMock.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { failedLoginAttempts: 2, lockedUntil: null },
      });
    });

    it('locks the account for 15 minutes on the 5th wrong password', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        ...activeUser,
        failedLoginAttempts: 4,
      });
      verifyPasswordMock.mockResolvedValue(false);

      await expect(service.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );

      const updateArgs = prismaMock.user.update.mock.calls[0]?.[0] as {
        data: { failedLoginAttempts: number; lockedUntil: Date };
      };
      expect(updateArgs.data.failedLoginAttempts).toBe(5);

      const minutesLocked =
        (updateArgs.data.lockedUntil.getTime() - Date.now()) / 60000;
      expect(minutesLocked).toBeGreaterThan(14.9);
      expect(minutesLocked).toBeLessThanOrEqual(15);
    });

    it('starts counting from 1 when a wrong password follows an expired lock', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        ...activeUser,
        failedLoginAttempts: 5,
        lockedUntil: new Date(Date.now() - 60 * 1000),
      });
      verifyPasswordMock.mockResolvedValue(false);

      await expect(service.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(prismaMock.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { failedLoginAttempts: 1, lockedUntil: null },
      });
    });

    it('throws ForbiddenException while locked, even with the correct password', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        ...activeUser,
        failedLoginAttempts: 5,
        lockedUntil: new Date(Date.now() + 10 * 60 * 1000),
      });
      verifyPasswordMock.mockResolvedValue(true);

      await expect(service.login(loginDto)).rejects.toThrow(ForbiddenException);
      expect(prismaMock.user.update).not.toHaveBeenCalled();
    });

    it('throws ForbiddenException for a BLOCKED account', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        ...activeUser,
        status: 'BLOCKED',
      });
      verifyPasswordMock.mockResolvedValue(true);

      await expect(service.login(loginDto)).rejects.toThrow(ForbiddenException);
    });

    it('throws ForbiddenException for a PENDING_APPROVAL account', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        ...activeUser,
        status: 'PENDING_APPROVAL',
      });
      verifyPasswordMock.mockResolvedValue(true);

      await expect(service.login(loginDto)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getMe', () => {
    it('returns the user without passwordHash when the user is ACTIVE', async () => {
      prismaMock.user.findUnique.mockResolvedValue(activeUser);

      const result = await service.getMe(1);

      expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
      });
      expect(result).toEqual({
        id: 1,
        email: 'student@example.com',
        firstName: 'Student',
        lastName: 'User',
        role: 'STUDENT',
        status: 'ACTIVE',
      });
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('throws UnauthorizedException when the user does not exist', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      await expect(service.getMe(999)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when the user is not ACTIVE', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        ...activeUser,
        status: 'BLOCKED',
      });

      await expect(service.getMe(1)).rejects.toThrow(UnauthorizedException);
    });
  });
});
