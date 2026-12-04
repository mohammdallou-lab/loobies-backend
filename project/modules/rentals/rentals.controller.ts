import {
  RentalViewDto,
  RentalListDto,
  RentalCatalogItemDto,
} from "./rental-responses.dto.js";
import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Patch,
  Param,
  ParseUUIDPipe,
  Req,
  Headers,
  UseGuards,
} from "@nestjs/common";
import {
  ApiTags,
  ApiHeader,
  ApiOkResponse,
  ApiCreatedResponse,
} from "@nestjs/swagger";
import { isUUID } from "class-validator";
import { AdminAuthGuard } from "../auth/auth.guard.js";
import type { AuthRequest } from "../auth/auth.guard.js";
import { Public } from "../auth/public.decorator.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { StrictQuery } from "../../common/decorators/strict-query.decorator.js";
import { InventoryService } from "../inventory/inventory.service.js";
import { OfferFiltersDto } from "../catalog/dto/storefront-catalog.dto.js";
import { StorefrontCatalogService } from "../catalog/storefront-catalog.service.js";
import { RentalsService } from "./rentals.service.js";
import {
  RentalInputDto,
  RentalOptionDto,
  RentalQueryDto,
  RentalTransitionDto,
  RentalModelDto,
  RentalUnitDto,
  UnitCareDto,
  UnitKeepPriceDto,
} from "./rentals.dto.js";
@ApiTags("Rentals")
@Controller("rentals")
export class RentalsController {
  constructor(
    private readonly rentals: RentalsService,
    private readonly storefront: StorefrontCatalogService,
  ) {}
  @Public()
  @Get("catalog")
  @ApiOkResponse({ type: RentalCatalogItemDto, isArray: true })
  catalog(@StrictQuery() query: OfferFiltersDto) {
    return this.storefront.rentalCatalog(query);
  }
  @Get() @ApiOkResponse({ type: RentalListDto }) list(
    @StrictQuery() q: RentalQueryDto,
    @Req() r: AuthRequest,
  ) {
    return this.rentals.list(q, r.authSession.user.id);
  }
  @Post()
  @ApiCreatedResponse({ type: RentalViewDto })
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", format: "uuid" },
    description: "Reuse the same UUID for a retry of the same rental payload.",
  })
  create(
    @StrictBody() d: RentalInputDto,
    @Headers("idempotency-key") key: string,
    @Req() r: AuthRequest,
  ) {
    if (!key || !isUUID(key))
      throw new BadRequestException("A UUID Idempotency-Key is required");
    return this.rentals.create(r.authSession.user.id, d, key);
  }
  @Get(":id") @ApiOkResponse({ type: RentalViewDto }) detail(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() r: AuthRequest,
  ) {
    return this.rentals.detail(id, r.authSession.user.id);
  }
  @Post(":id/purchase") @ApiCreatedResponse({ type: RentalViewDto }) purchase(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() r: AuthRequest,
  ) {
    return this.rentals.purchase(id, r.authSession.user.id);
  }
}
@ApiTags("Admin Rentals")
@Controller("admin/rentals")
@UseGuards(AdminAuthGuard)
export class AdminRentalsController {
  constructor(
    private readonly rentals: RentalsService,
    private readonly inventory: InventoryService,
  ) {}
  @Patch("units/:id/keep-price") keepPrice(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: UnitKeepPriceDto,
  ) {
    return this.inventory.setKeepPrice(id, d.keepPricePoints);
  }
  @Get() @ApiOkResponse({ type: RentalListDto }) list(
    @StrictQuery() q: RentalQueryDto,
  ) {
    return this.rentals.list(q);
  }
  @Get("models") models() {
    return this.inventory.models();
  }
  @Post("models") model(@StrictBody() d: RentalModelDto) {
    return this.inventory.createModel(d);
  }
  @Get("options") options() {
    return this.rentals.options();
  }
  @Post("options") option(@StrictBody() d: RentalOptionDto) {
    return this.rentals.option(d);
  }
  @Get("units") units() {
    return this.inventory.units();
  }
  @Post("units") unit(@StrictBody() d: RentalUnitDto) {
    return this.rentals.addUnit(d);
  }
  @Post("units/:id/care") care(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: UnitCareDto,
    @Req() r: AuthRequest,
  ) {
    return this.rentals.recordCare(id, d, r.authSession.user.id);
  }
  @Get(":id") @ApiOkResponse({ type: RentalViewDto }) detail(
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.rentals.detail(id);
  }
  @Patch(":id") @ApiOkResponse({ type: RentalViewDto }) transition(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: RentalTransitionDto,
    @Req() r: AuthRequest,
  ) {
    return this.rentals.transition(id, d.status, r.authSession.user.id);
  }
}
