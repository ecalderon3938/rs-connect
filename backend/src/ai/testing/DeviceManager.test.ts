import { DeviceManager } from '../integration/DeviceManager';
import { DeviceType, DeviceStatus, DeviceAction } from '../types';

describe('DeviceManager', () => {
  let deviceManager: DeviceManager;

  beforeEach(() => {
    deviceManager = new DeviceManager();
  });

  describe('device retrieval', () => {
    test('should get device by ID', () => {
      const device = deviceManager.getDevice('light_001');
      expect(device).toBeDefined();
      expect(device?.name).toBe('Living Room Chandelier');
    });

    test('should return undefined for non-existent device', () => {
      const device = deviceManager.getDevice('non_existent');
      expect(device).toBeUndefined();
    });

    test('should get all devices', () => {
      const devices = deviceManager.getAllDevices();
      expect(devices.length).toBeGreaterThan(0);
    });

    test('should get devices by type', () => {
      const lights = deviceManager.getDevicesByType(DeviceType.LIGHT);
      expect(lights.length).toBeGreaterThan(0);
      expect(lights.every(d => d.type === DeviceType.LIGHT)).toBe(true);
    });

    test('should get devices by location', () => {
      const devices = deviceManager.getDevicesByLocation('living room');
      expect(devices.length).toBeGreaterThan(0);
      expect(devices.every(d => d.location === 'living room')).toBe(true);
    });
  });

  describe('device actions', () => {
    test('should execute light on action', async () => {
      const action: DeviceAction = {
        deviceId: 'light_001',
        action: 'on',
        parameters: { level: 100 }
      };

      const result = await deviceManager.executeAction(action);
      expect(result).toBe(true);
      
      const device = deviceManager.getDevice('light_001');
      expect(device?.metadata?.level).toBe(100);
    });

    test('should execute light off action', async () => {
      const action: DeviceAction = {
        deviceId: 'light_001',
        action: 'off'
      };

      const result = await deviceManager.executeAction(action);
      expect(result).toBe(true);
      
      const device = deviceManager.getDevice('light_001');
      expect(device?.metadata?.level).toBe(0);
    });

    test('should fail for non-existent device', async () => {
      const action: DeviceAction = {
        deviceId: 'non_existent',
        action: 'on'
      };

      const result = await deviceManager.executeAction(action);
      expect(result).toBe(false);
    });

    test('should execute shade action', async () => {
      const action: DeviceAction = {
        deviceId: 'shade_001',
        action: 'open'
      };

      const result = await deviceManager.executeAction(action);
      expect(result).toBe(true);
      
      const device = deviceManager.getDevice('shade_001');
      expect(device?.metadata?.position).toBe(100);
    });

    test('should execute thermostat action', async () => {
      const action: DeviceAction = {
        deviceId: 'thermostat_001',
        action: 'set_temperature',
        parameters: { temperature: 75 }
      };

      const result = await deviceManager.executeAction(action);
      expect(result).toBe(true);
      
      const device = deviceManager.getDevice('thermostat_001');
      expect(device?.metadata?.temperature).toBe(75);
    });
  });

  describe('device management', () => {
    test('should add new device', () => {
      const newDevice = {
        id: 'test_device',
        name: 'Test Device',
        type: DeviceType.LIGHT,
        status: DeviceStatus.ONLINE,
        capabilities: ['on', 'off'],
        location: 'test room'
      };

      deviceManager.addDevice(newDevice);
      const device = deviceManager.getDevice('test_device');
      expect(device).toBeDefined();
      expect(device?.name).toBe('Test Device');
    });

    test('should remove device', () => {
      const result = deviceManager.removeDevice('light_001');
      expect(result).toBe(true);
      
      const device = deviceManager.getDevice('light_001');
      expect(device).toBeUndefined();
    });

    test('should update device status', () => {
      deviceManager.updateDeviceStatus('light_001', DeviceStatus.OFFLINE);
      const device = deviceManager.getDevice('light_001');
      expect(device?.status).toBe(DeviceStatus.OFFLINE);
    });
  });

  describe('statistics', () => {
    test('should get device statistics', () => {
      const stats = deviceManager.getDeviceStatistics();
      expect(stats.total).toBeGreaterThan(0);
      expect(stats.online).toBeGreaterThan(0);
      expect(stats.byType).toBeDefined();
      expect(stats.byLocation).toBeDefined();
    });
  });
});