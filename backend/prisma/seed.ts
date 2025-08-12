import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@rsconnect.local' },
    update: {},
    create: {
      email: 'admin@rsconnect.local',
      password: await bcrypt.hash('admin123', 12),
      name: 'Administrator',
      role: 'ADMIN'
    }
  });

  const demoHome = await prisma.home.upsert({
    where: { id: 'demo-home-id' },
    update: {},
    create: {
      id: 'demo-home-id',
      name: 'Demo Smart Home',
      description: 'Demonstration smart home with sample devices',
      address: '123 Smart Street, Tech City',
      ownerId: adminUser.id
    }
  });

  // Create rooms
  const rooms = [
    { name: 'Living Room', color: '#3B82F6', positionX: 0, positionY: 0, width: 150, height: 200 },
    { name: 'Kitchen', color: '#F59E0B', positionX: 150, positionY: 0, width: 120, height: 150 },
    { name: 'Bedroom', color: '#8B5CF6', positionX: 0, positionY: 200, width: 130, height: 160 },
    { name: 'Bathroom', color: '#06B6D4', positionX: 150, positionY: 150, width: 80, height: 100 }
  ];

  for (const roomData of rooms) {
    await prisma.room.create({
      data: { ...roomData, homeId: demoHome.id }
    });
  }

  // Create devices
  const devices = [
    {
      name: 'Living Room Light',
      type: 'light',
      protocol: 'matter',
      manufacturer: 'Philips',
      model: 'Hue White and Color',
      capabilities: ['onoff', 'dimmer', 'color'],
      properties: { on: false, brightness: 75, hue: 200 },
      roomName: 'Living Room'
    },
    {
      name: 'Kitchen Thermostat',
      type: 'thermostat',
      protocol: 'zigbee',
      manufacturer: 'Nest',
      model: 'Learning Thermostat',
      capabilities: ['temperature', 'heating'],
      properties: { temperature: 72, targetTemperature: 72 },
      roomName: 'Kitchen'
    }
  ];

  const createdRooms = await prisma.room.findMany({ where: { homeId: demoHome.id } });

  for (const deviceData of devices) {
    const room = createdRooms.find(r => r.name === deviceData.roomName);
    await prisma.device.create({
      data: {
        name: deviceData.name,
        type: deviceData.type,
        protocol: deviceData.protocol,
        manufacturer: deviceData.manufacturer,
        model: deviceData.model,
        online: true,
        capabilities: deviceData.capabilities,
        properties: deviceData.properties,
        homeId: demoHome.id,
        roomId: room?.id
      }
    });
  }

  console.log('✅ Database seed completed!');
}

main()
  .catch(console.error)
  .finally(async () => await prisma.$disconnect());
