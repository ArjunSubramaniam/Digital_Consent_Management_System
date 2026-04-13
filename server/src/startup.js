const { execSync } = require('child_process');

function run(cmd) {
  execSync(cmd, { stdio: 'inherit' });
}

async function bootstrap() {
  if (process.env.SKIP_DB_SETUP === 'true') return;
  if (!process.env.DATABASE_URL) {
    console.warn('DATABASE_URL not set; starting without DB setup.');
    return;
  }

  // Ensure schema exists and seed demo credentials
  run('npm run prisma:push --silent');
  run('npm run prisma:generate --silent');
  // Seed always (idempotent upserts)
  run('npm run seed --silent');
}

bootstrap()
  .then(() => require('./index'))
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error('Startup failed:', e);
    process.exit(1);
  });

