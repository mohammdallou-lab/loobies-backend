import {
  AdminUserViewDto,
  AdminUserListDto,
} from "./dto/admin-user-response.dto.js";
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
  HttpCode,
} from "@nestjs/common";
import { ApiTags, ApiOkResponse, ApiCreatedResponse } from "@nestjs/swagger";
import { AdminAuthGuard } from "../auth/auth.guard.js";
import type { AuthRequest } from "../auth/auth.guard.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { StrictQuery } from "../../common/decorators/strict-query.decorator.js";
import { AdminUsersService } from "./admin-users.service.js";
import {
  AdminUsersQueryDto,
  AdminUserUpdateDto,
  ProvisionAdminDto,
} from "./dto/admin-user.dto.js";
@ApiTags("Admin Users")
@Controller("admin/users")
@UseGuards(AdminAuthGuard)
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}
  @Get() @ApiOkResponse({ type: AdminUserListDto }) list(
    @StrictQuery() q: AdminUsersQueryDto,
  ) {
    return this.users.list(q);
  }
  @Post("admins") @ApiCreatedResponse({ type: AdminUserViewDto }) provision(
    @StrictBody() d: ProvisionAdminDto,
    @Req() r: AuthRequest,
  ) {
    return this.users.provision(d, r.authSession.user.id);
  }
  @Get(":id") @ApiOkResponse({ type: AdminUserViewDto }) detail(
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.users.detail(id);
  }
  @Patch(":id") @ApiOkResponse({ type: AdminUserViewDto }) update(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: AdminUserUpdateDto,
    @Req() r: AuthRequest,
  ) {
    return this.users.update(id, d, r.authSession.user.id);
  }
  @Delete(":id") @HttpCode(204) deactivate(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() r: AuthRequest,
  ) {
    return this.users.deactivate(id, r.authSession.user.id);
  }
}
