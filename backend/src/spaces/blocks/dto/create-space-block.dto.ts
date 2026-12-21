import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  ValidateBy,
  type ValidationOptions,
} from 'class-validator';
import { BlockReason } from '../space-block.entity';

export const BLOCK_DATETIME_MESSAGE =
  'Informe data e hora no formato AAAA-MM-DDTHH:mm.';

/** YYYY-MM-DDTHH:mm que existe no calendário (recusa 30/02, 25:00 etc.). */
export function isBlockDateTime(value: unknown): boolean {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
  )
    return false;
  const parsed = new Date(`${value}:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 16) === value
  );
}

export function IsBlockDateTime(options?: ValidationOptions) {
  return ValidateBy(
    { name: 'isBlockDateTime', validator: { validate: isBlockDateTime } },
    { message: BLOCK_DATETIME_MESSAGE, ...options },
  );
}

export class CreateSpaceBlockDto {
  @IsBlockDateTime()
  startAt: string;

  @IsBlockDateTime()
  endAt: string;

  @IsEnum(BlockReason, { message: 'Escolha um motivo válido.' })
  reason: BlockReason;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsString({ message: 'A observação deve ser um texto.' })
  @MaxLength(500, {
    message: 'A observação deve ter no máximo 500 caracteres.',
  })
  note?: string | null;
}
