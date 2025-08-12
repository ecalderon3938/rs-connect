import { Router } from 'express';
import { prisma } from '../server';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const homes = await prisma.home.findMany({
      include: {
        rooms: { include: { devices: true } },
        devices: true,
        owner: { select: { id: true, name: true, email: true } }
      }
    });
    res.json(homes);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch homes' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { name, description, address } = req.body;
    // TODO: Get ownerId from auth middleware
    const ownerId = 'demo-user-id'; // Placeholder
    
    const home = await prisma.home.create({
      data: { name, description, address, ownerId },
      include: { rooms: true, devices: true }
    });
    
    res.json(home);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create home' });
  }
});

export default router;
