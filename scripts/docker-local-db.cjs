const { spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');

const apiRoot = path.join(__dirname, '..', 'apps', 'api');
const schemaPath = path.join(apiRoot, 'prisma', 'schema.prisma');
const grantsPath = path.join(apiRoot, 'prisma', 'provisioning', 'api-runtime-grants.sql');
const requireFromApi = createRequire(path.join(apiRoot, 'package.json'));
const database = 'chatto_local';
const runtimeRole = 'chatto_api_runtime';

function readPassword(file) {
  const password = readFileSync(file, 'utf8').trim();
  if (!/^[a-f0-9]{64}$/.test(password)) throw new Error('Invalid local secret');
  return password;
}

function databaseUrl(user, password) {
  return `postgresql://${user}:${password}@postgres:5432/${database}`;
}

function runPrisma(url, args) {
  const cli = requireFromApi.resolve('prisma/build/index.js');
  const result = spawnSync(process.execPath, [cli, ...args, '--schema', schemaPath], {
    cwd: apiRoot,
    env: { ...process.env, DATABASE_URL: url, CHECKPOINT_DISABLE: '1' },
    stdio: 'ignore',
  });
  if (result.status !== 0) throw new Error('Prisma command failed');
}

async function provisionRole(admin, password) {
  await admin.$transaction(async tx => {
    const [identity] = await tx.$queryRaw`SELECT current_database() AS database, current_user AS username`;
    if (identity.database !== database || identity.username !== 'postgres') throw new Error('Unexpected local database');
    // Serializes a repeated or concurrent invocation within this local database.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(294730204)`;
    const [role] = await tx.$queryRaw`SELECT rolcanlogin AS login FROM pg_roles WHERE rolname = ${runtimeRole}`;
    if (!role) {
      // The role name is constant and the generated password was validated as hex.
      await tx.$executeRawUnsafe(`CREATE ROLE chatto_api_runtime LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${password}'`);
    } else if (!role.login) {
      throw new Error('Existing local API role does not permit login');
    }
    // The shared grants script checks that the API cannot create database objects.
    await tx.$executeRaw`REVOKE CREATE, TEMPORARY ON DATABASE chatto_local FROM PUBLIC`;
    await tx.$executeRaw`REVOKE CREATE ON SCHEMA public FROM PUBLIC`;
  });
}

async function main() {
  let stage = 'reading the local database secrets';
  let admin;
  let runtime;
  try {
    const adminPassword = readPassword('/run/chatto-admin/postgres-password');
    const runtimePassword = readPassword('/run/chatto-db/app-password');
    const adminUrl = databaseUrl('postgres', adminPassword);
    const runtimeUrl = databaseUrl(runtimeRole, runtimePassword);
    const { PrismaClient } = requireFromApi('@prisma/client');

    stage = 'applying migrations';
    console.log('Applying Chatto migrations to the local database.');
    runPrisma(adminUrl, ['migrate', 'deploy']);

    stage = 'provisioning the restricted API login';
    admin = new PrismaClient({ datasourceUrl: adminUrl });
    await provisionRole(admin, runtimePassword);

    stage = 'applying the API database grants';
    runPrisma(adminUrl, ['db', 'execute', '--file', grantsPath]);

    stage = 'verifying the restricted API login';
    runtime = new PrismaClient({ datasourceUrl: runtimeUrl });
    const [access] = await runtime.$queryRaw`SELECT
      current_user AS username,
      current_database() AS database,
      has_table_privilege(current_user, 'public.platforms', 'SELECT') AS can_read_platforms,
      has_table_privilege(current_user, 'public._prisma_migrations', 'SELECT') AS can_read_migrations`;
    if (access.database !== database || access.username !== runtimeRole ||
        !access.can_read_platforms || access.can_read_migrations) throw new Error('Unexpected API role permissions');

    console.log('Chatto local database and restricted API login are ready.');
  } catch {
    console.error(`Local database setup failed while ${stage}.`);
    process.exitCode = 1;
  } finally {
    await Promise.allSettled([admin?.$disconnect(), runtime?.$disconnect()]);
  }
}

void main();
