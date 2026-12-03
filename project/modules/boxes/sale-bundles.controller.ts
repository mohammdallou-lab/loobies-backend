import {
  SaleBundleViewDto,
  SaleBundleListDto,
} from "./sale-bundle-responses.dto.js";
import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  ParseUUIDPipe,
  UseGuards,
  NotFoundException,
} from "@nestjs/common";
import { ApiTags, ApiOkResponse, ApiCreatedResponse } from "@nestjs/swagger";
import { AdminAuthGuard } from "../auth/auth.guard.js";
import { Public } from "../auth/public.decorator.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { StrictQuery } from "../../common/decorators/strict-query.decorator.js";
import {
  BundleInputDto,
  BundleQueryDto,
  UpdateBundleDto,
} from "./sale-bundles.dto.js";
import { validated } from "../admin/settings.dto.js";
import { SaleBundlesService } from "./sale-bundles.service.js";
@ApiTags("Admin Sale Bundles")
@Controller("admin/boxes")
@UseGuards(AdminAuthGuard)
export class AdminSaleBundlesController {
  constructor(private readonly bundles: SaleBundlesService) {}
  @Get() @ApiOkResponse({ type: SaleBundleListDto }) list(
    @StrictQuery() q: BundleQueryDto,
  ) {
    return this.bundles.list(q);
  }
  @Get("options") options() {
    return this.bundles.options();
  }
  @Get(":id") @ApiOkResponse({ type: SaleBundleViewDto }) detail(
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.bundles.detail(id);
  }
  @Post() @ApiCreatedResponse({ type: SaleBundleViewDto }) create(
    @StrictBody() d: BundleInputDto,
  ) {
    return this.bundles.save(d);
  }
  @Patch(":id") @ApiOkResponse({ type: SaleBundleViewDto }) async update(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() body: UpdateBundleDto,
  ) {
    const current = await this.bundles.detail(id);
    const merged = Object.assign(
      {
        name: current.name,
        price: current.price,
        discount: current.discount,
        height: current.height,
        ageId: current.ageId,
        audience: current.audience,
        image: current.image ?? undefined,
        hours: 1,
        active: current.active,
        variantIds:
          body.productIds && !body.variantIds ? undefined : current.variantIds,
        productIds: current.productIds,
      },
      body,
    );
    return this.bundles.save(
      validated(BundleInputDto, merged),
      id,
      body.hours === undefined ? new Date(current.endsAt) : undefined,
    );
  }
}
@ApiTags("Sale Bundles")
@Controller("bundles")
export class SaleBundlesController {
  constructor(private readonly bundles: SaleBundlesService) {}
  @Public() @Get() @ApiOkResponse({ type: SaleBundleListDto }) list(
    @StrictQuery() q: BundleQueryDto,
  ) {
    return this.bundles.list(q, true);
  }
  @Public()
  @Get(":id")
  @ApiOkResponse({ type: SaleBundleViewDto })
  async detail(@Param("id", ParseUUIDPipe) id: string) {
    const b = await this.bundles.detail(id);
    if (!b.available) throw new NotFoundException("Bundle not available");
    return b;
  }
}
