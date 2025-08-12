/**
 * AI Routes for RS Connect
 * Handles voice commands, recommendations, and AI training
 */

import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { authenticate } from '../middleware/auth';
import { aiIntegration } from '../services/aiIntegration';
import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';

const router = Router();

/**
 * POST /api/v1/ai/voice-command
 * Process a voice command through AI
 */
router.post(
  '/voice-command',
  authenticate,
  [
    body('input').isString().notEmpty().withMessage('Voice input is required'),
    body('context').optional().isObject(),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { input, context } = req.body;
      const userId = req.user!.id;

      // Process voice command through AI
      const result = await aiIntegration.processVoiceCommand(userId, input, context);

      // Track usage analytics
      await prisma.event.create({
        data: {
          type: 'VOICE_COMMAND',
          data: {
            input,
            result,
          },
          userId,
        },
      });

      res.json({
        success: true,
        ...result,
      });
    } catch (error) {
      logger.error('Voice command error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to process voice command',
      });
    }
  }
);

/**
 * GET /api/v1/ai/recommendations
 * Get AI-powered recommendations for the user
 */
router.get('/recommendations', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const recommendations = await aiIntegration.getRecommendations(userId);

    res.json({
      success: true,
      recommendations,
      timestamp: new Date(),
    });
  } catch (error) {
    logger.error('Recommendations error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get recommendations',
    });
  }
});

/**
 * POST /api/v1/ai/train
 * Provide feedback to train the AI
 */
router.post(
  '/train',
  authenticate,
  [
    body('commandId').isString().notEmpty(),
    body('feedback').isIn(['positive', 'negative']),
    body('correction').optional().isString(),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { commandId, feedback, correction } = req.body;
      const userId = req.user!.id;

      await aiIntegration.trainWithFeedback(userId, commandId, feedback, correction);

      res.json({
        success: true,
        message: 'Training feedback received',
      });
    } catch (error) {
      logger.error('Training error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to process training feedback',
      });
    }
  }
);

/**
 * GET /api/v1/ai/patterns
 * Get detected usage patterns
 */
router.get('/patterns', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const patterns = await aiIntegration.analyzePatterns(userId);

    res.json({
      success: true,
      patterns,
      timestamp: new Date(),
    });
  } catch (error) {
    logger.error('Patterns error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to analyze patterns',
    });
  }
});

/**
 * POST /api/v1/ai/natural-search
 * Natural language search for devices
 */
router.post(
  '/natural-search',
  authenticate,
  [body('query').isString().notEmpty()],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { query } = req.body;
      const userId = req.user!.id;

      // Process natural language query
      const aiResponse = await aiIntegration.processVoiceCommand(
        userId,
        `find devices: ${query}`,
        { searchMode: true }
      );

      // Get matching devices based on AI interpretation
      const devices = await prisma.device.findMany({
        where: {
          room: {
            home: {
              userId,
            },
          },
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { type: { contains: query, mode: 'insensitive' } },
          ],
        },
        include: {
          room: {
            include: {
              home: true,
            },
          },
        },
      });

      res.json({
        success: true,
        query,
        interpretation: aiResponse.entities,
        devices,
      });
    } catch (error) {
      logger.error('Natural search error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to process search query',
      });
    }
  }
);

/**
 * GET /api/v1/ai/insights
 * Get AI insights and analytics
 */
router.get('/insights', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;

    // Get recent AI interactions
    const recentInteractions = await prisma.event.findMany({
      where: {
        userId,
        type: 'AI_INTERACTION',
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    // Get detected patterns
    const patterns = await prisma.event.findMany({
      where: {
        userId,
        type: 'AI_PATTERN_DETECTED',
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    // Get AI recommendations
    const recommendations = await prisma.event.findMany({
      where: {
        userId,
        type: 'AI_RECOMMENDATION',
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    // Calculate usage statistics
    const stats = {
      totalCommands: recentInteractions.length,
      successRate: recentInteractions.filter((i: any) => i.data?.success).length / 
                   Math.max(recentInteractions.length, 1),
      mostUsedIntents: extractMostUsedIntents(recentInteractions),
      peakUsageHours: calculatePeakHours(recentInteractions),
    };

    res.json({
      success: true,
      insights: {
        stats,
        recentInteractions: recentInteractions.slice(0, 5),
        patterns,
        recommendations,
      },
      timestamp: new Date(),
    });
  } catch (error) {
    logger.error('Insights error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get AI insights',
    });
  }
});

/**
 * POST /api/v1/ai/scene-command
 * Execute complex scene commands through AI
 */
router.post(
  '/scene-command',
  authenticate,
  [
    body('command').isString().notEmpty(),
    body('devices').optional().isArray(),
  ],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { command, devices } = req.body;
      const userId = req.user!.id;

      // Process complex scene command
      const result = await aiIntegration.processVoiceCommand(
        userId,
        command,
        { 
          sceneMode: true,
          targetDevices: devices,
        }
      );

      res.json({
        success: true,
        ...result,
      });
    } catch (error) {
      logger.error('Scene command error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to execute scene command',
      });
    }
  }
);

/**
 * GET /api/v1/ai/voice-history
 * Get user's voice command history
 */
router.get('/voice-history', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    const history = await prisma.event.findMany({
      where: {
        userId,
        type: 'VOICE_COMMAND',
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });

    res.json({
      success: true,
      history,
      total: await prisma.event.count({
        where: {
          userId,
          type: 'VOICE_COMMAND',
        },
      }),
    });
  } catch (error) {
    logger.error('Voice history error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get voice history',
    });
  }
});

/**
 * POST /api/v1/ai/context-update
 * Update AI conversation context
 */
router.post(
  '/context-update',
  authenticate,
  [body('context').isObject()],
  async (req: Request, res: Response) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { context } = req.body;
      const userId = req.user!.id;

      // Store context update
      await prisma.event.create({
        data: {
          type: 'AI_CONTEXT_UPDATE',
          data: context,
          userId,
        },
      });

      res.json({
        success: true,
        message: 'Context updated',
      });
    } catch (error) {
      logger.error('Context update error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update context',
      });
    }
  }
);

// Helper functions
function extractMostUsedIntents(interactions: any[]): Record<string, number> {
  const intents: Record<string, number> = {};
  
  for (const interaction of interactions) {
    const intent = interaction.data?.intent;
    if (intent) {
      intents[intent] = (intents[intent] || 0) + 1;
    }
  }
  
  return intents;
}

function calculatePeakHours(interactions: any[]): number[] {
  const hourCounts: number[] = new Array(24).fill(0);
  
  for (const interaction of interactions) {
    const hour = new Date(interaction.createdAt).getHours();
    hourCounts[hour]++;
  }
  
  // Find top 3 peak hours
  const peaks = hourCounts
    .map((count, hour) => ({ hour, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map(p => p.hour);
  
  return peaks;
}

export default router;