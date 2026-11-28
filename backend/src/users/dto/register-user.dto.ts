import {
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';
import { CreateUserDto } from './create-user.dto';

@ValidatorConstraint({ name: 'registrationDocument', async: false })
class RegistrationDocument implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments): boolean {
    const { cpf, cnpj } = args.object as CreateUserDto;
    return Boolean(cpf || cnpj);
  }

  defaultMessage(): string {
    return 'Informe CPF ou CNPJ para criar a conta.';
  }
}

// A exigência é do cadastro; atualizações parciais e contas existentes continuam válidas.
export class RegisterUserDto extends CreateUserDto {
  @Validate(RegistrationDocument)
  declare name: string;
}
