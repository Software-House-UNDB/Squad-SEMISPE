import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateIdeaReviews1797900000000 implements MigrationInterface {
  name = 'CreateIdeaReviews1797900000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(
      "CREATE TABLE `idea_reviews` (`id` int NOT NULL AUTO_INCREMENT, `ideaId` int NOT NULL, `fromStatus` enum ('submitted','evaluation','under_analysis','approved','forwarded','implemented') NOT NULL, `toStatus` enum ('submitted','evaluation','under_analysis','approved','forwarded','implemented') NOT NULL, `note` varchar(2000) NULL, `reviewerId` int NULL, `reviewerName` varchar(150) NOT NULL, `createdAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX `IDX_idea_reviews_idea_created` (`ideaId`, `createdAt`), PRIMARY KEY (`id`)) ENGINE=InnoDB",
    );
    await runner.query(
      'ALTER TABLE `idea_reviews` ADD CONSTRAINT `FK_idea_reviews_idea` FOREIGN KEY (`ideaId`) REFERENCES `ideas` (`id`) ON DELETE RESTRICT ON UPDATE NO ACTION',
    );
    await runner.query(
      'ALTER TABLE `idea_reviews` ADD CONSTRAINT `FK_idea_reviews_reviewer` FOREIGN KEY (`reviewerId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE NO ACTION',
    );
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('DROP TABLE `idea_reviews`');
  }
}
