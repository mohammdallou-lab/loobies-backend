import { ApiProperty } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsEmail, IsString, Length, MaxLength } from "class-validator";

const trimText = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;

export class ContactMessageDto {
  @ApiProperty({ example: "نور أحمد" })
  @Transform(trimText)
  @IsString()
  @Length(2, 100)
  name!: string;

  @ApiProperty({ format: "email", example: "nour@example.com" })
  @Transform(trimText)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: "استفسار عام" })
  @Transform(trimText)
  @IsString()
  @Length(1, 120)
  topic!: string;

  @ApiProperty({ example: "مرحباً، عندي استفسار عن طريقة استئجار القطع." })
  @Transform(trimText)
  @IsString()
  @Length(10, 5000)
  message!: string;
}
