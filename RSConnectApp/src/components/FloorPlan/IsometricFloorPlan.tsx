import React, { useMemo } from 'react';
import { View, Dimensions, StyleSheet } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import Svg, {
  Path,
  G,
  Text as SvgText,
  Circle,
  Rect,
  Defs,
  LinearGradient,
  Stop,
} from 'react-native-svg';
import { Device, Room } from '../../types';
import DeviceIcon from './DeviceIcon';

interface FloorPlanProps {
  rooms: Room[];
  onRoomPress: (roomId: string) => void;
  onDevicePress: (deviceId: string) => void;
  screenWidth?: number;
  screenHeight?: number;
}

interface RoomConfig {
  id: string;
  name: string;
  color: string;
  gradientId: string;
  vertices: Array<[number, number]>;
  labelPosition: [number, number];
  deviceAreas: Array<{ x: number; y: number; radius: number }>;
}

const IsometricFloorPlan: React.FC<FloorPlanProps> = ({
  rooms,
  onRoomPress,
  onDevicePress,
  screenWidth = Dimensions.get('window').width,
  screenHeight = 400,
}) => {
  const theme = useTheme();

  // Isometric projection transformation
  const toIsometric = (x: number, y: number, z: number = 0): [number, number] => {
    const isoX = (x - y) * Math.cos(Math.PI / 6);
    const isoY = (x + y) * Math.sin(Math.PI / 6) - z;
    return [isoX, isoY];
  };

  // Scale factor based on screen width
  const scale = Math.min(screenWidth / 400, screenHeight / 300);

  // Room configurations with isometric coordinates
  const roomConfigs: RoomConfig[] = useMemo(() => [
    {
      id: 'living-room',
      name: 'Living Room',
      color: '#E3F2FD',
      gradientId: 'livingGradient',
      vertices: [
        toIsometric(0, 0),
        toIsometric(120, 0),
        toIsometric(120, 80),
        toIsometric(0, 80),
      ],
      labelPosition: toIsometric(60, 40),
      deviceAreas: [
        { x: toIsometric(30, 20)[0], y: toIsometric(30, 20)[1], radius: 8 },
        { x: toIsometric(90, 60)[0], y: toIsometric(90, 60)[1], radius: 8 },
      ],
    },
    {
      id: 'kitchen',
      name: 'Kitchen',
      color: '#E8F5E8',
      gradientId: 'kitchenGradient',
      vertices: [
        toIsometric(120, 0),
        toIsometric(200, 0),
        toIsometric(200, 60),
        toIsometric(120, 60),
      ],
      labelPosition: toIsometric(160, 30),
      deviceAreas: [
        { x: toIsometric(140, 30)[0], y: toIsometric(140, 30)[1], radius: 8 },
        { x: toIsometric(180, 40)[0], y: toIsometric(180, 40)[1], radius: 8 },
      ],
    },
    {
      id: 'bedroom',
      name: 'Bedroom',
      color: '#FCE4EC',
      gradientId: 'bedroomGradient',
      vertices: [
        toIsometric(120, 60),
        toIsometric(200, 60),
        toIsometric(200, 120),
        toIsometric(120, 120),
      ],
      labelPosition: toIsometric(160, 90),
      deviceAreas: [
        { x: toIsometric(140, 80)[0], y: toIsometric(140, 80)[1], radius: 8 },
        { x: toIsometric(180, 100)[0], y: toIsometric(180, 100)[1], radius: 8 },
      ],
    },
    {
      id: 'bathroom',
      name: 'Bathroom',
      color: '#FFF9C4',
      gradientId: 'bathroomGradient',
      vertices: [
        toIsometric(0, 80),
        toIsometric(60, 80),
        toIsometric(60, 120),
        toIsometric(0, 120),
      ],
      labelPosition: toIsometric(30, 100),
      deviceAreas: [
        { x: toIsometric(30, 100)[0], y: toIsometric(30, 100)[1], radius: 8 },
      ],
    },
    {
      id: 'dining-room',
      name: 'Dining Room',
      color: '#F3E5F5',
      gradientId: 'diningGradient',
      vertices: [
        toIsometric(60, 80),
        toIsometric(120, 80),
        toIsometric(120, 120),
        toIsometric(60, 120),
      ],
      labelPosition: toIsometric(90, 100),
      deviceAreas: [
        { x: toIsometric(90, 90)[0], y: toIsometric(90, 90)[1], radius: 8 },
        { x: toIsometric(90, 110)[0], y: toIsometric(90, 110)[1], radius: 8 },
      ],
    },
  ], []);

  // Create path string from vertices
  const createPath = (vertices: Array<[number, number]>): string => {
    if (vertices.length === 0) return '';
    
    const scaledVertices = vertices.map(([x, y]) => [
      (x * scale) + (screenWidth / 2) - (100 * scale),
      (y * scale) + 50,
    ]);

    let path = `M${scaledVertices[0][0]},${scaledVertices[0][1]}`;
    scaledVertices.slice(1).forEach(([x, y]) => {
      path += ` L${x},${y}`;
    });
    path += ' Z';
    return path;
  };

  // Get device icon based on device type
  const getDeviceIcon = (device: Device): string => {
    switch (device.type) {
      case 'light':
        return device.properties.isOn ? '💡' : '🔅';
      case 'thermostat':
        return '🌡️';
      case 'sensor':
        return '📡';
      case 'switch':
        return device.properties.isOn ? '🔘' : '⚪';
      default:
        return '📱';
    }
  };

  // Find room config by ID
  const getRoomConfig = (roomId: string): RoomConfig | undefined => {
    return roomConfigs.find(config => 
      rooms.find(room => room.name.toLowerCase().replace(' ', '-') === config.id)
    );
  };

  return (
    <View style={styles.container}>
      <Svg
        width={screenWidth}
        height={screenHeight}
        viewBox={`0 0 ${screenWidth} ${screenHeight}`}
      >
        <Defs>
          {roomConfigs.map((config) => (
            <LinearGradient
              key={config.gradientId}
              id={config.gradientId}
              x1="0"
              y1="0"
              x2="1"
              y2="1"
            >
              <Stop offset="0" stopColor={config.color} stopOpacity="1" />
              <Stop offset="1" stopColor={config.color} stopOpacity="0.7" />
            </LinearGradient>
          ))}
        </Defs>

        {/* Room floors */}
        {roomConfigs.map((config) => {
          const matchingRoom = rooms.find(room => 
            room.name.toLowerCase().replace(' ', '-') === config.id
          );
          
          if (!matchingRoom) return null;

          return (
            <G key={config.id}>
              {/* Room floor */}
              <Path
                d={createPath(config.vertices)}
                fill={`url(#${config.gradientId})`}
                stroke={theme.colors.outline}
                strokeWidth="1"
                onPress={() => onRoomPress(matchingRoom.id)}
              />

              {/* Room walls (3D effect) */}
              {config.vertices.map((vertex, index) => {
                const nextVertex = config.vertices[(index + 1) % config.vertices.length];
                const [x1, y1] = [(vertex[0] * scale) + (screenWidth / 2) - (100 * scale), (vertex[1] * scale) + 50];
                const [x2, y2] = [(nextVertex[0] * scale) + (screenWidth / 2) - (100 * scale), (nextVertex[1] * scale) + 50];
                
                // Only draw walls for edges that should have walls (simplified)
                if (index < 2) { // Front and right walls
                  const wallHeight = 20;
                  return (
                    <Path
                      key={`wall-${index}`}
                      d={`M${x1},${y1} L${x2},${y2} L${x2},${y2 - wallHeight} L${x1},${y1 - wallHeight} Z`}
                      fill={config.color}
                      stroke={theme.colors.outline}
                      strokeWidth="0.5"
                      opacity="0.8"
                    />
                  );
                }
                return null;
              })}

              {/* Room label */}
              <SvgText
                x={(config.labelPosition[0] * scale) + (screenWidth / 2) - (100 * scale)}
                y={(config.labelPosition[1] * scale) + 55}
                fill={theme.colors.onSurface}
                fontSize="12"
                fontWeight="bold"
                textAnchor="middle"
              >
                {config.name}
              </SvgText>

              {/* Devices in this room */}
              {matchingRoom.devices.map((device, deviceIndex) => {
                const deviceArea = config.deviceAreas[deviceIndex];
                if (!deviceArea) return null;

                const deviceX = (deviceArea.x * scale) + (screenWidth / 2) - (100 * scale);
                const deviceY = (deviceArea.y * scale) + 50;

                return (
                  <DeviceIcon
                    key={device.id}
                    device={device}
                    x={deviceX}
                    y={deviceY}
                    scale={scale}
                    radius={deviceArea.radius}
                    onPress={() => onDevicePress(device.id)}
                    theme={theme}
                  />
                );
              })}
            </G>
          );
        })}

        {/* Floor plan border */}
        <Rect
          x="10"
          y="10"
          width={screenWidth - 20}
          height={screenHeight - 20}
          fill="none"
          stroke={theme.colors.outline}
          strokeWidth="2"
          rx="8"
        />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});

export default IsometricFloorPlan;