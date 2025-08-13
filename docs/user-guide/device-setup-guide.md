# Device Setup and Configuration Guide

Comprehensive guide for setting up and configuring all supported smart home devices with RS Connect.

## Table of Contents
- [Supported Devices](#supported-devices)
- [Network Requirements](#network-requirements)
- [Lighting](#lighting)
- [Climate Control](#climate-control)
- [Security & Locks](#security--locks)
- [Cameras & Doorbells](#cameras--doorbells)
- [Entertainment](#entertainment)
- [Sensors](#sensors)
- [Appliances](#appliances)
- [Advanced Configuration](#advanced-configuration)
- [Troubleshooting](#troubleshooting)

## Supported Devices

### Compatibility List

RS Connect supports 500+ device models from major brands:

**Lighting:**
- Philips Hue (All models)
- LIFX (Wi-Fi bulbs)
- TP-Link Kasa
- Sengled
- IKEA TRÅDFRI
- Nanoleaf
- WiZ
- GE C-Life

**Climate:**
- Nest Thermostat
- Ecobee
- Honeywell T9/T10
- Sensi
- Emerson Sensi

**Security:**
- August Locks
- Yale Smart Locks
- Schlage Encode/Connect
- Kwikset Halo
- Level Lock

**Cameras:**
- Ring (All models)
- Nest Cam
- Arlo
- Wyze
- Eufy
- Blink

[View Complete List](https://rsconnect.com/supported-devices)

## Network Requirements

### Wi-Fi Setup

**Recommended Configuration:**
```
Network Type: Dual-band router
2.4GHz: For smart devices (better range)
5GHz: For phones/tablets (better speed)
Security: WPA2 or WPA3
DHCP: Enabled
UPnP: Enabled (optional, improves discovery)
```

**Network Isolation:**
Some routers isolate devices. Disable for smart home:
1. Access router settings (usually 192.168.1.1)
2. Find "AP Isolation" or "Client Isolation"
3. Disable this feature
4. Save and restart router

### IP Reservations

For critical devices, reserve IP addresses:
1. Router settings → DHCP
2. Find device MAC address
3. Assign static IP
4. Recommended for: Hubs, Cameras, Locks

## Lighting

### Philips Hue

**Requirements:**
- Hue Bridge (v2 or newer)
- Ethernet cable for bridge
- Hue app for initial setup

**Setup Process:**

1. **Connect Hue Bridge**
   ```
   1. Plug bridge into power
   2. Connect to router via ethernet
   3. Wait for 3 lights to turn on
   ```

2. **Add to RS Connect**
   ```
   1. Open RS Connect app
   2. Tap + → Lights → Philips Hue
   3. Press button on Hue Bridge
   4. Tap "Connect" within 30 seconds
   ```

3. **Import Lights**
   - Select which lights to import
   - RS Connect preserves room assignments
   - Existing scenes are imported

4. **Configuration Options**
   ```
   Power On Behavior: Last state / Default
   Default Brightness: 1-100%
   Default Color: Warm/Cool/Custom
   Transition Time: 0-10 seconds
   Update Frequency: 100-1000ms
   ```

### LIFX

**Setup Process:**

1. **Initial Setup**
   ```
   1. Install LIFX bulb
   2. Download LIFX app
   3. Create LIFX account
   4. Connect bulb to Wi-Fi
   ```

2. **Add to RS Connect**
   ```
   1. RS Connect → + → Lights → LIFX
   2. Login to LIFX account
   3. Authorize RS Connect
   4. Select bulbs to import
   ```

3. **Advanced Features**
   - Effects: Pulse, Breathe, Strobe
   - Themes: Create multi-bulb scenes
   - Schedule: Sunrise/sunset simulation
   - Infrared: Night vision support

### TP-Link Kasa

**Setup Process:**

1. **Kasa App Setup**
   ```
   1. Install Kasa smart bulb/switch
   2. Download Kasa app
   3. Create TP-Link account
   4. Add device in Kasa app
   ```

2. **RS Connect Integration**
   ```
   1. RS Connect → + → Lights → TP-Link
   2. Enter TP-Link credentials
   3. Select devices
   4. Configure options
   ```

3. **Device Settings**
   - Gentle On/Off: Gradual transitions
   - Away Mode: Random on/off
   - Timer: Auto-off after X minutes
   - Schedule: Time-based control

## Climate Control

### Nest Thermostat

**Requirements:**
- Compatible HVAC system
- C-wire (or Nest Power Connector)
- Wi-Fi network

**Installation:**

1. **Physical Installation**
   ```
   1. Turn off HVAC power
   2. Remove old thermostat
   3. Label and photograph wires
   4. Install Nest base
   5. Connect wires:
      - R/Rh: Power (Red)
      - W/W1: Heat (White)
      - Y/Y1: Cool (Yellow)
      - G: Fan (Green)
      - C: Common (Blue)
   6. Attach display
   ```

2. **Software Setup**
   ```
   1. Power on and select language
   2. Connect to Wi-Fi
   3. Enter location
   4. Configure equipment type
   5. Set schedule preferences
   ```

3. **RS Connect Integration**
   ```
   1. RS Connect → + → Climate → Nest
   2. Login with Google account
   3. Authorize access
   4. Configure preferences:
      - Eco temperatures
      - Home/Away assist
      - Schedule sync
      - Fan runtime
   ```

4. **Advanced Configuration**
   ```
   Temperature Range: Set min/max
   Humidity Control: If supported
   Filter Reminders: Monthly/Custom
   Maintenance Alerts: Enable
   Energy History: Track usage
   ```

### Ecobee

**Setup Process:**

1. **Installation**
   - Similar to Nest (see above)
   - Includes Power Extender Kit if no C-wire

2. **Configuration**
   ```
   1. Touch screen setup
   2. Wi-Fi connection
   3. Register at ecobee.com
   4. Configure comfort settings
   ```

3. **Smart Features**
   - Room sensors for balanced comfort
   - Smart Home/Away detection
   - Weather impact adjustments
   - Utility integration for savings

## Security & Locks

### August Smart Lock

**Requirements:**
- Existing deadbolt (check compatibility)
- Bluetooth for phone
- August Connect (for remote access)

**Installation:**

1. **Physical Setup**
   ```
   1. Remove interior deadbolt hardware
   2. Install August adapter
   3. Attach August lock
   4. Insert batteries
   5. Calibrate lock
   ```

2. **App Configuration**
   ```
   1. Download August app
   2. Create account
   3. Add lock via Bluetooth
   4. Calibrate open/closed positions
   5. Set up August Connect (Wi-Fi bridge)
   ```

3. **RS Connect Setup**
   ```
   1. RS Connect → + → Locks → August
   2. Login to August account
   3. Select locks
   4. Configure:
      - Auto-lock delay
      - DoorSense alerts
      - Guest access
      - Notifications
   ```

4. **Access Management**
   ```
   Owner: Full control
   Admin: Manage guests
   Regular: Lock/unlock only
   Temporary: Time-limited
   ```

### Ring Alarm

**System Components:**
- Base Station
- Keypad
- Contact sensors
- Motion detectors
- Range extenders

**Setup Process:**

1. **Base Station**
   ```
   1. Connect to router (ethernet)
   2. Power on
   3. Wait for setup mode (spinning light)
   ```

2. **Ring App Setup**
   ```
   1. Create/login Ring account
   2. Tap "Set up a device"
   3. Scan QR code on base
   4. Configure location
   5. Add sensors one by one
   ```

3. **Sensor Placement**
   ```
   Doors: Main frame, not moving part
   Windows: Similar to doors
   Motion: Corner, 7ft high, avoid heat sources
   Keypads: Near entrances
   ```

4. **RS Connect Integration**
   ```
   1. Add Ring system
   2. Configure modes:
      - Disarmed
      - Home (perimeter only)
      - Away (all sensors)
   3. Set delays and notifications
   ```

## Cameras & Doorbells

### Ring Doorbell

**Installation Options:**
- Battery powered (easiest)
- Hardwired (continuous power)

**Setup Process:**

1. **Physical Installation**
   ```
   Battery:
   1. Charge battery fully
   2. Mount bracket at 48" height
   3. Attach doorbell
   
   Wired:
   1. Turn off breaker
   2. Connect to existing doorbell wires
   3. Mount and power on
   ```

2. **Configuration**
   ```
   1. Ring app setup
   2. Connect to Wi-Fi
   3. Configure motion zones
   4. Set motion sensitivity
   5. Configure alerts
   ```

3. **RS Connect Features**
   ```
   - Live view
   - Two-way audio
   - Motion alerts
   - Package detection
   - Person detection
   - Integration with locks
   ```

### Nest Cam

**Indoor/Outdoor Setup:**

1. **Placement**
   ```
   Indoor:
   - Eye level for faces
   - Avoid backlight
   - Cover entry points
   
   Outdoor:
   - Under eaves (weather protection)
   - 9-10 feet high
   - Angle down slightly
   ```

2. **Power Options**
   - USB power adapter
   - Weatherproof cable
   - Solar panel (outdoor)
   - Battery (newer models)

3. **Smart Features**
   - Familiar face detection
   - Package/vehicle alerts
   - Activity zones
   - 24/7 recording (with subscription)

## Entertainment

### Sonos Speakers

**Setup Process:**

1. **Physical Setup**
   ```
   1. Place speaker
   2. Connect power
   3. Wait for light indication
   ```

2. **Sonos App**
   ```
   1. Download Sonos app
   2. Create account
   3. Add speaker
   4. Trueplay tuning (iOS)
   ```

3. **RS Connect Integration**
   ```
   1. Add Sonos system
   2. Import rooms/groups
   3. Configure:
      - Default volume
      - Grouping preferences
      - Night mode
      - Speech enhancement
   ```

4. **Multi-Room Setup**
   - Group speakers
   - Stereo pairs
   - Home theater (with Sonos TV)
   - Whole home audio

### Smart TVs

**Samsung/LG/Sony:**

1. **Network Connection**
   - Ethernet (preferred) or Wi-Fi
   - Same network as RS Connect

2. **Enable Control**
   ```
   Samsung: Settings → General → External Device Manager
   LG: Settings → Connection → Device Connector
   Sony: Settings → Network → Home Network
   ```

3. **RS Connect Setup**
   - Auto-discovery usually works
   - Manual: Enter TV IP address
   - Configure available commands

## Sensors

### Motion Sensors

**Placement Guidelines:**
```
Height: 6-8 feet
Angle: Slight downward tilt
Coverage: 90-180 degrees
Avoid: Heat sources, vents, windows
```

**Types and Features:**
- PIR: Heat-based detection
- Microwave: Motion through objects
- Dual-tech: Both for accuracy
- Pet immune: Ignores small animals

### Door/Window Sensors

**Installation:**
```
1. Clean surface
2. Main part on frame
3. Magnet on moving part
4. Gap: <1 inch when closed
5. Test open/close detection
```

**Configuration:**
- Delay before alert
- Chime options
- Integration with lights
- Security triggers

### Water Leak Sensors

**Placement:**
- Under sinks
- Near water heater
- Washing machine
- Bathrooms
- Basement

**Alerts:**
- Immediate notification
- Shut off water (if valve installed)
- Temperature monitoring
- Humidity tracking

## Appliances

### Smart Plugs

**Setup:**
```
1. Plug into outlet
2. Connect device to plug
3. Configure in app
4. Set schedules/timers
```

**Use Cases:**
- Lamps
- Fans
- Coffee makers
- Holiday lights
- Chargers

**Advanced Features:**
- Energy monitoring
- Away mode
- Sunrise/sunset schedules
- Voice control

### Robot Vacuums

**Initial Setup:**
```
1. Charge fully
2. Clear floor obstacles
3. Set up base station
4. Connect to app
5. Map your home
```

**RS Connect Features:**
- Start/stop/pause
- Room selection
- Schedule cleaning
- Maintenance reminders
- Integration with presence

## Advanced Configuration

### Zones and Groups

**Creating Zones:**
```
Example: "Upstairs"
- Master Bedroom
- Guest Bedroom  
- Hallway
- Bathroom
```

**Device Groups:**
```
Example: "All Lights"
- Living Room Lamp
- Kitchen Lights
- Bedroom Light
- Porch Light
```

### Automation Integration

**Trigger Examples:**
```
Motion Sensor → Lights
Door Sensor → Lock + Lights
Temperature → Thermostat
Leak Sensor → Water Valve
```

### Energy Management

**Power Monitoring:**
- Track individual devices
- Set consumption limits
- Schedule off-peak usage
- Generate reports

**Optimization:**
- Auto-off when away
- Eco modes
- Vampire power prevention
- Solar integration

## Troubleshooting

### Common Issues

**Device Not Found:**
1. Check same network
2. Disable VPN
3. Restart device
4. Factory reset if needed

**Connection Drops:**
1. Check Wi-Fi signal
2. Reserve IP address
3. Update firmware
4. Reduce interference

**Slow Response:**
1. Check internet speed
2. Reduce polling frequency
3. Optimize automations
4. Upgrade hub if needed

### Reset Procedures

**Factory Reset Methods:**

**Philips Hue Bulb:**
- Power cycle 5 times

**TP-Link Device:**
- Hold reset 10 seconds

**August Lock:**
- Remove battery, hold button, reinsert

**Ring Doorbell:**
- Hold setup button 20 seconds

### Network Optimization

**Best Practices:**
1. Separate IoT network
2. Quality router (Wi-Fi 6)
3. Mesh for large homes
4. Ethernet for hubs
5. Regular updates

**Bandwidth Management:**
- Limit camera quality if needed
- Schedule updates overnight
- Priority for critical devices
- Monitor usage

## Getting Help

### Resources

**Documentation:**
- In-app guides
- Video tutorials
- Community forum
- Knowledge base

**Support Channels:**
- In-app chat
- Email: support@rsconnect.com
- Phone: 1-800-RS-CONNECT
- Twitter: @rsconnect_help

**Device-Specific:**
- Manufacturer support
- Compatibility checker
- Firmware updates
- Warranty info

---

For device-specific questions, visit our [Device Support Center](https://help.rsconnect.com/devices) or contact our support team. We're here to help you build your perfect smart home!