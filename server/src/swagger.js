const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Digital Consent Management Platform API',
      version: '1.0.0'
    },
    servers: [{ url: process.env.API_BASE_URL || 'http://localhost:3000' }],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'access_token'
        }
      }
    },
    security: [{ cookieAuth: [] }]
  },
  apis: ['src/routes/*.js']
};

function buildSwaggerSpec() {
  return swaggerJsdoc(options);
}

module.exports = { buildSwaggerSpec };

