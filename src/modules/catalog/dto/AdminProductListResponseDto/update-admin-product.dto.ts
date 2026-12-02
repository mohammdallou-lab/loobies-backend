import { IsPoints } from "../../../../common/decimal.js";
import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from "class-validator";

export enum UpdateProductCondition {
  NEW = "new",
  USED = "used",
}

export enum UpdatePublicationStatus {
  PUBLISHED = "published",
  UNPUBLISHED = "unpublished",
}

// multipart/form-data قد يرسل المصفوفة كقيمة واحدة أو كمصفوفة
const toArray = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "string" && value.trimStart().startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Pass malformed input through so UUID validation rejects it.
    }
  }
  return Array.isArray(value) ? value : [value];
};

export class UpdateAdminProductDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(UpdateProductCondition)
  condition?: UpdateProductCondition;

  @IsOptional()
  @IsPoints()
  price?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  stock?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minAge?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxAge?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minHeight?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxHeight?: number;

  @IsOptional()
  @IsEnum(UpdatePublicationStatus)
  publicationStatus?: UpdatePublicationStatus;

  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @ArrayMaxSize(5)
  @IsUUID("all", { each: true })
  retainedImages?: string[];

  // يسمح بالحقل عند وصوله في الـ body. الملفات الفعلية تُقرأ من @UploadedFiles() في الـ Controller.
  @IsOptional()
  newImages?: unknown;
}
