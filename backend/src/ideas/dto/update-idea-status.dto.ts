import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { IdeaStatus } from '../entities/idea.entity';

export class UpdateIdeaStatusDto {
  @IsEnum(IdeaStatus, {
    message: `O status deve ser um dos seguintes: ${Object.values(IdeaStatus).join(', ')}.`,
  })
  status: IdeaStatus;

  @IsOptional()
  @IsEnum(IdeaStatus, { message: 'A etapa de referência é inválida.' })
  expectedStatus?: IdeaStatus;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsString({ message: 'A observação deve ser um texto.' })
  @MaxLength(2000, {
    message: 'A observação deve ter no máximo 2000 caracteres.',
  })
  note?: string | null;
}
