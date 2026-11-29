import { ApiProperty } from "@nestjs/swagger";
import { IsInt, IsUUID, Max, Min } from "class-validator";

export class CreateAdminProductVariantDto {
  @ApiProperty({
    description: "UUID of an active product size.",
    format: "uuid",
    example: "550e8400-e29b-41d4-a716-446655440000",
  })
  @IsUUID()
  sizeId!: string;

  @ApiProperty({
    description: "Product price in points.",
    example: 150,
    minimum: 1,
    maximum: 2_147_483_647,
  })
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  price!: number;

  @ApiProperty({
    description: "Available stock quantity.",
    example: 25,
    minimum: 0,
    maximum: 2_147_483_647,
  })
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  stock!: number;

  @ApiProperty({
    description: "Minimum suitable age in months.",
    example: 6,
    minimum: 0,
    maximum: 2_147_483_647,
  })
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  minAge!: number;

  @ApiProperty({
    description: "Maximum suitable age in months.",
    example: 24,
    minimum: 0,
    maximum: 2_147_483_647,
  })
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  maxAge!: number;

  @ApiProperty({
    description: "Minimum suitable height in centimeters.",
    example: 60,
    minimum: 0,
    maximum: 32_767,
  })
  @IsInt()
  @Min(0)
  @Max(32_767)
  minHeight!: number;

  @ApiProperty({
    description: "Maximum suitable height in centimeters.",
    example: 90,
    minimum: 0,
    maximum: 32_767,
  })
  @IsInt()
  @Min(0)
  @Max(32_767)
  maxHeight!: number;
}
