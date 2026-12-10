import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'BrandPulse AI REST API',
      version: '1.0.0',
      description: 'Enterprise-grade AI-powered brand health monitoring & sentiment analytics platform API documentation.',
    },
    servers: [
      {
        url: 'http://localhost:5000',
        description: 'Local Development Server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ['./src/routes/*.js'], // Targets our routing endpoints for documenting
};

let cachedSwaggerSpec = null;

const getSwaggerSpec = () => {
  if (!cachedSwaggerSpec) {
    cachedSwaggerSpec = swaggerJsdoc(options);
  }
  return cachedSwaggerSpec;
};

export const setupSwagger = (app) => {
  // Lazily build Swagger spec on first /api-docs request to keep server cold-start fast
  app.use('/api-docs', swaggerUi.serve, (req, res, next) =>
    swaggerUi.setup(getSwaggerSpec())(req, res, next)
  );
};
