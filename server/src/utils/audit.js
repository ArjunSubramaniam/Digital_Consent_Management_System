const prisma = require('../db');

async function writeAudit({ action, userId }) {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        userId: userId || null
      }
    });
  } catch (e) {
    // Don't fail the main request if audit logging fails.
  }
}

module.exports = { writeAudit };

