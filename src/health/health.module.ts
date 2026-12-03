import {
  Controller,
  Get,
  Module,
  ServiceUnavailableException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import { Public } from "../modules/auth/public.decorator.js";
import { ApiTags } from "@nestjs/swagger";
import { ConfigService } from "@nestjs/config";
@Public()
@ApiTags("Health")
@Controller("health")
export class HealthController {
  constructor(
    private readonly db: DataSource,
    private readonly config: ConfigService,
  ) {}
  @Get("live") live() {
    return { status: "ok" };
  }
  @Get() async ready() {
    try {
      await this.db.query("SELECT 1");
      return { status: "ok", database: "up" };
    } catch {
      throw new ServiceUnavailableException({
        status: "error",
        database: "down",
      });
    }
  }
}
@Public()
@ApiTags("Health")
@Controller("version")
export class VersionController {
  constructor(private readonly config: ConfigService) {}
  @Get() version() {
    return {
      version: "0.4.0",
      commit:
        this.config.get<string>("RENDER_GIT_COMMIT") ||
        this.config.get<string>("APP_COMMIT") ||
        "development",
    };
  }
}
@Module({ controllers: [HealthController, VersionController] })
export class HealthModule {}
