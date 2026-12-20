import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { ROLES_KEY } from './roles.decorator.js';
import { SUPERADMIN_ROLE } from '../common/constants.js';
import 'reflect-metadata';

interface RequestUser {
  role?: string;
  ferme_id?: string | null;
}

export class RolesGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const handler = context.getHandler();
    const clazz = context.getClass();

    const roles: string[] | undefined =
      Reflect.getMetadata(ROLES_KEY, handler) ??
      Reflect.getMetadata(ROLES_KEY, clazz);

    if (!roles || roles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as RequestUser | undefined;

    if (!user || !user.role) {
      throw new ForbiddenException('Accès interdit');
    }

    // Un admin de ferme sans ferme n'a aucun droit ; le superadmin doit
    // toujours etre sans ferme. Le role admin ne vaut que dans sa ferme.
    if (user.role === 'admin' && !user.ferme_id) {
      throw new ForbiddenException('Accès interdit');
    }
    if (user.role === SUPERADMIN_ROLE && user.ferme_id) {
      throw new ForbiddenException('Accès interdit');
    }

    if (!roles.includes(user.role)) {
      throw new ForbiddenException(
        'Vous n\'avez pas les droits suffisants pour accéder à cette ressource',
      );
    }

    return true;
  }
}
