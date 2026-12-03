import { IsString, Length, IsOptional, IsUUID, IsIn } from "class-validator";
import { IsPoints } from "../../../common/decimal.js";
export class RentalModelDto {
  @IsString() @Length(1, 200) name!: string;
  @IsOptional() @IsString() @Length(1, 2000) description?: string;
}
export class RentalUnitDto {
  @IsOptional() @IsPoints() keepPricePoints?: string;
  @IsUUID() garmentModelId!: string;
  @IsUUID() sizeId!: string;
  @IsString() @Length(1, 100) assetCode!: string;
  @IsOptional() @IsUUID() productVariantId?: string;
  @IsOptional() @IsIn(["NEW", "GOOD"]) condition?: "NEW" | "GOOD";
}
