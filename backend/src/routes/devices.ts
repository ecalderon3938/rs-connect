import { Router } from 'express';
import { prisma } from '../server';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const devices = await prisma.device.findMany({
      include: { room: true, home: true }
    });
    res.json(devices);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch devices' });
  }
});

router.post('/:deviceId/control', async (req, res) => {
  try {
    const { deviceId } = req.params;
    const { command, parameters } = req.body;

    const device = await prisma.device.findUnique({ where: { id: deviceId } });
    if (!device) {
      return res.status(404).json({ error: 'Device not found' });
    }

    await prisma.device.update({
      where: { id: deviceId },
      data: { 
        properties: parameters || {},
        updatedAt: new Date()
      }
    });

    res.json({ success: true, message: 'Device controlled successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to control device' });
  }
});

export default router;
