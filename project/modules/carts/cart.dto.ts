import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Min,
  Max,
  ValidateNested,
} from "class-validator";
export class CartLineDto {
  @IsIn(["sale", "bundle", "rental", "subscription"]) kind!:
    "sale" | "bundle" | "rental" | "subscription";
  @IsOptional() @IsUUID() productId?: string;
  @IsOptional() @IsUUID() variantId?: string;
  @IsOptional() @IsUUID() bundleId?: string;
  @IsOptional() @IsUUID() priceOptionId?: string;
  @IsOptional() @IsUUID() planId?: string;
  @IsOptional() @IsUUID() sizeId?: string;
  @IsOptional() @IsUUID() childId?: string;
  @IsOptional() @IsInt() @Min(1) @Max(1000) quantity?: number;
}
export class CartMergeDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CartLineDto)
  lines!: CartLineDto[];
}
export class CartLineViewDto {
  id!: string;
  kind!: string;
  selection!: Record<string, string>;
  quantity!: number;
  title!: string | null;
  unitPricePoints!: string | null;
  subtotalPoints!: string | null;
  available!: boolean;
}
export class CartViewDto {
  lines!: CartLineViewDto[];
  totalPoints!: string;
  hasUnavailable!: boolean;
}
