import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { isEmail } from 'class-validator';
import { createHash } from 'node:crypto';
import { DataSource } from 'typeorm';
import { Role, User } from '../users/entities/user.entity';

/** Inicialização optativa; não altera contas nem funciona como reset de senha. */
@Injectable()
export class InitialAdminService implements OnApplicationBootstrap {
  private readonly logger = new Logger(InitialAdminService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.config.get<string>('nodeEnv') !== 'production') return;

    const email = this.config
      .get<string>('BOOTSTRAP_ADMIN_EMAIL', '')
      .trim()
      .toLowerCase();
    const password = this.config.get<string>('BOOTSTRAP_ADMIN_PASSWORD', '');
    if (!email && !password) return;

    const name =
      this.config.get<string>('BOOTSTRAP_ADMIN_NAME', '').trim() ||
      'Administração do portal';
    if (!isEmail(email) || email.length > 255 || name.length > 150) {
      throw new Error(
        'Configuração inválida do e-mail ou nome do primeiro administrador.',
      );
    }
    if (
      password.trim().length < 12 ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      throw new Error(
        'BOOTSTRAP_ADMIN_PASSWORD deve ter ao menos 12 caracteres e no máximo 72 bytes UTF-8.',
      );
    }

    // GET_LOCK pertence à conexão, por isso todas as operações usam o runner.
    // O nome inclui o banco para não bloquear outras instalações no mesmo MySQL.
    const database = String(this.dataSource.options.database);
    const lockName = `semispe:initial-admin:${createHash('sha256').update(database).digest('hex').slice(0, 32)}`;
    const runner = this.dataSource.createQueryRunner();
    let locked = false;
    try {
      await runner.connect();
      const result = (await runner.query('SELECT GET_LOCK(?, 30) AS acquired', [
        lockName,
      ])) as { acquired: number | null }[];
      locked = Number(result[0]?.acquired) === 1;
      if (!locked)
        throw new Error(
          'Não foi possível bloquear a inicialização do administrador.',
        );

      await runner.startTransaction();
      const users = runner.manager.getRepository(User);
      let created = false;
      if (await users.existsBy({ role: Role.ADMIN })) {
        this.logger.log(
          'Administrador já existente. Nenhuma conta ou senha foi alterada.',
        );
      } else {
        if (await users.existsBy({ email })) {
          throw new Error(
            'O e-mail de inicialização já pertence a uma conta comum. Nenhuma conta foi promovida.',
          );
        }
        const hash = await bcrypt.hash(password, 10);
        await users.save(
          users.create({ name, email, password: hash, role: Role.ADMIN }),
        );
        created = true;
      }
      await runner.commitTransaction();
      if (created) {
        this.logger.log(
          'Primeiro administrador criado. Remova os Secrets de inicialização após validar o acesso.',
        );
      }
    } catch (error) {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      throw error;
    } finally {
      try {
        if (locked) await runner.query('SELECT RELEASE_LOCK(?)', [lockName]);
      } finally {
        await runner.release();
      }
    }
  }
}
