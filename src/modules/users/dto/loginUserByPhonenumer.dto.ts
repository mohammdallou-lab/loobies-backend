import { IsString, IsNotEmpty, MaxLength, Matches } from 'class-validator';
import { SYRIAN_PHONE_REGEX } from '../../../common/Const/PhoneRegex.js';

export class LoginByPhonenumberDto {
  @IsNotEmpty()
  @IsString()
  @Matches(SYRIAN_PHONE_REGEX, {
    message: 'Invalid Syrian phone number',
  })
  phoneNumber: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  password: string;
}
