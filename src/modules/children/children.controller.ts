import { ChildViewDto } from "./dto/child-response.dto.js";
import { ChildInputDto } from "./dto/child-input.dto.js";
import { Controller, Get, Post, Req } from "@nestjs/common";
import { ApiTags, ApiOkResponse, ApiCreatedResponse } from "@nestjs/swagger";
import type { AuthRequest } from "../auth/auth.guard.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { ChildrenService } from "./children.service.js";
@ApiTags("Children")
@Controller("me/children")
export class ChildrenController {
  constructor(private readonly children: ChildrenService) {}
  @Get() @ApiOkResponse({ type: ChildViewDto, isArray: true }) list(
    @Req() r: AuthRequest,
  ) {
    return this.children.list(r.authSession.user.id);
  }
  @Post() @ApiCreatedResponse({ type: ChildViewDto }) create(
    @Req() r: AuthRequest,
    @StrictBody() d: ChildInputDto,
  ) {
    return this.children.create(r.authSession.user.id, d);
  }
}
