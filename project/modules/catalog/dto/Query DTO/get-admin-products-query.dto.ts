import { IsPoints } from "../../../../common/decimal.js";
import { Transform, Type } from "class-transformer";
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from "class-validator";

import { ProductStatus } from "../../enum/productStatus.enum.js";

export class GetAdminProductsQueryDto {
  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsUUID()
  sellerId?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === "string" ? value.toLowerCase() : value,
  )
  @IsIn(["new", "used"])
  condition?: "new" | "used";

  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @IsOptional()
  @IsIn(["in", "low", "out"])
  availability?: "in" | "low" | "out";

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  ageFrom?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  ageTo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  heightFrom?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  heightTo?: number;

  @IsOptional()
  @IsPoints()
  priceFrom?: string;

  @IsOptional()
  @IsPoints()
  priceTo?: string;

  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @IsOptional()
  @IsIn([
    "date-asc",
    "date-desc",
    "price-asc",
    "price-desc",
    "stock-asc",
    "stock-desc",
  ])
  sort?:
    | "date-asc"
    | "date-desc"
    | "price-asc"
    | "price-desc"
    | "stock-asc"
    | "stock-desc";

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  size?: number;
}
