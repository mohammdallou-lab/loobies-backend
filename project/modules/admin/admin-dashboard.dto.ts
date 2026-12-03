import {
  IsArray,
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsString,
  Matches,
  IsIn,
  IsOptional,
} from "class-validator";
import { Type } from "class-transformer";
export class OverviewQueryDto {
  @IsOptional() @Type(() => Number) @IsIn([7, 30, 90]) days = 30;
}
export class MarkReadDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(/^(order|sale|rental|box|care):[a-f0-9-]{36}$/, { each: true })
  ids!: string[];
}
export interface AdminTask {
  id: string;
  title: string;
  reference: string;
  type: string;
  completed: boolean;
  timestamp: Date;
  href: string;
  description: string;
}
