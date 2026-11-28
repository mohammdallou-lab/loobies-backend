import { IsString, IsNotEmpty, MinLength, MaxLength } from 'class-validator';

export class LoginByEmailDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  email: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(128)
  password: string;
}
