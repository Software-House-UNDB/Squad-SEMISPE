import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../strategies/jwt.strategy';

@Injectable()
export class UserAccessGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      user?: AuthenticatedUser;
      params: { id?: string };
    }>();
    // Só o dono da conta. Administradores gerenciam outras contas pelas rotas
    // de perfil e situação, que validam as regras e registram o histórico.
    return !!request.user && String(request.user.userId) === request.params.id;
  }
}
