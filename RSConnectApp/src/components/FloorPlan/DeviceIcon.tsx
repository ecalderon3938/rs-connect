import React from 'react';
import { G, Circle, Path, Text as SvgText } from 'react-native-svg';
import { Device } from '../../types';

interface DeviceIconProps {
  device: Device;
  x: number;
  y: number;
  scale: number;
  radius: number;
  onPress: () => void;
  theme: any;
}

const DeviceIcon: React.FC<DeviceIconProps> = ({
  device,
  x,
  y,
  scale,
  radius,
  onPress,
  theme,
}) => {
  const getDeviceColor = (device: Device): string => {
    if (!device.isOnline) return '#9E9E9E';
    
    switch (device.type) {
      case 'light':
        return device.properties.isOn ? '#FFD700' : '#FFF3E0';
      case 'thermostat':
        return '#FF6B6B';
      case 'sensor':
        return '#4ECDC4';
      case 'switch':
        return device.properties.isOn ? '#66BB6A' : '#C8E6C9';
      default:
        return theme.colors.primary;
    }
  };

  const getDevicePath = (device: Device): string => {
    const centerX = 0;
    const centerY = 0;
    const size = radius - 3;

    switch (device.type) {
      case 'light':
        // Lightbulb shape
        return `M${centerX-size/2},${centerY-size/4} 
                Q${centerX-size/2},${centerY-size} ${centerX},${centerY-size} 
                Q${centerX+size/2},${centerY-size} ${centerX+size/2},${centerY-size/4}
                L${centerX+size/3},${centerY+size/2}
                L${centerX-size/3},${centerY+size/2} Z`;

      case 'thermostat':
        // Circular thermostat with temperature indicator
        return `M${centerX-size/2},${centerY} 
                A${size/2},${size/2} 0 1,1 ${centerX+size/2},${centerY}
                A${size/2},${size/2} 0 1,1 ${centerX-size/2},${centerY}
                M${centerX},${centerY-size/3} L${centerX},${centerY+size/3}
                M${centerX-size/3},${centerY} L${centerX+size/3},${centerY}`;

      case 'sensor':
        // Sensor with signal waves
        return `M${centerX-size/2},${centerY-size/2} 
                L${centerX+size/2},${centerY-size/2} 
                L${centerX+size/2},${centerY+size/2} 
                L${centerX-size/2},${centerY+size/2} Z
                M${centerX-size/4},${centerY-size/6} 
                Q${centerX},${centerY-size/3} ${centerX+size/4},${centerY-size/6}
                M${centerX-size/4},${centerY+size/6} 
                Q${centerX},${centerY+size/3} ${centerX+size/4},${centerY+size/6}`;

      case 'switch':
        // Toggle switch
        const switchX = device.properties.isOn ? centerX + size/4 : centerX - size/4;
        return `M${centerX-size/2},${centerY-size/4} 
                L${centerX+size/2},${centerY-size/4} 
                L${centerX+size/2},${centerY+size/4} 
                L${centerX-size/2},${centerY+size/4} Z
                M${switchX-size/6},${centerY-size/3} 
                L${switchX+size/6},${centerY-size/3} 
                L${switchX+size/6},${centerY+size/3} 
                L${switchX-size/6},${centerY+size/3} Z`;

      default:
        // Generic device icon
        return `M${centerX-size/2},${centerY-size/2} 
                L${centerX+size/2},${centerY-size/2} 
                L${centerX+size/2},${centerY+size/2} 
                L${centerX-size/2},${centerY+size/2} Z`;
    }
  };

  const getStatusIndicator = (device: Device): string => {
    if (device.type === 'light' && device.properties.isOn) {
      return '●'; // Bright indicator for lights that are on
    }
    if (device.type === 'thermostat') {
      return `${device.properties.targetTemperature || 20}°`;
    }
    return '';
  };

  return (
    <G>
      {/* Device background circle */}
      <Circle
        cx={x}
        cy={y}
        r={radius * scale}
        fill={device.isOnline ? theme.colors.surface : theme.colors.errorContainer}
        stroke={device.isOnline ? theme.colors.outline : theme.colors.error}
        strokeWidth="2"
        opacity={device.isOnline ? 1 : 0.6}
        onPress={onPress}
      />

      {/* Device icon */}
      <G transform={`translate(${x}, ${y})`}>
        <Path
          d={getDevicePath(device)}
          fill={getDeviceColor(device)}
          stroke={device.isOnline ? theme.colors.onSurface : theme.colors.error}
          strokeWidth="1"
          onPress={onPress}
        />
      </G>

      {/* Status indicator for specific devices */}
      {getStatusIndicator(device) && (
        <SvgText
          x={x + (radius * scale) - 8}
          y={y - (radius * scale) + 4}
          fill={device.type === 'light' && device.properties.isOn ? '#FFD700' : theme.colors.onSurface}
          fontSize="8"
          fontWeight="bold"
          textAnchor="middle"
        >
          {getStatusIndicator(device)}
        </SvgText>
      )}

      {/* Device name label */}
      <SvgText
        x={x}
        y={y + (radius * scale) + 15}
        fill={theme.colors.onSurface}
        fontSize="9"
        textAnchor="middle"
        opacity={0.8}
      >
        {device.name.length > 8 ? device.name.substring(0, 8) + '...' : device.name}
      </SvgText>

      {/* Online/offline indicator */}
      <Circle
        cx={x + (radius * scale) - 4}
        cy={y - (radius * scale) + 4}
        r="3"
        fill={device.isOnline ? '#4CAF50' : '#F44336'}
        onPress={onPress}
      />
    </G>
  );
};

export default DeviceIcon;