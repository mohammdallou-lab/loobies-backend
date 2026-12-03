import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  ParseUUIDPipe,
  Req,
  HttpCode,
  Injectable,
  NotFoundException,
  UseGuards,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import { ApiTags, ApiOkResponse, ApiCreatedResponse } from "@nestjs/swagger";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { Public } from "../auth/public.decorator.js";
import { AdminAuthGuard } from "../auth/auth.guard.js";
import type { AuthRequest } from "../auth/auth.guard.js";
import { ContactLinkDto, ContactLinkViewDto } from "./contact-links.dto.js";
import { updateReturning } from "../../common/update-returning.js";
@Injectable()
export class ContactLinksService {
  constructor(private readonly db: DataSource) {}
  list(admin = false) {
    return this.db.query(
      `SELECT id,platform,url,is_active AS "isActive",display_order AS "displayOrder" FROM contact_us WHERE ($1 OR is_active) ORDER BY display_order,id LIMIT 100`,
      [admin],
    );
  }
  async save(d: ContactLinkDto, actor: string, id?: string) {
    let url: URL;
    try {
      url = new URL(d.url);
    } catch {
      throw new BadRequestException("Invalid contact URL");
    }
    if (
      d.platform === "EMAIL"
        ? url.protocol !== "mailto:" ||
          !/^mailto:[^\s@]+@[^\s@]+\.[^\s@?]+$/.test(d.url)
        : url.protocol !== "https:" ||
          !url.hostname ||
          !!url.username ||
          !!url.password
    )
      throw new BadRequestException(
        "Use an HTTPS URL, or mailto: for an email contact",
      );
    const args = [
      d.platform,
      d.url,
      d.isActive ?? true,
      d.displayOrder ?? 0,
      actor,
    ];
    if (id) {
      const rows = await updateReturning(
        this.db,
        `UPDATE contact_us SET platform=$1,url=$2,is_active=$3,display_order=$4,updated_by=$5,updated_at=now() WHERE id=$6 RETURNING id,platform,url,is_active AS "isActive",display_order AS "displayOrder"`,
        [...args, id],
      );
      if (!rows.length) throw new NotFoundException("Contact link not found");
      return rows[0];
    }
    const [r] = await this.db.query(
      `INSERT INTO contact_us(platform,url,is_active,display_order,created_by) VALUES($1,$2,$3,$4,$5) RETURNING id,platform,url,is_active AS "isActive",display_order AS "displayOrder"`,
      args,
    );
    return r;
  }
  async disable(id: string, actor: string) {
    const rows = await updateReturning(
      this.db,
      `UPDATE contact_us SET is_active=false,updated_by=$2,updated_at=now() WHERE id=$1 RETURNING id`,
      [id, actor],
    );
    if (!rows.length) throw new NotFoundException("Contact link not found");
  }
}
@ApiTags("Contact links")
@Controller("contact-links")
export class ContactLinksController {
  constructor(private readonly links: ContactLinksService) {}
  @Public()
  @Get()
  @ApiOkResponse({ type: ContactLinkViewDto, isArray: true })
  list() {
    return this.links.list();
  }
}
@ApiTags("Admin contact links")
@Controller("admin/contact-links")
@UseGuards(AdminAuthGuard)
export class AdminContactLinksController {
  constructor(private readonly links: ContactLinksService) {}
  @Get() @ApiOkResponse({ type: ContactLinkViewDto, isArray: true }) list() {
    return this.links.list(true);
  }
  @Post() @ApiCreatedResponse({ type: ContactLinkViewDto }) create(
    @StrictBody() d: ContactLinkDto,
    @Req() r: AuthRequest,
  ) {
    return this.links.save(d, r.authSession.user.id);
  }
  @Put(":id") @ApiOkResponse({ type: ContactLinkViewDto }) update(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: ContactLinkDto,
    @Req() r: AuthRequest,
  ) {
    return this.links.save(d, r.authSession.user.id, id);
  }
  @Delete(":id") @HttpCode(204) disable(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() r: AuthRequest,
  ) {
    return this.links.disable(id, r.authSession.user.id);
  }
}
