import { BadRequestException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto';
import { AuthService } from './auth.service';

describe('registration safeguards', () => {
  const credentials = {
    username: 'Alice',
    email: 'alice@example.com',
    password: 'long-enough-password',
  };
  const prisma = {
    $queryRaw: jest.fn(),
    user: { findUnique: jest.fn(), create: jest.fn() },
  };
  const service = new AuthService(
    prisma as unknown as PrismaService,
    { sign: jest.fn() } as unknown as JwtService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.user.findUnique.mockResolvedValue(null);
  });

  it('trims usernames before validation and rejects whitespace-only names', async () => {
    const valid = plainToInstance(RegisterDto, {
      ...credentials,
      username: '  Alice  ',
    });
    expect(await validate(valid)).toHaveLength(0);
    expect(valid.username).toBe('Alice');
    const blank = plainToInstance(RegisterDto, {
      ...credentials,
      username: '   ',
    });
    expect(await validate(blank)).not.toHaveLength(0);
  });

  it('rejects a normalized username match before creating an account', async () => {
    prisma.$queryRaw.mockResolvedValue([{ id: 'existing-user' }]);
    await expect(service.register(credentials)).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('rejects passwords longer than bcrypt supports in bytes', async () => {
    await expect(
      service.register({ ...credentials, password: 'é'.repeat(37) }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('reports a conflict when a concurrent registration wins the unique constraint', async () => {
    prisma.user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique constraint', {
        code: 'P2002',
        clientVersion: '6.19.3',
      }),
    );
    await expect(service.register(credentials)).rejects.toThrow(
      ConflictException,
    );
  });
});
