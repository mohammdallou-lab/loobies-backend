import {
  Body,
  Controller,
  Get,
  Put,
  Param,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { AdminAuthGuard } from "../auth/auth.guard.js";
import type { AuthRequest } from "../auth/auth.guard.js";
import { SettingsService } from "./settings.service.js";
@ApiTags("Admin Settings")
@Controller("admin/settings")
@UseGuards(AdminAuthGuard)
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}
  @Get() get() {
    return this.settings.get();
  }
  @Put(":section") update(
    @Param("section") section: string,
    @Body() body: unknown,
    @Req() r: AuthRequest,
  ) {
    return this.settings.update(section, body, r.authSession.user.id);
  }
}
