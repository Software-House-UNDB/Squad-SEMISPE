import { IsEnum } from 'class-validator';
import { Role } from '../../entities/user.entity';

export class ChangeRoleDto {
  @IsEnum(Role, { message: 'Escolha um perfil válido.' })
  role: Role;
}
