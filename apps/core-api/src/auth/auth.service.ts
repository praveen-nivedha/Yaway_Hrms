import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterUserDto } from './dto/register-user.dto';
import { EmployeeStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { JwtPayload } from './strategies/jwt.strategy';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findFirst({
      where: { email },
      include: {
        employee: {
          select: {
            status: true,
          },
        },
      },
    });
    if (!user || !user.isActive)
      throw new UnauthorizedException('Invalid credentials');
    if (user.employee && this.isOffboardedEmployeeStatus(user.employee.status)) {
      throw new UnauthorizedException('Your employee account is inactive');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const tokens = await this.generateTokens(
      user.id,
      user.email,
      user.role,
      user.organizationId,
    );
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
        employeeId: user.employeeId ?? undefined,
        isActive: user.isActive,
      },
    };
  }

  async refresh(refreshToken: string) {
    try {
      const payload = this.jwtService.verify<JwtPayload>(refreshToken, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
      });
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        include: {
          employee: {
            select: {
              status: true,
            },
          },
        },
      });
      const tokenValid =
        user?.refreshToken &&
        (await bcrypt.compare(refreshToken, user.refreshToken));
      if (
        !user ||
        !tokenValid ||
        (user.employee && this.isOffboardedEmployeeStatus(user.employee.status))
      ) {
        throw new UnauthorizedException('Invalid refresh token');
      }
      const tokens = await this.generateTokens(
        user.id,
        user.email,
        user.role,
        user.organizationId,
      );
      await this.storeRefreshToken(user.id, tokens.refreshToken);
      return tokens;
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async logout(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshToken: null },
    });
  }

  async register(dto: RegisterUserDto) {
    const organization = await this.prisma.organization.findUnique({
      where: { id: dto.organizationId },
      select: { id: true },
    });
    if (!organization) throw new NotFoundException('Organization not found');

    const existingUser = await this.prisma.user.findFirst({
      where: { email: dto.email, organizationId: dto.organizationId },
    });
    if (existingUser)
      throw new ConflictException(`User '${dto.email}' already exists`);

    if (dto.employeeId) {
      const employee = await this.prisma.employee.findFirst({
        where: { id: dto.employeeId, organizationId: dto.organizationId },
        select: { id: true },
      });
      if (!employee)
        throw new NotFoundException('Employee not found for organization');

      const linkedUser = await this.prisma.user.findUnique({
        where: { employeeId: dto.employeeId },
      });
      if (linkedUser)
        throw new ConflictException('Employee already has a user account');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        organizationId: dto.organizationId,
        email: dto.email,
        passwordHash,
        role: dto.role,
        employeeId: dto.employeeId,
      },
    });

    return {
      id: user.id,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId,
      employeeId: user.employeeId,
      isActive: user.isActive,
    };
  }

  private async generateTokens(
    userId: string,
    email: string,
    role: string,
    organizationId: string,
  ) {
    const payload = { sub: userId, email, role, organizationId };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.config.get('JWT_SECRET'),
        expiresIn: this.config.get('JWT_EXPIRES_IN', '8h'),
      }),
      this.jwtService.signAsync(payload, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
        expiresIn: this.config.get('JWT_REFRESH_EXPIRES_IN', '7d'),
      }),
    ]);
    return { accessToken, refreshToken };
  }

  private async storeRefreshToken(userId: string, token: string) {
    const hashed = await bcrypt.hash(token, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshToken: hashed },
    });
  }

  private isOffboardedEmployeeStatus(status: EmployeeStatus) {
    return (
      status === EmployeeStatus.RESIGNED ||
      status === EmployeeStatus.TERMINATED
    );
  }
}
