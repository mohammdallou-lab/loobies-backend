import {
  TopupOptionsDto,
  TopupListDto,
  TopupCreatedDto,
  TopupApprovedDto,
  TopupRejectedDto,
} from "./point-topup-responses.dto.js";
import {
  Controller,
  Get,
  Post,
  Param,
  ParseUUIDPipe,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  StreamableFile,
  Header,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiTags,
  ApiConsumes,
  ApiBody,
  ApiProduces,
  ApiOkResponse,
  ApiCreatedResponse,
} from "@nestjs/swagger";
import { AdminAuthGuard } from "../auth/auth.guard.js";
import type { AuthRequest } from "../auth/auth.guard.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { StrictQuery } from "../../common/decorators/strict-query.decorator.js";
import { imageUploadOptions } from "../../common/Const/PRODUCT_LOW_STOCK_THRESHOLD.js";
import { imageExtension } from "../../common/image-content.js";
import { PointTopupsService } from "./point-topups.service.js";
import {
  CreateTopupDto,
  ReviewTopupDto,
  RejectTopupDto,
  TopupQueryDto,
} from "./point-topups.dto.js";
@ApiTags("Point Top-ups")
@Controller("point-topups")
export class PointTopupsController {
  constructor(private readonly topups: PointTopupsService) {}
  @Get("options") @ApiOkResponse({ type: TopupOptionsDto }) options() {
    return this.topups.options();
  }
  @Get() @ApiOkResponse({ type: TopupListDto }) list(
    @StrictQuery() q: TopupQueryDto,
    @Req() r: AuthRequest,
  ) {
    return this.topups.list(q, r.authSession.user.id);
  }
  @Post()
  @ApiCreatedResponse({ type: TopupCreatedDto })
  @ApiConsumes("application/json", "multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["amountSyp"],
      properties: {
        amountSyp: { type: "string", example: "100.75" },
        reference: { type: "string", maxLength: 150 },
        proof: { type: "string", format: "binary" },
      },
      anyOf: [{ required: ["reference"] }, { required: ["proof"] }],
    },
  })
  @UseInterceptors(FileInterceptor("proof", imageUploadOptions))
  create(
    @StrictBody() d: CreateTopupDto,
    @Req() r: AuthRequest,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.topups.create(r.authSession.user.id, d, file);
  }
  @Get(":id/proof")
  @ApiProduces("image/jpeg", "image/png", "image/webp", "image/gif")
  @ApiOkResponse({ schema: { type: "string", format: "binary" } })
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  async proof(@Param("id", ParseUUIDPipe) id: string, @Req() r: AuthRequest) {
    const bytes = await this.topups.proof(
      id,
      r.authSession.user.id,
      r.authSession.user.role === "ADMIN",
    );
    const ext = imageExtension(bytes);
    return new StreamableFile(bytes, {
      type: ext === "jpg" ? "image/jpeg" : `image/${ext}`,
      disposition: "inline",
      length: bytes.length,
    });
  }
}
@ApiTags("Admin Top-ups")
@Controller("admin/point-topups")
@UseGuards(AdminAuthGuard)
export class AdminPointTopupsController {
  constructor(private readonly topups: PointTopupsService) {}
  @Get() @ApiOkResponse({ type: TopupListDto }) list(
    @StrictQuery() q: TopupQueryDto,
  ) {
    return this.topups.list(q);
  }
  @Post(":id/approve") @ApiCreatedResponse({ type: TopupApprovedDto }) approve(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: ReviewTopupDto,
    @Req() r: AuthRequest,
  ) {
    return this.topups.approve(id, r.authSession.user.id, d);
  }
  @Post(":id/reject") @ApiCreatedResponse({ type: TopupRejectedDto }) reject(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: RejectTopupDto,
    @Req() r: AuthRequest,
  ) {
    return this.topups.reject(id, r.authSession.user.id, d.reason);
  }
}
