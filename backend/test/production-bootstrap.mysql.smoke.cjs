// Usa somente um banco descartável semispe_bootstrap_test_*, nunca produção.
const assert = require('node:assert/strict');
const path = require('node:path');
const bcrypt = require('bcrypt');
const request = require('supertest');
const { DataSource } = require('typeorm');
const { NestFactory } = require('@nestjs/core');
const { ConfigService } = require('@nestjs/config');

process.env.NODE_ENV = 'production';
assert.match(
  process.env.DB_DATABASE || '',
  /^semispe_bootstrap_test_[a-z0-9_]+$/,
);
const root = path.resolve(__dirname, '../dist');
const { AppModule } = require(path.join(root, 'app.module'));
const { User, Role } = require(path.join(root, 'users/entities/user.entity'));
const { Space } = require(path.join(root, 'spaces/entities/space.entity'));
const { InitialAdminService } = require(
  path.join(root, 'database/initial-admin.service'),
);
const migrationName = 'SeedSpacesCatalog1797520000000';
const email = 'initial-admin@example.com';
const password = 'Bootstrap-test-only-123!';
const source = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [path.join(root, '**/*.entity.js')],
  migrations: [path.join(root, 'database/migrations/*.js')],
  synchronize: false,
});

async function boot(adminEmail = email, adminPassword = password) {
  process.env.BOOTSTRAP_ADMIN_EMAIL = adminEmail;
  process.env.BOOTSTRAP_ADMIN_PASSWORD = adminPassword;
  const app = await NestFactory.create(AppModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    app.setGlobalPrefix('api');
    await app.init();
    return app;
  } catch (error) {
    await app.close();
    throw error;
  }
}

async function main() {
  await source.initialize();
  try {
    assert.equal(
      (await source.query('SHOW TABLES')).length,
      0,
      'Use um banco novo e descartável.',
    );
    const migrations = [...source.migrations];
    source.migrations.splice(
      0,
      source.migrations.length,
      ...migrations.filter((m) => m.name !== migrationName),
    );
    await source.runMigrations();
    source.migrations.splice(0, source.migrations.length, ...migrations);

    const spaces = source.getRepository(Space);
    const original = await spaces.save(
      spaces.create({
        name: 'SALA DE REUNIAO 1',
        capacity: 99,
        state: 'inactive',
        equipment: ['equipamento existente'],
        photoUrls: ['/preservar.jpg'],
      }),
    );
    const users = source.getRepository(User);
    const auditorium = await spaces.save(
      spaces.create({ name: 'Miniauditório', capacity: 45, state: 'inactive' }),
    );
    const common = await users.save(
      users.create({
        name: 'Conta comum',
        email: 'common-bootstrap@example.com',
        password: await bcrypt.hash(password, 10),
        role: Role.USER,
      }),
    );
    await assert.rejects(boot(common.email), /Nenhuma conta foi promovida/);
    assert.equal(
      (await users.findOneByOrFail({ id: common.id })).role,
      Role.USER,
    );
    assert.equal(await users.countBy({ role: Role.ADMIN }), 0);

    let app = await boot();
    try {
      const response = await request(app.getHttpServer())
        .get('/api/spaces')
        .expect(200);
      assert.equal(response.body.length, 5);
      const preserved = await spaces.findOneByOrFail({ id: original.id });
      assert.equal(preserved.capacity, 99);
      assert.equal(preserved.state, 'inactive');
      assert.deepEqual(preserved.equipment, original.equipment);
      assert.deepEqual(preserved.photoUrls, original.photoUrls);
      assert.equal(
        (await spaces.findOneByOrFail({ id: auditorium.id })).capacity,
        45,
      );
      const login = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email, password })
        .expect(200);
      assert.equal(login.body.user.role, Role.ADMIN);
      assert.ok(login.body.accessToken);
    } finally {
      await app.close();
    }

    const admin = await users.findOneByOrFail({ email });
    assert.notEqual(admin.password, password);
    assert.equal(await bcrypt.compare(password, admin.password), true);
    app = await boot(
      'another-initial-admin@example.com',
      'Another-test-password-123!',
    );
    await app.close();
    assert.equal(await users.countBy({ role: Role.ADMIN }), 1);
    assert.equal(
      (await users.findOneByOrFail({ id: admin.id })).password,
      admin.password,
    );
    assert.equal((await source.runMigrations()).length, 0);

    // Deploys futuros não recriam uma sala removida intencionalmente.
    await spaces.delete({ id: auditorium.id });
    app = await boot('', '');
    await app.close();
    assert.equal(await spaces.count(), 4);
    // Reversão da carga inicial não apaga salas nem dados vinculados.
    await source.undoLastMigration();
    assert.equal(await spaces.count(), 4);
    await source.runMigrations();
    assert.equal(await spaces.count(), 5);
    assert.equal(
      (await spaces.findOneByOrFail({ id: original.id })).capacity,
      99,
    );

    // Mesmo com duas inicializações concorrentes, apenas um admin é criado.
    await users.delete({ id: admin.id });
    const initialize = (address) =>
      new InitialAdminService(
        source,
        new ConfigService({
          nodeEnv: 'production',
          BOOTSTRAP_ADMIN_EMAIL: address,
          BOOTSTRAP_ADMIN_PASSWORD: password,
        }),
      ).onApplicationBootstrap();
    await Promise.all([
      initialize('first-racer@example.com'),
      initialize('second-racer@example.com'),
    ]);
    assert.equal(await users.countBy({ role: Role.ADMIN }), 1);
    assert.equal(
      (await users.findOneByOrFail({ id: common.id })).role,
      Role.USER,
    );
    console.log(
      'Produção: migrations compiladas, catálogo preservado, login admin, repetição, ausência de promoção e concorrência MySQL OK.',
    );
  } finally {
    await source.destroy();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
