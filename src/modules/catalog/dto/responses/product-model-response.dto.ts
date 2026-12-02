import { ApiProperty } from "@nestjs/swagger";
import { ProductStatus } from "../../enum/productStatus.enum.js";

export class ProductModelResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  sellerId!: string;

  @ApiProperty()
  sellerName!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true })
  description!: string | null;

  @ApiProperty({ enum: ["new", "used"] })
  condition!: "new" | "used";

  @ApiProperty({ nullable: true, type: Number })
  price!: number | null;

  @ApiProperty()
  stock!: number;

  @ApiProperty()
  availableStock!: number;

  @ApiProperty({ nullable: true, type: Number })
  minAge!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  maxAge!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  minHeight!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  maxHeight!: number | null;

  @ApiProperty({ enum: ProductStatus })
  status!: ProductStatus;

  @ApiProperty({ type: [String] })
  images!: string[];

  @ApiProperty({ format: "date-time" })
  createdAt!: string;

  @ApiProperty({ format: "date-time" })
  updatedAt!: string;
}
