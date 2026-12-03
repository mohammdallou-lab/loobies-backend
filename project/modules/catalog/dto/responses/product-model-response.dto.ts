import { ApiProperty } from "@nestjs/swagger";
import { ProductStatus } from "../../enum/productStatus.enum.js";
import { ProductImageResponseDto } from "./product-image-response.dto.js";
export class ProductImageDetailsDto extends ProductImageResponseDto {
  @ApiProperty({ format: "uuid" }) id!: string;
}
export class ProductVariantSummaryDto {
  @ApiProperty({ format: "uuid" }) id!: string;
  @ApiProperty({ format: "uuid", required: false }) sizeId?: string;
  @ApiProperty({ type: String, example: "10.75" }) pricePoints!: string;
  @ApiProperty({ type: Number }) availableQty!: number;
}

export class ProductModelResponseDto {
  @ApiProperty({ type: () => [ProductImageDetailsDto], required: false })
  imageDetails?: ProductImageDetailsDto[];
  @ApiProperty({ type: () => [ProductVariantSummaryDto], required: false })
  variants?: ProductVariantSummaryDto[];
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

  @ApiProperty({ nullable: true, type: String })
  price!: string | null;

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
