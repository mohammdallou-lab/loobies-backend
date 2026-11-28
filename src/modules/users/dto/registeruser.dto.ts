import {
  IsEmail,
  IsString,
  IsStrongPassword,
  Matches,
  MaxLength,
  MinLength,
  IsOptional,
} from 'class-validator';
import {
  LOCALE_REGEX,
  SYRIAN_PHONE_REGEX,
} from '../../../common/Const/PhoneRegex.js';

export class RegisterUserDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsString()
  @Matches(SYRIAN_PHONE_REGEX, {
    message: 'Invalid Syrian phone number',
  })
  phoneNumber: string;

  @IsStrongPassword({
    minLength: 8,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 1,
  })
  password: string;

  @IsOptional()
  @IsString()
  @Matches(LOCALE_REGEX, {
    message: 'Invalid locale format',
  })
  locale?: string;
}
