import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { EventCategory, EventStatus } from '../entities/event.entity';
export class QueryEventsDto {
  @IsOptional() @IsEnum(EventCategory) category?: EventCategory;
  @IsOptional() @IsIn(['all', 'upcoming', 'past']) period?:
    'all' | 'upcoming' | 'past';
  @IsOptional() @Matches(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/) month?: string;
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(150)
  search?: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(1000000) page: number = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit: number = 12;
}
export class QueryAdminEventsDto extends QueryEventsDto {
  @IsOptional() @IsEnum(EventStatus) status?: EventStatus;
}
