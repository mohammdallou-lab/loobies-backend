import { ApiProperty } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { IsPoints } from "../../../common/decimal.js";
import { PageResponseDto } from "../../../common/dto/page-response.dto.js";

const catalogSorts = [
  "date-asc",
  "date-desc",
  "price-asc",
  "price-desc",
  "stock-asc",
  "stock-desc",
] as const;
export type CatalogSort = (typeof catalogSorts)[number];

export class OfferFiltersDto {
  @IsOptional() @IsString() @MaxLength(200) q?: string;
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === "string" ? value.toLowerCase() : value,
  )
  @IsIn(["new", "used"])
  condition?: "new" | "used";
  @IsOptional() @IsIn(["in", "low", "out"]) availability?: "in" | "low" | "out";
  @IsOptional() @IsUUID() sizeId?: string;
  @IsOptional() @IsUUID() garmentModelId?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) ageFrom?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) ageTo?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) heightFrom?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) heightTo?: number;
  @IsOptional() @IsPoints() priceFrom?: string;
  @IsOptional() @IsPoints() priceTo?: string;
  @IsOptional() @IsDateString() dateFrom?: string;
  @IsOptional() @IsDateString() dateTo?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(120) months?: number;
  @IsOptional() @IsIn(catalogSorts) sort?: CatalogSort;
}

export class StorefrontCatalogQueryDto extends OfferFiltersDto {
  @IsOptional() @IsIn(["all", "sale", "rental"]) mode:
    "all" | "sale" | "rental" = "all";
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000000) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) size = 20;
}

export class StorefrontSaleVariantDto {
  id!: string;
  sizeId!: string;
  sizeLabel!: string;
  pricePoints!: string;
  availableQty!: number;
}

export class StorefrontRentalPriceOptionDto {
  id!: string;
  months!: number;
  pricePoints!: string;
  conversionPricePoints!: string | null;
}

export class StorefrontRentalOfferDto {
  garmentModelId!: string;
  imageUrl!: string | null;
  sizeId!: string;
  sizeLabel!: string;
  availableStock!: number;
  options!: StorefrontRentalPriceOptionDto[];
}

export class StorefrontCardDto {
  id!: string;
  productId!: string | null;
  name!: string;
  description!: string | null;
  @ApiProperty({ enum: ["new", "used"] })
  condition!: "new" | "used";
  @ApiProperty({ enum: ["sale", "rental", "both"] })
  offerType!: "sale" | "rental" | "both";
  isForSale!: boolean;
  isForRent!: boolean;
  images!: string[];
  salePriceFrom!: string | null;
  rentalPriceFrom!: string | null;
  saleStock!: number;
  rentalStock!: number;
  saleVariants!: StorefrontSaleVariantDto[];
  rentals!: StorefrontRentalOfferDto[];
}

export class StorefrontCatalogDto extends PageResponseDto {
  rows!: StorefrontCardDto[];
}
