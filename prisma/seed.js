const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  // Demo credentials
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@demo.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';
  const userEmail = process.env.SEED_USER_EMAIL || 'user@demo.com';
  const userPassword = process.env.SEED_USER_PASSWORD || 'User@12345';

  const adminHash = await bcrypt.hash(adminPassword, 10);
  const userHash = await bcrypt.hash(userPassword, 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { password: adminHash, role: 'ADMIN' },
    create: { email: adminEmail, password: adminHash, role: 'ADMIN' }
  });

  const user = await prisma.user.upsert({
    where: { email: userEmail },
    update: { password: userHash, role: 'USER' },
    create: { email: userEmail, password: userHash, role: 'USER' }
  });

  // Seed a sample consent (active)
  await prisma.consent.createMany({
    data: [
      {
        userId: user.id,
        purpose: 'MARKETING',
        dataTypes: ['EMAIL', 'PHONE'],
        status: 'ACTIVE',
        expiryDate: new Date(Date.now() + 30 * 86400000),
        signature: 'Demo Signature',
        details: {
          fullName: 'Demo User',
          phone: '9999999999',
          organization: 'Demo Org',
          marketing: true,
          analytics: false,
          research: false,
          medical: false,
          thirdPartySharing: false,
          location: true,
          health: false,
          financial: false,
          termsAccepted: true,
          consentPurposeDisplay: 'Marketing'
        }
      }
    ],
    skipDuplicates: true
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

