import { NestFactory } from '@nestjs/core';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { CreateEventDto } from '../src/events/dto/create-event.dto';
import { Event, EventStatus } from '../src/events/entities/event.entity';

async function main() {
  if (process.env.NODE_ENV !== 'development')
    throw new Error('Este comando exige NODE_ENV=development.');
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error'],
  });
  try {
    const catalog = JSON.parse(
      readFileSync(join(__dirname, 'events-catalog.json'), 'utf8'),
    ) as CreateEventDto[];
    let created = 0;
    await app.get(DataSource).transaction(async (manager) => {
      const repository = manager.getRepository(Event);
      for (const dto of catalog) {
        if (await repository.existsBy({ slug: dto.slug })) continue;
        await repository.save(
          repository.create({
            ...dto,
            program: [],
            speakers: [],
            status: EventStatus.PUBLISHED,
            publishedAt: new Date(),
          }),
        );
        created++;
      }
    });
    console.log(
      `Catálogo de eventos: ${created} adicionados. Cadastros existentes preservados.`,
    );
  } finally {
    await app.close();
  }
}
void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
