import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto, LoginDto, AuthResponseDto } from './dto';
import * as bcrypt from 'bcrypt';
import { Prisma, User } from '@prisma/client';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async register(registerDto: RegisterDto): Promise<AuthResponseDto> {
    const { username, email, password } = registerDto;

    // bcrypt silently ignores bytes after the 72nd; never create accounts
    // whose passwords would authenticate using only a prefix.
    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new BadRequestException('Password must be 72 UTF-8 bytes or fewer');
    }

    const [matchingNames, existingEmail] = await Promise.all([
      this.prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM users WHERE lower(btrim(username)) = lower(${username}) LIMIT 1
      `,
      this.prisma.user.findUnique({ where: { email }, select: { id: true } }),
    ]);
    if (matchingNames.length)
      throw new ConflictException('Username already taken');
    if (existingEmail) throw new ConflictException('Email already taken');

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    let user: User;
    try {
      user = await this.prisma.user.create({
        data: { username, email, password: hashedPassword },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email or username already taken');
      }
      throw error;
    }

    // Generate JWT
    const accessToken = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      username: user.username,
    });

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      bio: user.bio,
      isOnline: user.isOnline,
      createdAt: user.createdAt,
      accessToken,
    };
  }

  async login(loginDto: LoginDto): Promise<AuthResponseDto> {
    const { email, password } = loginDto;

    // Find user
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Compare password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Generate JWT
    const accessToken = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      username: user.username,
    });

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      bio: user.bio,
      isOnline: user.isOnline,
      createdAt: user.createdAt,
      accessToken,
    };
  }

  async validateUser(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      omit: { password: true },
    });
  }
}
