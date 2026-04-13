const { PrismaClient } = require('@prisma/client');

// Prevent creating multiple Prisma clients in dev.
const globalForPrisma = global;

const prisma =
  globalForPrisma.__dcm_prisma__ ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error']
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.__dcm_prisma__ = prisma;

module.exports = prisma;

