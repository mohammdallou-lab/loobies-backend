import { Type } from "class-transformer";

import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";

export class CreateSaleRequestDto {
  @IsString()
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsIn(["new", "used"])
  condition!: "new" | "used";

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  stock!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(600)
  minAge!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(600)
  maxAge!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(300)
  minHeight!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(300)
  maxHeight!: number;
}
