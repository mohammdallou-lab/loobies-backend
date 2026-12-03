import {
  AdminTaskDto,
  AdminNotificationsDto,
} from "./admin-dashboard-response.dto.js";
import {
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
  HttpCode,
} from "@nestjs/common";
import { ApiTags, ApiOkResponse } from "@nestjs/swagger";
import { AdminAuthGuard } from "../auth/auth.guard.js";
import type { AuthRequest } from "../auth/auth.guard.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { StrictQuery } from "../../common/decorators/strict-query.decorator.js";
import { ReadQueryDto } from "../../common/dto/list-query.dto.js";
import { OverviewQueryDto, MarkReadDto } from "./admin-dashboard.dto.js";
import { AdminDashboardService } from "./admin-dashboard.service.js";
@ApiTags("Admin Overview")
@Controller("admin")
@UseGuards(AdminAuthGuard)
export class AdminDashboardController {
  constructor(private readonly dashboard: AdminDashboardService) {}
  @Get("overview") overview(@StrictQuery() q: OverviewQueryDto) {
    return this.dashboard.overview(q.days);
  }
  @Get("tasks") @ApiOkResponse({ type: AdminTaskDto, isArray: true }) tasks(
    @StrictQuery() q: ReadQueryDto,
  ) {
    return this.dashboard.tasks(q.completed);
  }
  @Get("notifications")
  @ApiOkResponse({ type: AdminNotificationsDto })
  notifications(@StrictQuery() q: ReadQueryDto, @Req() r: AuthRequest) {
    return this.dashboard.notifications(r.authSession.user.id, q.read);
  }
  @Post("notifications/read") @HttpCode(204) read(
    @StrictBody() d: MarkReadDto,
    @Req() r: AuthRequest,
  ) {
    return this.dashboard.markRead(r.authSession.user.id, d.ids);
  }
}
