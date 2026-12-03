import { ChildViewDto } from "./dto/child-response.dto.js";
import { ChildInputDto, ChildUpdateDto } from "./dto/child-input.dto.js";
import {
  Controller,
  Get,
  Post,
  Req,
  Patch,
  Delete,
  Param,
  ParseUUIDPipe,
  HttpCode,
} from "@nestjs/common";
import { ApiTags, ApiOkResponse, ApiCreatedResponse } from "@nestjs/swagger";
import type { AuthRequest } from "../auth/auth.guard.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { ChildrenService } from "./children.service.js";
@ApiTags("Children")
@Controller("me/children")
export class ChildrenController {
  constructor(private readonly children: ChildrenService) {}
  @Patch(":id") update(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() r: AuthRequest,
    @StrictBody() d: ChildUpdateDto,
  ) {
    return this.children.update(r.authSession.user.id, id, d);
  }
  @Delete(":id") @HttpCode(204) archive(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() r: AuthRequest,
  ) {
    return this.children.archive(r.authSession.user.id, id);
  }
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
