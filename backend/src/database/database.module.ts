import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InitialAdminService } from './initial-admin.service';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const isProduction = config.get<string>('nodeEnv') === 'production';
        return {
          type: 'mysql',
          host: config.get<string>('database.host'),
          port: config.get<number>('database.port'),
          username: config.get<string>('database.username'),
          password: config.get<string>('database.password'),
          database: config.get<string>('database.database'),
          autoLoadEntities: true,
          // Nunca usar em producao: aplica o schema das entities direto no banco,
          // sem migration. Util so em desenvolvimento local.
          synchronize: !isProduction,
          // Em producao o schema vem das migrations (compiladas em dist/),
          // aplicadas automaticamente no boot.
          migrations: isProduction
            ? [join(__dirname, 'migrations', '*.js')]
            : [],
          migrationsRun: isProduction,
        };
      },
    }),
  ],
  providers: [InitialAdminService],
})
export class DatabaseModule {}
