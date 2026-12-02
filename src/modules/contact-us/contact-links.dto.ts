import {
  IsEnum,
  IsString,
  Length,
  IsOptional,
  IsBoolean,
  IsInt,
  Min,
  Max,
} from "class-validator";
import { ContactPlatform } from "./enum/ContactPlatform.enum.js";
export class ContactLinkDto {
  @IsEnum(ContactPlatform) platform!: ContactPlatform;
  @IsString() @Length(1, 1000) url!: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(32767) displayOrder?: number;
}
export class ContactLinkViewDto {
  id!: string;
  platform!: ContactPlatform;
  url!: string;
  isActive!: boolean;
  displayOrder!: number;
}
