import { ApiProperty } from "@nestjs/swagger";
export class ChildViewDto {
  id!: string;
  nickname!: string;
  @ApiProperty({ type: String, format: "date", example: "2026-01-01" })
  birthMonth!: string;
  heightCm!: number | null;
  style!: string | null;
}
