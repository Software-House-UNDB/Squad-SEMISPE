import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IdeaCategory, IdeaStatus } from '../entities/idea.entity';

export class ListAdminIdeasQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsEnum(IdeaCategory, { message: 'Escolha uma categoria válida.' })
  category?: IdeaCategory;

  @IsOptional()
  @IsEnum(IdeaStatus, { message: 'Escolha uma etapa válida.' })
  status?: IdeaStatus;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  page: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}
