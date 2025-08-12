import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import winston from 'winston';

// Routes
import authRoutes from './routes/auth';
import homeRoutes from './routes/homes';
import deviceRoutes from './routes/devices';
import automationRoutes from './routes/automations';
import aiRoutes from './routes/ai';

// Services
import { aiIntegration } from './services/aiIntegration';

dotenv.config();

// Logger setup
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'rs-connect-api' },
  transports: [
    new winston.transports.File({ filename: 'data/logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'data/logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || "*",
    methods: ["GET", "POST", "PUT", "DELETE"]
  }
});

// Database
export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error']
});

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests from this IP',
  standardHeaders: true,
  legacyHeaders: false,
});

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('combined', { stream: { write: (message) => logger.info(message.trim()) } }));
app.use(compression());
app.use(limiter);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check
app.get('/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      services: {
        database: 'ok',
        api: 'ok'
      }
    });
  } catch (error) {
    logger.error('Health check failed:', error);
    res.status(503).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: 'Service unavailable'
    });
  }
});

// API routes
const apiPrefix = process.env.API_PREFIX || '/api/v1';

app.get('/', (req, res) => {
  res.json({
    name: 'RS Connect Smart Home API',
    version: '1.0.0',
    description: 'Open source smart home automation platform',
    features: {
      matter_support: true,
      zigbee_support: true,
      zwave_support: true,
      automation: true,
      scenes: true
    },
    endpoints: {
      health: '/health',
      api: apiPrefix,
      docs: '/docs'
    }
  });
});

app.use(`${apiPrefix}/auth`, authRoutes);
app.use(`${apiPrefix}/homes`, homeRoutes);
app.use(`${apiPrefix}/devices`, deviceRoutes);
app.use(`${apiPrefix}/automations`, automationRoutes);
app.use(`${apiPrefix}/ai`, aiRoutes);

// Socket.io
io.on('connection', (socket) => {
  logger.info(`Client connected: ${socket.id}`);
  
  socket.on('join-home', (homeId: string) => {
    socket.join(`home-${homeId}`);
    logger.info(`Client ${socket.id} joined home ${homeId}`);
  });
  
  socket.on('join-user', (userId: string) => {
    socket.join(`user:${userId}`);
    logger.info(`Client ${socket.id} joined user room ${userId}`);
  });
  
  socket.on('join-device', (deviceId: string) => {
    socket.join(`device:${deviceId}`);
    logger.info(`Client ${socket.id} joined device room ${deviceId}`);
  });
  
  socket.on('disconnect', (reason) => {
    logger.info(`Client disconnected: ${socket.id}, reason: ${reason}`);
  });
});

// Initialize AI Integration
aiIntegration.initialize(io);

export { io, logger };

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  logger.info(`🚀 RS Connect API server running on port ${PORT}`);
  logger.info(`📱 Health check: http://localhost:${PORT}/health`);
  logger.info(`🏠 Smart home platform ready!`);
});

process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  await prisma.$disconnect();
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});
