import {
  IsEmail,
  IsString,
  IsStrongPassword,
  Matches,
  MaxLength,
  MinLength,
  IsOptional,
} from "class-validator";
import {
  LOCALE_REGEX,
  SYRIAN_PHONE_REGEX,
} from "../../../common/Const/PhoneRegex.js";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class RegisterUserDto {
  @ApiProperty({ minLength: 2, maxLength: 100 })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ format: "email", example: "parent@example.com" })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: "+963912345678" })
  @Matches(SYRIAN_PHONE_REGEX, {
    message: "Invalid Syrian phone number",
  })
  phoneNumber?: string;

  @ApiProperty({ minLength: 8, maxLength: 128, format: "password" })
  @MaxLength(128)
  @IsStrongPassword({
    minLength: 8,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 1,
  })
  password: string;

  @ApiPropertyOptional({ example: "ar" })
  @IsOptional()
  @IsString()
  @Matches(LOCALE_REGEX, {
    message: "Invalid locale format",
  })
  locale?: string;
}
