import { MigrationInterface, QueryRunner } from 'typeorm';

/** Desativação de contas e histórico de mudanças de perfil e situação. */
export class UserAccessControl1797800000000 implements MigrationInterface {
  name = 'UserAccessControl1797800000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE `users` ADD COLUMN `deactivatedAt` datetime NULL',
    );
    await queryRunner.query(
      "CREATE TABLE `user_access_events` (`id` int NOT NULL AUTO_INCREMENT, `userId` int NOT NULL, `action` enum ('promoted', 'demoted', 'deactivated', 'reactivated') NOT NULL, `actorId` int NULL, `createdAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX `IDX_user_access_events_user` (`userId`, `createdAt`), PRIMARY KEY (`id`)) ENGINE=InnoDB",
    );
    await queryRunner.query(
      'ALTER TABLE `user_access_events` ADD CONSTRAINT `FK_user_access_events_user` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE `user_access_events` ADD CONSTRAINT `FK_user_access_events_actor` FOREIGN KEY (`actorId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE `user_access_events`');
    await queryRunner.query('ALTER TABLE `users` DROP COLUMN `deactivatedAt`');
  }
}
