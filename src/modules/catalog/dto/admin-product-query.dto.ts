import {
  IsEnum,
  IsInt,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from "class-validator";

import { ProductStatus } from "../enum/productStatus.enum.js";
import { ApiPropertyOptional } from "@nestjs/swagger";

import { Type } from "class-transformer";

const NON_NEGATIVE_INTEGER_REGEX = /^\d+$/;

const ISO_DATE_REGEX =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

@ValidatorConstraint({ name: "isValidDateRange", async: false })
class IsValidDateRange implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    if (typeof value !== "string") return true;

    const object = args.object as Record<string, unknown>;
    const dateTo = object.dateTo;

    if (typeof dateTo !== "string") return true;

    return new Date(value).getTime() <= new Date(dateTo).getTime();
  }

  defaultMessage(): string {
    return "dateFrom must be less than or equal to dateTo";
  }
}

@ValidatorConstraint({ name: "isValidNumericRange", async: false })
class IsValidNumericRange implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    if (typeof value !== "string") return true;

    const object = args.object as Record<string, unknown>;
    const upperValue = object[args.constraints[0]];

    if (typeof upperValue !== "string") return true;

    return Number(value) <= Number(upperValue);
  }

  defaultMessage(args: ValidationArguments): string {
    return `${args.property} must be less than or equal to ${args.constraints[0]}`;
  }
}
export class AdminProductQueryDto {
  @ApiPropertyOptional({
    description: "Search products by name or description.",
    example: "Winter Jacket",
    minLength: 1,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({
    description: "Filter products by seller UUID.",
    format: "uuid",
  })
  @IsOptional()
  @IsUUID()
  sellerId?: string;

  @ApiPropertyOptional({
    description: "Filter products by condition.",
    enum: ["new", "used"],
    example: "new",
  })
  @IsOptional()
  @IsIn(["new", "used"])
  condition?: "new" | "used";

  @ApiPropertyOptional({
    description: "Filter products by publication status.",
    enum: ProductStatus,
  })
  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @ApiPropertyOptional({
    description: "Filter products by stock availability.",
    enum: ["in", "low", "out"],
  })
  @IsOptional()
  @IsIn(["in", "low", "out"])
  availability?: "in" | "low" | "out";

  @ApiPropertyOptional({
    description: "Minimum age in months.",
    example: "6",
    pattern: "^\\d+$",
  })
  @IsOptional()
  @Matches(NON_NEGATIVE_INTEGER_REGEX)
  @Validate(IsValidNumericRange, ["ageTo"])
  ageFrom?: string;

  @ApiPropertyOptional({
    description: "Maximum age in months.",
    example: "24",
    pattern: "^\\d+$",
  })
  @IsOptional()
  @Matches(NON_NEGATIVE_INTEGER_REGEX)
  ageTo?: string;

  @ApiPropertyOptional({
    description: "Minimum height in centimeters.",
    example: "50",
    pattern: "^\\d+$",
  })
  @IsOptional()
  @Matches(NON_NEGATIVE_INTEGER_REGEX)
  @Validate(IsValidNumericRange, ["heightTo"])
  heightFrom?: string;

  @ApiPropertyOptional({
    description: "Maximum height in centimeters.",
    example: "100",
    pattern: "^\\d+$",
  })
  @IsOptional()
  @Matches(NON_NEGATIVE_INTEGER_REGEX)
  heightTo?: string;

  @ApiPropertyOptional({
    description: "Minimum price in points.",
    example: "100",
    pattern: "^\\d+$",
  })
  @IsOptional()
  @Matches(NON_NEGATIVE_INTEGER_REGEX)
  @Validate(IsValidNumericRange, ["priceTo"])
  priceFrom?: string;

  @ApiPropertyOptional({
    description: "Maximum price in points.",
    example: "500",
    pattern: "^\\d+$",
  })
  @IsOptional()
  @Matches(NON_NEGATIVE_INTEGER_REGEX)
  priceTo?: string;

  @ApiPropertyOptional({
    description: "Filter products created on or after this date.",
    example: "2026-01-01T00:00:00.000Z",
    format: "date-time",
  })
  @IsOptional()
  @Matches(ISO_DATE_REGEX)
  @Validate(IsValidDateRange)
  dateFrom?: string;

  @ApiPropertyOptional({
    description: "Filter products created on or before this date.",
    example: "2026-12-31T23:59:59.000Z",
    format: "date-time",
  })
  @IsOptional()
  @Matches(ISO_DATE_REGEX)
  dateTo?: string;

  @ApiPropertyOptional({
    description: "Sort products by the selected field and direction.",
    enum: [
      "date-asc",
      "date-desc",
      "price-asc",
      "price-desc",
      "stock-asc",
      "stock-desc",
    ],
    example: "date-desc",
  })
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

  @ApiPropertyOptional({
    description: "Page number.",
    example: "1",
    default: "1",
    pattern: "^[1-9]\\d*$",
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: "Number of products per page. Maximum: 100.",
    example: "20",
    default: "20",
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  size?: number = 20;
}
