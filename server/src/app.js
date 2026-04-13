const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');
const swaggerUi = require('swagger-ui-express');

const { buildSwaggerSpec } = require('./swagger');
const { logger } = require('./utils/logger');
const { apiLimiter } = require('./middleware/rateLimiter');
const { errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth');
const consentRoutes = require('./routes/consents');
const adminRoutes = require('./routes/admin');
const auditRoutes = require('./routes/audit');

const { requireAuth } = require('./middleware/auth');

const app = express();

// Trust proxy only when explicitly enabled (prevents permissive rate-limit bypass warnings).
app.set('trust proxy', process.env.TRUST_PROXY === 'true');

app.use(helmet());

const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
app.use(cors({
  origin: clientOrigin,
  credentials: true
}));

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(apiLimiter());

// Minimal request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    logger.info(req.method + ' ' + req.originalUrl, {
      statusCode: res.statusCode,
      ms
    });
  });
  next();
});

app.get('/healthz', (req, res) => res.json({ ok: true }));

// Swagger docs
const swaggerSpec = buildSwaggerSpec();
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use('/auth', authRoutes);
app.use('/consents', consentRoutes);
app.use('/admin', adminRoutes);
app.use('/audit', auditRoutes);

// Example protected route to verify middleware
app.get('/me', requireAuth(), (req, res) => {
  res.json({ user: req.user });
});

app.use(errorHandler);

module.exports = { app };

