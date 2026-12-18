import { IsBoolean } from 'class-validator';

export class ChangeStatusDto {
  @IsBoolean({ message: 'Informe se a conta deve ficar ativa.' })
  active: boolean;
}
