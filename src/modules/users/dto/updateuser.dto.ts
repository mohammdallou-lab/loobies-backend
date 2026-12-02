import {
  IsString,
  IsOptional,
  Matches,
  MinLength,
  MaxLength,
} from "class-validator";
import {
  LOCALE_REGEX,
  SYRIAN_PHONE_REGEX,
} from "../../../common/Const/PhoneRegex.js";

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @Matches(SYRIAN_PHONE_REGEX, {
    message: "Invalid Syrian phone number",
  })
  phoneNumber?: string;

  @IsOptional()
  @IsString()
  @Matches(LOCALE_REGEX, {
    message: "Invalid locale format",
  })
  locale?: string;
}
