import { Type, Transform } from "class-transformer";
import {
  IsInt,
  IsOptional,
  IsString,
  Min,
  Max,
  MaxLength,
  IsBoolean,
} from "class-validator";
export const queryBoolean = ({ value }: { value: unknown }) =>
  value === "true" ? true : value === "false" ? false : value;
export class ListQueryDto {
  @IsOptional() @IsString() @MaxLength(200) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000000) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) size = 20;
}
export class ReadQueryDto {
  @IsOptional() @Transform(queryBoolean) @IsBoolean() read?: boolean;
  @IsOptional() @Transform(queryBoolean) @IsBoolean() completed?: boolean;
}
export function paginated<T>(
  rows: T[],
  total: number,
  page: number,
  size: number,
) {
  return { rows, total, page, pages: Math.ceil(total / size), size };
}
