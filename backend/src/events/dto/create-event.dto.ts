import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { EventCategory } from '../entities/event.entity';
const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class EventProgramDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(80) time: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(200) title: string;
  @ValidateIf((_, value: unknown) => value !== undefined)
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  description?: string;
}
export class EventSpeakerDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(150) name: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(300) role: string;
}
export class CreateEventDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(200) title: string;
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(200)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug?: string;
  @IsEnum(EventCategory) category: EventCategory;
  @Matches(/^[1-9]\d{3}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  startsOn: string;
  @Matches(/^[1-9]\d{3}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  endsOn: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(300) location: string;
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20000)
  description: string;
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(100)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => EventProgramDto)
  program?: EventProgramDto[];
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(50)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => EventSpeakerDto)
  speakers?: EventSpeakerDto[];
  @IsOptional()
  @Transform(trim)
  @MaxLength(2048)
  @IsUrl({ protocols: ['https'], require_protocol: true, disallow_auth: true })
  imageUrl?: string | null;
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  imageAlt?: string | null;
}
