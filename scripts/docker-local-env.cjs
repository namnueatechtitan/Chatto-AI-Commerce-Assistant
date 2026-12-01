const { randomBytes, randomUUID } = require('node:crypto');
const { linkSync, readFileSync, unlinkSync, writeFileSync } = require('node:fs');

const files = {
  postgres: '/run/chatto-admin/postgres-password',
  database: '/run/chatto-db/app-password',
  ai: '/run/chatto-service/ai-token',
  internal: '/run/chatto-service/internal-token',
  line: '/run/chatto-line/key',
};

function readSecret(file) {
  const value = readFileSync(file, 'utf8').trim();
  if (!/^[a-f0-9]{64}$/.test(value)) throw new Error('Invalid local secret');
  return value;
}

function initializeSecret(file) {
  try {
    return readSecret(file);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const temporary = `${file}.${randomUUID()}.tmp`;
  writeFileSync(temporary, `${randomBytes(32).toString('hex')}\n`, { flag: 'wx', mode: 0o600 });
  try {
    // Publish a complete file without replacing an existing password or key.
    linkSync(temporary, file);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  } finally {
    unlinkSync(temporary);
  }
  return readSecret(file);
}

try {
  const target = process.argv[2];
  if (target === 'init') {
    for (const file of Object.values(files)) initializeSecret(file);
    console.log('Chatto local credentials are ready.');
  } else if (target === 'api' || target === 'ai') {
    process.env.AI_SERVICE_TOKEN = readSecret(files.ai);
    process.env.INTERNAL_SERVICE_TOKEN = readSecret(files.internal);
    if (target === 'api') {
      const password = readSecret(files.database);
      process.env.DATABASE_URL = `postgresql://chatto_api_runtime:${password}@postgres:5432/chatto_local`;
      const key = Buffer.from(readSecret(files.line), 'hex').toString('base64');
      process.env.LINE_CREDENTIAL_ACTIVE_KEY_ID = 'local-v1';
      process.env.LINE_CREDENTIAL_KEYRING = JSON.stringify({ 'local-v1': key });
      require('../apps/api/dist/main.js');
    } else {
      require('../apps/ai-service/dist/index.js');
    }
  } else {
    throw new Error('Unexpected local startup command');
  }
} catch {
  console.error('Chatto could not initialize or read its local credentials. Check the Docker secret volumes.');
  process.exitCode = 1;
}
