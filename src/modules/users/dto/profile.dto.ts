import { IsIn, ValidateIf, IsString, Length, Matches } from "class-validator";
import { LOCALE_REGEX } from "../../../common/Const/PhoneRegex.js";
export class ProfileUpdateDto {
  @ValidateIf((_o, v) => v !== undefined)
  @IsString()
  @Length(2, 100)
  name?: string;
  @ValidateIf((_o, v) => v !== undefined)
  @IsString()
  @Length(1, 120)
  city?: string;
  @ValidateIf((_o, v) => v !== undefined)
  @IsIn(["light", "dark", "system"])
  theme?: string;
  @ValidateIf((_o, v) => v !== undefined)
  @IsString()
  @Matches(LOCALE_REGEX)
  locale?: string;
}
