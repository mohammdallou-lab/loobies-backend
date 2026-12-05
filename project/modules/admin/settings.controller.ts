import {
  Body,
  Controller,
  Get,
  Put,
  Param,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import {
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { FileInterceptor } from "@nestjs/platform-express";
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

  @Put("points/sham-cash-qr")
  @ApiOperation({ summary: "Upload or replace the Sham Cash QR image" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    required: true,
    schema: {
      type: "object",
      required: ["image"],
      properties: { image: { type: "string", format: "binary" } },
    },
  })
  @ApiOkResponse({
    schema: {
      type: "object",
      required: ["shamCashQrUrl"],
      properties: {
        shamCashQrUrl: {
          type: "string",
          example: "/media/sham-cash/82d3bdd6-c81b-4e60-a5bf-d6e2faeaaaa0.png",
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor("image", {
      limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
    }),
  )
  uploadPaymentImage(
    @Req() r: AuthRequest,
    @UploadedFile() image?: Express.Multer.File,
  ) {
    return this.settings.uploadPaymentImage(r.authSession.user.id, image);
  }

  @Put(":section") update(
    @Param("section") section: string,
    @Body() body: unknown,
    @Req() r: AuthRequest,
  ) {
    return this.settings.update(section, body, r.authSession.user.id);
  }
}
