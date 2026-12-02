import { Transform } from "class-transformer";
import { IsString, Length, Matches } from "class-validator";

export class CreateAdminOrderCustomerDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @Length(1, 100)
  name!: string;

  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @Matches(/^\+?(?=(?:\D*\d){7,15}\D*$)[0-9\s().-]+$/, {
    message: "Phone must contain 7 to 15 digits and valid phone symbols",
  })
  phone!: string;
}
