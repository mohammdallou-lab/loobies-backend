import {
  BadRequestException,
  Controller,
  Get,
  Put,
  Post,
  Delete,
  Param,
  ParseUUIDPipe,
  Req,
  Headers,
  HttpCode,
} from "@nestjs/common";
import { ApiTags, ApiOkResponse, ApiHeader } from "@nestjs/swagger";
import { isUUID } from "class-validator";
import type { AuthRequest } from "../auth/auth.guard.js";
import { StrictBody } from "../../common/decorators/strict-body.decorator.js";
import { CartsService } from "./carts.service.js";
import { CartLineDto, CartMergeDto, CartViewDto } from "./cart.dto.js";
@ApiTags("Cart and favourites")
@Controller()
export class CartsController {
  constructor(private readonly carts: CartsService) {}
  @Get("cart") @ApiOkResponse({ type: CartViewDto }) cart(
    @Req() r: AuthRequest,
  ) {
    return this.carts.get(r.authSession.user.id);
  }
  @Put("cart/lines") @ApiOkResponse({ type: CartViewDto }) put(
    @StrictBody() d: CartLineDto,
    @Req() r: AuthRequest,
  ) {
    return this.carts.put(r.authSession.user.id, d);
  }
  @Put("cart/lines/:id") @ApiOkResponse({ type: CartViewDto }) replace(
    @Param("id", ParseUUIDPipe) id: string,
    @StrictBody() d: CartLineDto,
    @Req() r: AuthRequest,
  ) {
    return this.carts.replace(r.authSession.user.id, id, d);
  }
  @Post("cart/merge")
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", format: "uuid" },
  })
  merge(
    @StrictBody() d: CartMergeDto,
    @Headers("idempotency-key") key: string,
    @Req() r: AuthRequest,
  ) {
    if (!isUUID(key ?? ""))
      throw new BadRequestException("A UUID Idempotency-Key is required");
    return this.carts.merge(r.authSession.user.id, d, key);
  }
  @Delete("cart/lines/:id") @HttpCode(204) remove(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() r: AuthRequest,
  ) {
    return this.carts.remove(r.authSession.user.id, id);
  }
  @Delete("cart") @HttpCode(204) clear(@Req() r: AuthRequest) {
    return this.carts.clear(r.authSession.user.id);
  }
  @Get("favorites") favorites(@Req() r: AuthRequest) {
    return this.carts.favorites(r.authSession.user.id);
  }
  @Get("favorites/rentals")
  rentalFavorites(@Req() r: AuthRequest) {
    return this.carts.rentalFavorites(r.authSession.user.id);
  }
  @Put("favorites/rentals/:id")
  favoriteRental(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() r: AuthRequest,
  ) {
    return this.carts.favoriteRental(r.authSession.user.id, id);
  }
  @Delete("favorites/rentals/:id")
  @HttpCode(204)
  unfavoriteRental(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() r: AuthRequest,
  ) {
    return this.carts.unfavoriteRental(r.authSession.user.id, id);
  }
  @Put("favorites/:id") favorite(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() r: AuthRequest,
  ) {
    return this.carts.favorite(r.authSession.user.id, id);
  }
  @Delete("favorites/:id") @HttpCode(204) unfavorite(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() r: AuthRequest,
  ) {
    return this.carts.unfavorite(r.authSession.user.id, id);
  }
}
