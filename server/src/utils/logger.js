const winston = require('winston');

const { combine, timestamp, printf, errors } = winston.format;

const consoleFormat = printf(({ level, message, timestamp: ts, ...meta }) => {
  const rest = meta && Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${ts} [${level}] ${message}${rest}`;
});

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(
    errors({ stack: true }),
    timestamp(),
    consoleFormat
  ),
  transports: [new winston.transports.Console()]
});

module.exports = { logger };

