# RS Connect API Documentation

Complete API reference for integrating with RS Connect's backend services and developing custom solutions.

## Table of Contents
- [Getting Started](#getting-started)
- [Authentication](#authentication)
- [REST API](#rest-api)
- [WebSocket API](#websocket-api)
- [Device Control API](#device-control-api)
- [Automation API](#automation-api)
- [RSA AI API](#rsa-ai-api)
- [Events and Webhooks](#events-and-webhooks)
- [SDKs and Libraries](#sdks-and-libraries)
- [Rate Limiting](#rate-limiting)
- [Error Handling](#error-handling)

## Getting Started

### Base URLs

```
Production: https://api.rsconnect.com/v1
WebSocket: wss://ws.rsconnect.com/v1
RSA AI: https://ai.rsconnect.com/v1

Staging: https://api-staging.rsconnect.com/v1
Development: http://localhost:3000/v1
```

### Quick Start

```bash
# Get your API key from the dashboard
export API_KEY="your-api-key-here"

# Test connection
curl -H "Authorization: Bearer $API_KEY" \
  https://api.rsconnect.com/v1/status

# List devices
curl -H "Authorization: Bearer $API_KEY" \
  https://api.rsconnect.com/v1/devices
```

### API Client Libraries

```javascript
// JavaScript/TypeScript
npm install @rsconnect/api-client

import { RSConnectClient } from '@rsconnect/api-client';

const client = new RSConnectClient({
  apiKey: 'your-api-key',
  environment: 'production'
});

const devices = await client.devices.list();
```

```python
# Python
pip install rsconnect-api

from rsconnect import Client

client = Client(api_key='your-api-key')
devices = client.devices.list()
```

## Authentication

### API Key Authentication

**Getting API Keys:**

```http
POST /auth/api-keys
Authorization: Bearer {user-token}
Content-Type: application/json

{
  "name": "My Integration",
  "scopes": ["devices:read", "devices:write"],
  "expiresIn": "90d"
}

Response:
{
  "apiKey": "rsc_live_abc123...",
  "name": "My Integration",
  "scopes": ["devices:read", "devices:write"],
  "expiresAt": "2024-04-15T00:00:00Z"
}
```

### OAuth 2.0

**Authorization Flow:**

```http
1. Redirect user to:
https://auth.rsconnect.com/oauth/authorize?
  client_id=YOUR_CLIENT_ID&
  redirect_uri=YOUR_REDIRECT_URI&
  response_type=code&
  scope=devices:read+automations:write&
  state=RANDOM_STATE

2. User authorizes, redirected to:
YOUR_REDIRECT_URI?code=AUTH_CODE&state=RANDOM_STATE

3. Exchange code for token:
POST /oauth/token
Content-Type: application/json

{
  "grant_type": "authorization_code",
  "code": "AUTH_CODE",
  "client_id": "YOUR_CLIENT_ID",
  "client_secret": "YOUR_CLIENT_SECRET",
  "redirect_uri": "YOUR_REDIRECT_URI"
}

Response:
{
  "access_token": "ACCESS_TOKEN",
  "token_type": "Bearer",
  "expires_in": 3600,
  "refresh_token": "REFRESH_TOKEN",
  "scope": "devices:read automations:write"
}
```

### Scopes

```yaml
Available Scopes:
  devices:read      - Read device information
  devices:write     - Control devices
  automations:read  - View automations
  automations:write - Create/modify automations
  users:read        - Read user profile
  users:write       - Modify user settings
  analytics:read    - Access analytics data
  ai:execute        - Execute AI commands
  admin:all         - Full administrative access
```

## REST API

### Devices

**List All Devices**

```http
GET /devices
Authorization: Bearer {token}

Query Parameters:
  room_id     - Filter by room
  type        - Filter by device type
  status      - Filter by status (online/offline)
  page        - Page number (default: 1)
  limit       - Items per page (default: 50)

Response:
{
  "devices": [
    {
      "id": "dev_abc123",
      "name": "Living Room Light",
      "type": "light",
      "manufacturer": "Philips",
      "model": "Hue White",
      "room_id": "room_xyz789",
      "status": "online",
      "state": {
        "power": true,
        "brightness": 80,
        "color_temperature": 2700
      },
      "capabilities": ["on_off", "dimming", "color_temperature"],
      "last_seen": "2024-01-15T10:30:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 23,
    "pages": 1
  }
}
```

**Get Device Details**

```http
GET /devices/{device_id}
Authorization: Bearer {token}

Response:
{
  "id": "dev_abc123",
  "name": "Living Room Light",
  "type": "light",
  "state": {...},
  "metadata": {
    "firmware_version": "1.50.2",
    "ip_address": "192.168.1.100",
    "mac_address": "AA:BB:CC:DD:EE:FF",
    "signal_strength": -45
  },
  "history": [
    {
      "timestamp": "2024-01-15T10:00:00Z",
      "event": "state_change",
      "data": {"power": true}
    }
  ]
}
```

**Control Device**

```http
POST /devices/{device_id}/control
Authorization: Bearer {token}
Content-Type: application/json

{
  "command": "set_state",
  "parameters": {
    "power": true,
    "brightness": 50,
    "color": {"hue": 200, "saturation": 100}
  }
}

Response:
{
  "success": true,
  "device_id": "dev_abc123",
  "command": "set_state",
  "new_state": {
    "power": true,
    "brightness": 50,
    "color": {"hue": 200, "saturation": 100}
  },
  "execution_time": 145
}
```

**Batch Control**

```http
POST /devices/batch
Authorization: Bearer {token}
Content-Type: application/json

{
  "commands": [
    {
      "device_id": "dev_abc123",
      "command": "turn_on",
      "parameters": {}
    },
    {
      "device_id": "dev_xyz789",
      "command": "set_temperature",
      "parameters": {"temperature": 72}
    }
  ]
}

Response:
{
  "results": [
    {"device_id": "dev_abc123", "success": true},
    {"device_id": "dev_xyz789", "success": true}
  ],
  "execution_time": 523
}
```

### Rooms

**List Rooms**

```http
GET /rooms
Authorization: Bearer {token}

Response:
{
  "rooms": [
    {
      "id": "room_living",
      "name": "Living Room",
      "floor": 1,
      "devices": ["dev_abc123", "dev_def456"],
      "temperature": 72,
      "humidity": 45,
      "occupancy": true
    }
  ]
}
```

**Room Control**

```http
POST /rooms/{room_id}/control
Authorization: Bearer {token}
Content-Type: application/json

{
  "command": "all_off",
  "exclude": ["dev_security_cam"]
}

Response:
{
  "success": true,
  "affected_devices": 5,
  "excluded_devices": 1
}
```

### Automations

**List Automations**

```http
GET /automations
Authorization: Bearer {token}

Response:
{
  "automations": [
    {
      "id": "auto_morning",
      "name": "Good Morning",
      "enabled": true,
      "trigger": {
        "type": "time",
        "value": "07:00",
        "days": ["mon", "tue", "wed", "thu", "fri"]
      },
      "conditions": [
        {
          "type": "presence",
          "value": "home"
        }
      ],
      "actions": [
        {
          "device_id": "dev_abc123",
          "command": "turn_on",
          "parameters": {"brightness": 80}
        }
      ],
      "last_triggered": "2024-01-15T07:00:00Z"
    }
  ]
}
```

**Create Automation**

```http
POST /automations
Authorization: Bearer {token}
Content-Type: application/json

{
  "name": "Motion Light",
  "trigger": {
    "type": "device_state",
    "device_id": "sensor_motion_01",
    "property": "motion",
    "value": true
  },
  "conditions": [
    {
      "type": "time_range",
      "start": "sunset",
      "end": "sunrise"
    }
  ],
  "actions": [
    {
      "device_id": "dev_abc123",
      "command": "turn_on",
      "delay": 0
    },
    {
      "device_id": "dev_abc123",
      "command": "turn_off",
      "delay": 300
    }
  ]
}

Response:
{
  "id": "auto_xyz789",
  "name": "Motion Light",
  "created_at": "2024-01-15T10:00:00Z",
  "enabled": true
}
```

**Execute Automation**

```http
POST /automations/{automation_id}/execute
Authorization: Bearer {token}

{
  "skip_conditions": false,
  "test_mode": false
}

Response:
{
  "success": true,
  "executed_actions": 3,
  "skipped_actions": 0,
  "execution_time": 234
}
```

### Scenes

**List Scenes**

```http
GET /scenes
Authorization: Bearer {token}

Response:
{
  "scenes": [
    {
      "id": "scene_movie",
      "name": "Movie Time",
      "devices": [
        {
          "device_id": "dev_abc123",
          "state": {
            "power": true,
            "brightness": 20,
            "color": {"hue": 250, "saturation": 50}
          }
        }
      ]
    }
  ]
}
```

**Activate Scene**

```http
POST /scenes/{scene_id}/activate
Authorization: Bearer {token}

{
  "transition_time": 5
}

Response:
{
  "success": true,
  "devices_updated": 4,
  "transition_time": 5
}
```

## WebSocket API

### Connection

```javascript
const ws = new WebSocket('wss://ws.rsconnect.com/v1');

ws.onopen = () => {
  // Authenticate
  ws.send(JSON.stringify({
    type: 'auth',
    token: 'your-api-token'
  }));
};

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log('Received:', data);
};
```

### Subscribe to Events

```javascript
// Subscribe to device events
ws.send(JSON.stringify({
  type: 'subscribe',
  topics: ['devices', 'automations', 'presence']
}));

// Subscribe to specific device
ws.send(JSON.stringify({
  type: 'subscribe',
  topics: [`device:${deviceId}`]
}));
```

### Real-time Control

```javascript
// Control device via WebSocket
ws.send(JSON.stringify({
  type: 'device_control',
  device_id: 'dev_abc123',
  command: 'turn_on',
  parameters: {}
}));
```

### Event Types

```javascript
// Device state change
{
  "type": "device_state",
  "device_id": "dev_abc123",
  "state": {
    "power": true,
    "brightness": 80
  },
  "timestamp": "2024-01-15T10:00:00Z"
}

// Automation triggered
{
  "type": "automation_triggered",
  "automation_id": "auto_morning",
  "trigger": "time",
  "timestamp": "2024-01-15T07:00:00Z"
}

// Presence change
{
  "type": "presence_change",
  "user_id": "user_123",
  "status": "away",
  "timestamp": "2024-01-15T09:00:00Z"
}
```

## Device Control API

### Light Control

```http
# Turn on/off
POST /devices/{device_id}/light/power
{"state": true}

# Set brightness
POST /devices/{device_id}/light/brightness
{"value": 75}

# Set color
POST /devices/{device_id}/light/color
{"hue": 200, "saturation": 100}

# Set color temperature
POST /devices/{device_id}/light/temperature
{"kelvin": 2700}

# Effects
POST /devices/{device_id}/light/effect
{"effect": "pulse", "duration": 5}
```

### Thermostat Control

```http
# Set temperature
POST /devices/{device_id}/thermostat/temperature
{"target": 72, "unit": "fahrenheit"}

# Set mode
POST /devices/{device_id}/thermostat/mode
{"mode": "auto"} // heat, cool, auto, off

# Set schedule
POST /devices/{device_id}/thermostat/schedule
{
  "schedule": [
    {"time": "06:00", "temp": 72},
    {"time": "09:00", "temp": 68},
    {"time": "17:00", "temp": 72},
    {"time": "22:00", "temp": 68}
  ]
}
```

### Lock Control

```http
# Lock/unlock
POST /devices/{device_id}/lock/state
{"locked": true, "code": "1234"}

# Set auto-lock
POST /devices/{device_id}/lock/auto
{"enabled": true, "delay": 30}

# Grant access
POST /devices/{device_id}/lock/access
{
  "user": "guest@email.com",
  "code": "9876",
  "expires": "2024-01-20T00:00:00Z"
}
```

## RSA AI API

### Natural Language Processing

```http
POST /ai/process
Authorization: Bearer {token}
Content-Type: application/json

{
  "text": "Turn on the living room lights and set them to blue",
  "context": {
    "room": "living_room",
    "user_id": "user_123"
  }
}

Response:
{
  "intent": "device_control",
  "confidence": 0.95,
  "entities": [
    {
      "type": "device",
      "value": "living room lights",
      "device_ids": ["dev_abc123", "dev_def456"]
    },
    {
      "type": "action",
      "value": "turn_on"
    },
    {
      "type": "color",
      "value": "blue",
      "hue": 240
    }
  ],
  "actions": [
    {
      "device_id": "dev_abc123",
      "command": "set_state",
      "parameters": {
        "power": true,
        "color": {"hue": 240, "saturation": 100}
      }
    }
  ]
}
```

### Voice Command Processing

```http
POST /ai/voice
Authorization: Bearer {token}
Content-Type: multipart/form-data

audio: [audio file]
format: "wav"
sample_rate: 16000

Response:
{
  "transcript": "Turn off all the lights",
  "intent": "all_off",
  "confidence": 0.92,
  "executed": true,
  "devices_affected": 5
}
```

### AI Learning

```http
POST /ai/learn
Authorization: Bearer {token}
Content-Type: application/json

{
  "pattern": "user_routine",
  "data": {
    "time": "07:00",
    "actions": [
      {"device": "bedroom_light", "state": "on"},
      {"device": "coffee_maker", "state": "on"}
    ],
    "frequency": "daily"
  }
}

Response:
{
  "pattern_id": "pat_123",
  "confidence": 0.85,
  "suggestion": {
    "type": "automation",
    "name": "Morning Routine",
    "trigger": {"type": "time", "value": "07:00"}
  }
}
```

### Predictive Control

```http
GET /ai/predict
Authorization: Bearer {token}

Query Parameters:
  context=arriving_home
  time=18:30
  user_id=user_123

Response:
{
  "predictions": [
    {
      "action": "unlock_door",
      "confidence": 0.95,
      "reason": "arrival_pattern"
    },
    {
      "action": "turn_on_lights",
      "confidence": 0.88,
      "reason": "time_of_day"
    },
    {
      "action": "set_temperature_72",
      "confidence": 0.76,
      "reason": "comfort_preference"
    }
  ]
}
```

## Events and Webhooks

### Webhook Configuration

```http
POST /webhooks
Authorization: Bearer {token}
Content-Type: application/json

{
  "url": "https://your-server.com/webhook",
  "events": ["device.state_change", "automation.triggered"],
  "secret": "your-webhook-secret"
}

Response:
{
  "id": "webhook_123",
  "url": "https://your-server.com/webhook",
  "events": ["device.state_change", "automation.triggered"],
  "created_at": "2024-01-15T10:00:00Z"
}
```

### Webhook Payload

```http
POST https://your-server.com/webhook
X-RS-Connect-Signature: sha256=abc123...
Content-Type: application/json

{
  "event": "device.state_change",
  "timestamp": "2024-01-15T10:00:00Z",
  "data": {
    "device_id": "dev_abc123",
    "previous_state": {"power": false},
    "new_state": {"power": true},
    "triggered_by": "automation"
  }
}
```

### Event Types

```yaml
Device Events:
  device.added
  device.removed
  device.state_change
  device.offline
  device.online

Automation Events:
  automation.created
  automation.updated
  automation.deleted
  automation.triggered
  automation.failed

System Events:
  system.update
  system.maintenance
  system.alert

User Events:
  user.login
  user.logout
  user.presence_change
```

## SDKs and Libraries

### Official SDKs

```bash
# JavaScript/TypeScript
npm install @rsconnect/sdk

# Python
pip install rsconnect-sdk

# Go
go get github.com/rsconnect/go-sdk

# Ruby
gem install rsconnect

# PHP
composer require rsconnect/sdk

# Java
implementation 'com.rsconnect:sdk:1.0.0'

# Swift
pod 'RSConnectSDK'

# Dart/Flutter
flutter pub add rsconnect_sdk
```

### SDK Usage Examples

**JavaScript/TypeScript:**

```typescript
import { RSConnect } from '@rsconnect/sdk';

const rs = new RSConnect({
  apiKey: process.env.RS_API_KEY
});

// List devices
const devices = await rs.devices.list();

// Control device
await rs.devices.control('dev_abc123', {
  command: 'turn_on',
  parameters: { brightness: 80 }
});

// Create automation
const automation = await rs.automations.create({
  name: 'Sunset Lights',
  trigger: { type: 'sunset' },
  actions: [
    { device: 'porch_light', command: 'turn_on' }
  ]
});

// Subscribe to events
rs.events.on('device.state_change', (event) => {
  console.log('Device changed:', event);
});
```

**Python:**

```python
from rsconnect import Client

client = Client(api_key='your-api-key')

# List devices
devices = client.devices.list()

# Control device
client.devices.control(
    device_id='dev_abc123',
    command='turn_on',
    parameters={'brightness': 80}
)

# Create automation
automation = client.automations.create(
    name='Sunset Lights',
    trigger={'type': 'sunset'},
    actions=[
        {'device': 'porch_light', 'command': 'turn_on'}
    ]
)

# Subscribe to events
@client.events.on('device.state_change')
def handle_state_change(event):
    print(f"Device changed: {event}")
```

## Rate Limiting

### Limits

```yaml
Default Limits:
  API Calls: 1000/hour
  WebSocket Messages: 100/minute
  AI Requests: 100/hour
  Webhook Events: 10000/hour

Pro Plan:
  API Calls: 10000/hour
  WebSocket Messages: 1000/minute
  AI Requests: 1000/hour
  Webhook Events: 100000/hour
```

### Headers

```http
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 950
X-RateLimit-Reset: 1642291200
```

### Handling Rate Limits

```javascript
async function apiCall(endpoint) {
  const response = await fetch(endpoint);
  
  if (response.status === 429) {
    const retryAfter = response.headers.get('Retry-After');
    await sleep(retryAfter * 1000);
    return apiCall(endpoint); // Retry
  }
  
  return response.json();
}
```

## Error Handling

### Error Response Format

```json
{
  "error": {
    "code": "DEVICE_OFFLINE",
    "message": "Device dev_abc123 is offline",
    "details": {
      "device_id": "dev_abc123",
      "last_seen": "2024-01-15T09:00:00Z"
    },
    "request_id": "req_xyz789"
  }
}
```

### Error Codes

```yaml
Authentication:
  AUTH_INVALID_TOKEN - Invalid or expired token
  AUTH_INSUFFICIENT_SCOPE - Missing required scope
  AUTH_RATE_LIMITED - Too many auth attempts

Devices:
  DEVICE_NOT_FOUND - Device doesn't exist
  DEVICE_OFFLINE - Device is offline
  DEVICE_BUSY - Device is processing another command
  DEVICE_UNSUPPORTED - Command not supported

Validation:
  VALIDATION_ERROR - Invalid request parameters
  MISSING_PARAMETER - Required parameter missing
  INVALID_FORMAT - Invalid data format

System:
  INTERNAL_ERROR - Server error
  SERVICE_UNAVAILABLE - Service temporarily down
  MAINTENANCE_MODE - System under maintenance
```

### Error Handling Best Practices

```javascript
try {
  const result = await rs.devices.control(deviceId, command);
} catch (error) {
  switch(error.code) {
    case 'DEVICE_OFFLINE':
      // Queue command for when device comes online
      await queueCommand(deviceId, command);
      break;
      
    case 'AUTH_INVALID_TOKEN':
      // Refresh token
      await refreshAuth();
      // Retry
      break;
      
    case 'RATE_LIMITED':
      // Wait and retry
      await sleep(error.retryAfter);
      // Retry with exponential backoff
      break;
      
    default:
      // Log and alert
      console.error('Unexpected error:', error);
  }
}
```

## Testing

### Sandbox Environment

```
Base URL: https://sandbox.rsconnect.com/v1
Test API Key: rsc_test_...

Features:
- Full API functionality
- Simulated devices
- No real device control
- Reset daily
```

### Mock Devices

```http
POST /sandbox/devices/create
{
  "type": "light",
  "name": "Test Light",
  "capabilities": ["on_off", "dimming", "color"]
}

Response:
{
  "device_id": "test_dev_123",
  "name": "Test Light",
  "mock": true
}
```

### Testing Webhooks

```http
POST /sandbox/webhooks/test
{
  "webhook_id": "webhook_123",
  "event": "device.state_change",
  "data": {
    "device_id": "test_dev_123",
    "state": {"power": true}
  }
}
```

## Migration Guide

### v1 to v2 Migration

```javascript
// v1 (deprecated)
rs.controlDevice(deviceId, 'turn_on');

// v2 (current)
rs.devices.control(deviceId, {
  command: 'turn_on',
  parameters: {}
});
```

### Breaking Changes

```yaml
v2.0.0:
  - Device control API restructured
  - Authentication moved to Bearer tokens
  - WebSocket protocol updated
  - Rate limits changed
```

---

For additional support:
- API Status: [status.rsconnect.com](https://status.rsconnect.com)
- Developer Forum: [developers.rsconnect.com](https://developers.rsconnect.com)
- Support: api-support@rsconnect.com
- Discord: [discord.gg/rsconnect-dev](https://discord.gg/rsconnect-dev)