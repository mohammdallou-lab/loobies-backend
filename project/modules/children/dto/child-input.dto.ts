import {
  IsString,
  Length,
  Matches,
  IsDateString,
  IsOptional,
  IsInt,
  Min,
  Max,
} from "class-validator";
import { PartialType } from "@nestjs/swagger";
export class ChildInputDto {
  @IsString() @Length(1, 100) nickname!: string;
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])-01$/)
  birthMonth!: string;
  @IsOptional() @IsInt() @Min(1) @Max(300) heightCm?: number;
  @IsOptional() @IsString() @Length(1, 100) style?: string;
}
export class ChildUpdateDto extends PartialType(ChildInputDto, {
  skipNullProperties: false,
}) {}
