const express = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/asyncHandler');

const router = express.Router();

router.get('/', requireAuth(), asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 10)));
  const items = await prisma.auditLog.findMany({
    where: { userId: req.user.id },
    orderBy: { timestamp: 'desc' },
    take: limit
  });
  res.json({ items });
}));

module.exports = router;

