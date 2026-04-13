const { execSync } = require('child_process');

const fallbackDb =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/dcm_test?schema=public';

// Prisma generate needs DATABASE_URL present (but it won't connect during generate).
execSync('npx prisma generate --schema ../prisma/schema.prisma', {
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: fallbackDb }
});

execSync('npx jest --runInBand', {
  stdio: 'inherit',
  env: process.env
});

