import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { UserRole } from "../users/enums/user-role.js";
import { AuthService } from "./auth.service.js";
import type { SessionEntity } from "./entities/session.entity.js";
import { IS_PUBLIC } from "./public.decorator.js";
const WORKER_ACCESS = "delivery-worker-access";
export const WorkerAccess = () => SetMetadata(WORKER_ACCESS, true);

export interface AuthRequest extends Request {
  authSession: SessionEntity;

  user: {
    sub: string;
    role: UserRole;
  };
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext) {
    if (
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;
    const request = context.switchToHttp().getRequest<AuthRequest>();
    request.authSession = await this.auth.authenticate(
      request.headers.authorization,
    );
    if (
      request.authSession.user.role === UserRole.DELIVERY_WORKER &&
      !this.reflector.getAllAndOverride(WORKER_ACCESS, [
        context.getHandler(),
        context.getClass(),
      ])
    )
      throw new ForbiddenException();
    request.user = {
      sub: request.authSession.user.id,
      role: request.authSession.user.role,
    };
    return true;
  }
}

@Injectable()
export class DeliveryWorkerGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    if (
      context.switchToHttp().getRequest<AuthRequest>().user?.role !==
      UserRole.DELIVERY_WORKER
    )
      throw new ForbiddenException();
    return true;
  }
}

@Injectable()
export class AdminAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    if (
      context.switchToHttp().getRequest<AuthRequest>().authSession?.user
        .role !== UserRole.ADMIN
    ) {
      throw new ForbiddenException();
    }
    return true;
  }
}
