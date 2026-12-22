// Banco e servidor exclusivos deste teste: nenhum dado do ambiente é utilizado.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const request = require('supertest');
const { DataSource } = require('typeorm');
const { NestFactory } = require('@nestjs/core');
const { ValidationPipe } = require('@nestjs/common');
const { JwtService } = require('@nestjs/jwt');

const name = `semispe-ideas-test-${Date.now()}`;
const password = 'Disposable-test-only-123!';
const database = 'semispe_ideas_test';
const docker = (...args) =>
  execFileSync('docker', args, {
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    timeout: 20000,
  }).trim();
let source;
let app;
let started = false;

async function main() {
  try {
    docker(
      'run',
      '--detach',
      '--name',
      name,
      '-p',
      '127.0.0.1::3306',
      '-e',
      `MYSQL_ROOT_PASSWORD=${password}`,
      '-e',
      `MYSQL_DATABASE=${database}`,
      'mysql:8.3',
    );
    started = true;
    const port = Number(docker('port', name, '3306/tcp').split(':').at(-1));
    Object.assign(process.env, {
      NODE_ENV: 'production',
      DB_HOST: '127.0.0.1',
      DB_PORT: String(port),
      DB_USERNAME: 'root',
      DB_PASSWORD: password,
      DB_DATABASE: database,
      JWT_SECRET: 'ideas-local-integration-secret-only',
    });
    delete process.env.BOOTSTRAP_ADMIN_EMAIL;
    delete process.env.BOOTSTRAP_ADMIN_PASSWORD;
    delete process.env.SMTP_HOST;
    const root = path.resolve(__dirname, '../dist');
    source = new DataSource({
      type: 'mysql',
      host: '127.0.0.1',
      port,
      username: 'root',
      password,
      database,
      entities: [path.join(root, '**/*.entity.js')],
      migrations: [path.join(root, 'database/migrations/*.js')],
      synchronize: false,
    });
    const deadline = Date.now() + 90000;
    while (true) {
      try {
        await source.initialize();
        break;
      } catch (error) {
        if (Date.now() > deadline) throw error;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }
    assert.equal((await source.query('SHOW TABLES')).length, 0);
    const allMigrations = [...source.migrations];
    source.migrations.splice(
      0,
      source.migrations.length,
      ...allMigrations.filter(
        (migration) =>
          migration.name !== 'AddIdeaResidenceNeighborhood1798000000000',
      ),
    );
    await source.runMigrations();
    source.migrations.splice(0, source.migrations.length, ...allMigrations);
    const { AppModule } = require(path.join(root, 'app.module'));
    const { User, Role } = require(
      path.join(root, 'users/entities/user.entity'),
    );
    const { Idea } = require(path.join(root, 'ideas/entities/idea.entity'));
    const { IdeaReview } = require(
      path.join(root, 'ideas/entities/idea-review.entity'),
    );
    const users = source.getRepository(User);
    const ideas = source.getRepository(Idea);
    const reviews = source.getRepository(IdeaReview);
    const fixtures = [];
    for (const [index, role] of [
      Role.USER,
      Role.USER,
      Role.ADMIN,
      Role.ADMIN,
    ].entries()) {
      fixtures.push(
        await users.save(
          users.create({
            name: `Pessoa ${index}`,
            email: `p${index}@example.com`,
            password: 'not-used-for-login',
            role,
            phone: '98999999999',
            institution: 'Instituição',
          }),
        ),
      );
    }
    // Uma proposta anterior à mudança deve sobreviver ao upgrade sem bairro inventado.
    const legacy = await source.query(
      "INSERT INTO ideas (title, category, problem, solution, expectedBenefits, targetAudience, applicationArea, authorId) VALUES ('Ideia anterior', 'other', 'Problema', 'Solução', 'Benefício', 'Público', 'Cidade', ?)",
      [fixtures[0].id],
    );
    assert.equal((await source.runMigrations()).length, 1);
    assert.equal(
      (await ideas.findOneByOrFail({ id: legacy.insertId }))
        .residenceNeighborhood,
      null,
    );
    await ideas.delete(legacy.insertId);
    app = await NestFactory.create(AppModule, {
      logger: false,
      abortOnError: false,
    });
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
    const jwt = app.get(JwtService);
    const tokens = await Promise.all(
      fixtures.map((u) =>
        jwt.signAsync({
          sub: u.id,
          role: u.role,
          email: u.email,
          tokenVersion: u.tokenVersion,
        }),
      ),
    );
    const http = (method, url, token = tokens[2]) =>
      request(app.getHttpServer())
        [method](`/api/ideas${url}`)
        .set('Authorization', `Bearer ${token}`);
    const payload = {
      title: 'Mobilidade 100% acessível',
      category: 'mobility',
      residenceNeighborhood: '  BEQUIMA\u0303O  ',
      problem: 'Problema',
      solution: 'Solução',
      expectedBenefits: 'Benefícios',
      targetAudience: 'Moradores',
      applicationArea: 'São Luís',
    };
    const created = await http('post', '', tokens[0]).send(payload).expect(201);
    const id = created.body.id;
    assert.equal(created.body.status, 'submitted');
    assert.equal(created.body.residenceNeighborhood, 'Bequimão');
    assert.equal(
      (await ideas.findOneByOrFail({ id })).residenceNeighborhood,
      'Bequimão',
    );
    const options = await http('get', '/neighborhoods', tokens[0]).expect(200);
    assert.ok(options.body.includes('Bequimão'));
    await request(app.getHttpServer())
      .get('/api/ideas/neighborhoods')
      .expect(401);
    const { residenceNeighborhood: _bairro, ...withoutNeighborhood } = payload;
    await http('post', '', tokens[0]).send(withoutNeighborhood).expect(400);
    assert.equal(await ideas.countBy({ id }), 1, 'Envio persiste sem SMTP.');
    for (const field of ['password', 'cpf', 'cnpj', 'role', 'tokenVersion'])
      assert.equal(field in created.body.author, false);
    for (const url of ['/admin', `/admin/${id}`]) {
      await http('get', url, tokens[0]).expect(403);
      await request(app.getHttpServer()).get(`/api/ideas${url}`).expect(401);
    }
    await http('get', `/${id}`, tokens[1]).expect(403);
    const filtered = await http(
      'get',
      '/admin?search=100%25&category=mobility&status=submitted&limit=1&page=1',
    )
      .expect(200)
      .expect('Cache-Control', 'no-store');
    assert.equal(filtered.body.total, 1);
    assert.equal(filtered.body.items[0].id, id);
    assert.deepEqual(Object.keys(filtered.body.items[0].author).sort(), [
      'id',
      'name',
    ]);
    const empty = await http('get', '/admin?search=does-not-exist').expect(200);
    assert.equal(empty.body.total, 0);
    const page2 = await http('get', '/admin?limit=1&page=2').expect(200);
    assert.equal(page2.body.total, 1);
    assert.equal(page2.body.items.length, 0);
    await ideas.save({
      ...payload,
      title: 'Outra proposta',
      authorId: fixtures[1].id,
    });
    const literal = await http('get', '/admin?search=%25').expect(200);
    assert.equal(
      literal.body.total,
      1,
      'O caractere % deve ser buscado como texto, sem listar todas as ideias.',
    );
    const byEmail = await http('get', '/admin?search=p1%40example.com').expect(
      200,
    );
    assert.equal(byEmail.body.total, 1);
    assert.equal(byEmail.body.items[0].author.id, fixtures[1].id);
    const legacyList = await http('get', '').expect(200);
    assert.ok(Array.isArray(legacyList.body));
    const results = await Promise.all(
      [2, 3].map((index) =>
        http('patch', `/${id}/status`, tokens[index]).send({
          status: index === 2 ? 'evaluation' : 'approved',
          expectedStatus: 'submitted',
          note: `Parecer interno ${index}`,
        }),
      ),
    );
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal(await reviews.countBy({ ideaId: id }), 1);
    const actual = await ideas.findOneByOrFail({ id });
    const detail = await http('get', `/admin/${id}`).expect(200);
    assert.equal(detail.body.status, actual.status);
    assert.equal(detail.body.residenceNeighborhood, 'Bequimão');
    assert.equal(detail.body.reviews.length, 1);
    assert.ok(detail.body.reviews[0].reviewerName);
    for (const url of ['/mine', `/${id}`, '']) {
      const read = await http(
        'get',
        url,
        url === '' ? tokens[2] : tokens[0],
      ).expect(200);
      assert.equal(
        JSON.stringify(read.body).includes('Parecer interno'),
        false,
      );
      assert.equal(JSON.stringify(read.body).includes('reviews'), false);
      const own = Array.isArray(read.body)
        ? read.body.find((item) => item.id === id)
        : read.body;
      assert.equal(own.residenceNeighborhood, 'Bequimão');
    }
    await http('patch', `/${id}`, tokens[0])
      .send({ title: 'Tarde', residenceNeighborhood: 'Centro' })
      .expect(409);
    await http('patch', `/${id}/status`)
      .send({
        status: actual.status,
        expectedStatus: actual.status,
        note: '   ',
      })
      .expect(200);
    assert.equal(
      await reviews.countBy({ ideaId: id }),
      1,
      'Sem alteração não duplica histórico.',
    );
    await http('patch', `/${id}/status`)
      .send({
        status: actual.status,
        expectedStatus: actual.status,
        note: '  Anotação adicional  ',
      })
      .expect(200);
    assert.equal(await reviews.countBy({ ideaId: id }), 2);
    assert.equal(
      (await reviews.findOne({ where: { ideaId: id }, order: { id: 'DESC' } }))
        .note,
      'Anotação adicional',
    );
    // Falha na gravação do histórico também desfaz a mudança da etapa.
    await source.query(
      "CREATE TRIGGER fail_idea_review BEFORE INSERT ON idea_reviews FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'test rollback'",
    );
    try {
      await http('patch', `/${id}/status`)
        .send({ status: 'implemented', expectedStatus: actual.status })
        .expect(500);
      assert.equal((await ideas.findOneByOrFail({ id })).status, actual.status);
      assert.equal(await reviews.countBy({ ideaId: id }), 2);
    } finally {
      await source.query('DROP TRIGGER fail_idea_review');
    }
    await http('delete', `/${id}`).expect(409);
    await http('patch', `/${id}/status`)
      .send({ status: 'submitted', expectedStatus: actual.status })
      .expect(200);
    await http('delete', `/${id}`, tokens[0]).expect(409);
    await http('patch', `/${id}`, tokens[0])
      .send({
        title: 'Reaberta pelo admin',
        residenceNeighborhood: '  Novo   Bairro Comunitário ',
      })
      .expect(200);
    assert.equal(
      (await ideas.findOneByOrFail({ id })).residenceNeighborhood,
      'Novo Bairro Comunitário',
    );
    const fresh = await http('post', '', tokens[0]).send(payload).expect(201);
    await http('delete', `/${fresh.body.id}`, tokens[0]).expect(200);
    await http('patch', `/${id}/status`, tokens[3])
      .send({
        status: 'submitted',
        expectedStatus: 'submitted',
        note: 'Registro do segundo administrador.',
      })
      .expect(200);
    await users.delete(fixtures[3].id);
    const removedActor = await reviews.find({ where: { ideaId: id } });
    const preserved = removedActor.filter(
      (review) => review.reviewerName === fixtures[3].name,
    );
    assert.ok(preserved.length > 0);
    for (const review of preserved) assert.equal(review.reviewerId, null);
    await users.update(fixtures[2].id, {
      deactivatedAt: new Date(),
      tokenVersion: 1,
    });
    await http('get', '/admin').expect(401);
    await app.close();
    app = null;
    // Migration reversível, reaplicável e sem alterações pendentes de schema.
    await source.undoLastMigration();
    assert.equal(
      (
        await source.query(
          "SHOW COLUMNS FROM ideas LIKE 'residenceNeighborhood'",
        )
      ).length,
      0,
    );
    assert.equal(
      (await source.query("SHOW TABLES LIKE 'idea_reviews'")).length,
      1,
      'Reverter o bairro preserva as análises.',
    );
    assert.equal((await source.runMigrations()).length, 1);
    assert.equal((await source.runMigrations()).length, 0);
    assert.equal(
      (await ideas.findOneByOrFail({ id })).residenceNeighborhood,
      null,
    );
    const schema = await source.driver.createSchemaBuilder().log();
    const reviewChanges = schema.upQueries.filter(
      (query) =>
        query.query.includes('idea_reviews') || query.query.includes('`ideas`'),
    );
    assert.deepEqual(reviewChanges, []);
    console.log(
      'Gestão de ideias no MySQL: OK. Envio, filtros, permissões, privacidade, concorrência, rollback, histórico e migration verificados.',
    );
  } finally {
    if (app) await app.close();
    if (source?.isInitialized) await source.destroy();
    if (started) docker('rm', '--force', '--volumes', name);
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
