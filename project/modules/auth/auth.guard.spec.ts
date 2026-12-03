import {
  Controller,
  Get,
  SetMetadata,
  UnauthorizedException,
} from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { AuthGuard } from "./auth.guard.js";
import { AuthService } from "./auth.service.js";
import { IS_PUBLIC, Public } from "./public.decorator.js";

@Controller("guard-test")
class ProtectedController {
  @Get()
  protectedRoute() {
    return { ok: true };
  }
}

@Public()
@Controller("public-test")
class PublicController {
  @Get()
  publicRoute() {
    return { ok: true };
  }

  @SetMetadata(IS_PUBLIC, false)
  @Get("protected")
  protectedRoute() {
    return { ok: true };
  }
}

describe("Global authentication guard", () => {
  it("protects an undecorated controller and honors class-level Public metadata", async () => {
    const authenticate = vi.fn().mockRejectedValue(new UnauthorizedException());
    const module = await Test.createTestingModule({
      controllers: [ProtectedController, PublicController],
      providers: [
        { provide: AuthService, useValue: { authenticate } },
        { provide: APP_GUARD, useClass: AuthGuard },
      ],
    }).compile();
    const app = module.createNestApplication();
    await app.init();
    try {
      await request(app.getHttpServer()).get("/guard-test").expect(401);
      await request(app.getHttpServer()).get("/public-test").expect(200);
      await request(app.getHttpServer())
        .get("/public-test/protected")
        .expect(401);
      expect(authenticate).toHaveBeenCalledTimes(2);
    } finally {
      await app.close();
    }
  });
});
