# Automation Creation Tutorial

Master the art of home automation with RS Connect's powerful automation engine and RSA AI assistance.

## Table of Contents
- [Understanding Automations](#understanding-automations)
- [Basic Automations](#basic-automations)
- [Advanced Automations](#advanced-automations)
- [RSA AI-Powered Automations](#rsa-ai-powered-automations)
- [Triggers](#triggers)
- [Conditions](#conditions)
- [Actions](#actions)
- [Scenes](#scenes)
- [Variables and Logic](#variables-and-logic)
- [Examples and Templates](#examples-and-templates)
- [Best Practices](#best-practices)

## Understanding Automations

### What Are Automations?

Automations are rules that make your smart home respond automatically to various triggers:
- **Trigger**: What starts the automation (motion, time, voice)
- **Condition**: Optional requirements (only if dark, only when home)
- **Action**: What happens (turn on lights, adjust temperature)

### Automation Types

1. **Simple**: Single trigger → Single action
2. **Complex**: Multiple triggers/conditions → Multiple actions
3. **Scene**: Preset configuration of multiple devices
4. **Routine**: Time-based sequence of actions
5. **AI-Suggested**: RSA AI learns and suggests automations

## Basic Automations

### Your First Automation

Let's create a simple motion-activated light:

1. **Open Automations Tab**
   ```
   RS Connect → Automations → + New
   ```

2. **Name Your Automation**
   ```
   Name: "Hallway Motion Light"
   Description: Turn on light when motion detected
   ```

3. **Select Trigger**
   ```
   Type: Device
   Device: Hallway Motion Sensor
   Trigger: Motion Detected
   ```

4. **Add Action**
   ```
   Device: Hallway Light
   Action: Turn On
   Brightness: 60%
   ```

5. **Save and Enable**
   ```
   ✓ Enable automation
   Save
   ```

### Time-Based Automation

**Morning Wake-Up Routine:**

1. **Create New Automation**
   ```
   Name: "Weekday Morning"
   ```

2. **Time Trigger**
   ```
   Type: Time
   Time: 6:30 AM
   Repeat: Mon-Fri
   ```

3. **Multiple Actions**
   ```
   1. Bedroom lights → 30% warm
   2. Thermostat → 72°F
   3. Coffee maker → Start
   4. Bathroom heater → On
   5. Radio → NPR Morning Edition
   ```

4. **Gradual Wake**
   ```
   ✓ Fade in over 10 minutes
   ```

### Location-Based Automation

**Coming Home:**

1. **Location Trigger**
   ```
   Type: Location
   Event: Arrive
   Location: Home
   Radius: 500 feet
   ```

2. **Conditions**
   ```
   Time: After sunset
   Day: Any
   ```

3. **Actions**
   ```
   1. Unlock front door
   2. Disarm security
   3. Turn on porch light
   4. Turn on entryway light
   5. Set thermostat to comfort
   ```

## Advanced Automations

### Multi-Trigger Automations

**Smart Bathroom Light:**

```yaml
Name: Intelligent Bathroom Light
Triggers: (ANY)
  - Motion detected
  - Door opened
  - Voice: "Bathroom"
  
Conditions: (ALL)
  - Time: Between sunset and sunrise
  - Light level: Below 50 lux
  
Actions:
  If Time between 10 PM - 6 AM:
    - Light: 20% red (night light)
  Else:
    - Light: 80% warm white
    
Auto-off:
  - After 10 minutes no motion
```

### Conditional Logic

**Weather-Responsive Blinds:**

```yaml
Name: Smart Blinds Control
Trigger: Every 30 minutes

Conditions & Actions:
  IF temperature > 78°F AND sunny:
    - Close south-facing blinds
    - Set AC to 72°F
    
  ELSE IF temperature < 68°F AND sunny:
    - Open all blinds
    - Turn off heating
    
  ELSE IF rain:
    - Close skylights
    - Notify if windows open
```

### Sequential Automations

**Movie Night Sequence:**

```yaml
Name: Movie Time
Trigger: Voice "Movie time" OR Scene button

Sequence:
  1. Immediately:
     - TV: Power on
     - Receiver: Power on, input HDMI 1
     
  2. After 2 seconds:
     - Living room lights: Dim to 20%
     - Accent lights: Blue at 30%
     
  3. After 5 seconds:
     - Blinds: Close
     - Other rooms: Lights off
     
  4. After 10 seconds:
     - Do not disturb: Enable
     - Door lock: Check status
```

## RSA AI-Powered Automations

### AI Learning Mode

Enable RSA AI to learn your patterns:

1. **Enable Learning**
   ```
   Settings → RSA AI → Pattern Learning → Enable
   ```

2. **What AI Learns**
   - Wake/sleep times
   - Arrival/departure patterns  
   - Temperature preferences
   - Lighting preferences
   - Entertainment habits

3. **AI Suggestions**
   After 1 week, RSA AI suggests automations:
   ```
   "I noticed you turn on the kitchen lights every 
   morning at 7:15. Would you like me to automate this?"
   
   [Create Automation] [Not Now] [Never]
   ```

### Natural Language Automation

Create complex automations by describing them:

**Example:**
```
You: "When I say goodnight, turn off all lights except 
     the hallway night light, lock all doors, arm the 
     security system in home mode, and set the 
     temperature to 68 degrees"

RSA: "I'll create that automation for you. Should this 
     also close the garage door if it's open?"

You: "Yes, good idea"

RSA: "Automation created and enabled!"
```

### Predictive Automations

RSA AI can predict needs:

```yaml
AI Prediction: Arriving Home
Based on: Location + Calendar + Time

Predicted Actions:
  - Unlock door (confidence: 95%)
  - Turn on lights (confidence: 88%)
  - Pre-heat oven (confidence: 72%)
    (Thursday = pizza night pattern)
  - Play music (confidence: 65%)
  
[Enable All] [Customize] [Disable]
```

## Triggers

### Time Triggers

**Types:**
- Specific time (7:00 AM)
- Sunrise/Sunset (± offset)
- Time range (between 10 PM - 6 AM)
- Intervals (every 30 minutes)
- Random (between 6-8 PM)

**Examples:**
```yaml
At sunrise:
  Open bedroom blinds
  
30 minutes before sunset:
  Turn on porch lights
  
Every hour between 9 AM - 5 PM:
  If no motion, turn off office lights
```

### Device Triggers

**Common Triggers:**
```yaml
Motion Sensors:
  - Motion detected
  - No motion for X minutes
  
Door/Window:
  - Opened
  - Closed
  - Left open for X minutes
  
Temperature:
  - Above/Below threshold
  - Changes by X degrees
  
Power:
  - Device turns on/off
  - Power consumption above X
```

### Environmental Triggers

**Weather-Based:**
```yaml
Weather Triggers:
  - Temperature outside
  - Rain starting/stopping
  - Wind speed
  - UV index
  - Air quality
  
Examples:
  If rain starting:
    - Close windows
    - Retract awning
    
  If UV index > 7:
    - Close south blinds
    - Send sunscreen reminder
```

### System Triggers

**RS Connect Events:**
```yaml
System Events:
  - Mode change (Home/Away/Night)
  - Alarm triggered
  - Device offline
  - Low battery
  - Guest arrives
  
Examples:
  Device offline > 5 minutes:
    - Send notification
    - Try restart
```

## Conditions

### Time Conditions

```yaml
Only If:
  - Specific time range
  - Day of week
  - Day of month
  - Holiday
  - Workday/Weekend
  
Example:
  Only on weekdays
  Only after 10 PM
  Not on holidays
```

### State Conditions

```yaml
Device States:
  - Light is on/off
  - Door is locked/unlocked
  - Temperature is X
  - Mode is Home/Away
  
Example:
  Only if door is locked
  Only if temperature below 70
  Only if TV is on
```

### Environmental Conditions

```yaml
Environmental:
  - Light level
  - Noise level
  - Temperature
  - Humidity
  - Weather
  
Example:
  Only if dark outside
  Only if quiet (< 40 dB)
  Only if not raining
```

### Presence Conditions

```yaml
Presence:
  - Someone home
  - Nobody home
  - Specific person home
  - Guests present
  
Example:
  Only if John is home
  Only if no guests
  Only if everyone asleep
```

## Actions

### Device Actions

**Common Actions:**
```yaml
Lights:
  - On/Off/Toggle
  - Brightness (0-100%)
  - Color (RGB/Temperature)
  - Flash/Pulse
  - Fade over time
  
Thermostat:
  - Set temperature
  - Set mode (Heat/Cool/Auto)
  - Set schedule
  - Eco mode
  
Locks:
  - Lock/Unlock
  - Set code
  - Enable auto-lock
  
Media:
  - Play/Pause/Stop
  - Volume control
  - Change input
  - Start playlist
```

### Notification Actions

```yaml
Notifications:
  - Push notification
  - Email
  - SMS
  - Voice announcement
  - Display on device
  
Examples:
  Push: "Garage left open"
  Email: Daily summary
  Voice: "Welcome home"
  Display: Weather on tablet
```

### Advanced Actions

```yaml
Variables:
  - Set variable
  - Increment/Decrement
  - Calculate
  
HTTP Requests:
  - Webhook
  - IFTTT
  - API call
  
Delays:
  - Wait X seconds
  - Random delay
  - Gradual change
```

## Scenes

### Creating Scenes

**Movie Night Scene:**
```yaml
Name: Movie Night
Devices:
  Living Room Light: 20% warm
  Accent Light: Blue 30%
  TV: On, Netflix
  Soundbar: On, Movie mode
  Blinds: Closed
  Temperature: 70°F
  
Activation:
  - Voice: "Movie time"
  - Button: Scene controller
  - Schedule: Friday 8 PM
  - App: One-tap
```

### Dynamic Scenes

**Adaptive Lighting Scene:**
```yaml
Name: Natural Light
Variables:
  - Time of day
  - Weather
  - Season
  
Morning (6-10 AM):
  Brightness: 80%
  Color: Cool white (5000K)
  
Midday (10 AM-4 PM):
  Brightness: 100%
  Color: Daylight (6500K)
  
Evening (4-8 PM):
  Brightness: 70%
  Color: Warm white (3000K)
  
Night (8 PM-6 AM):
  Brightness: 30%
  Color: Very warm (2200K)
```

### Scene Transitions

```yaml
Smooth Transitions:
  From: Current state
  To: Scene state
  Duration: 10 seconds
  
Example - Bedtime:
  0s: Current state
  3s: Dim lights 50%
  6s: Dim lights 20%
  9s: Lights off except nightlight
  10s: Complete
```

## Variables and Logic

### Using Variables

```yaml
Variables:
  $sunrise: System sunrise time
  $temperature: Current temperature
  $presence: People home count
  $lastMotion: Time since motion
  
Example Usage:
  IF $presence > 0:
    Set temperature to 72
  ELSE:
    Set temperature to 65
```

### Mathematical Operations

```yaml
Calculations:
  Brightness = $ambient_light * 0.5
  Temperature = $outside_temp + 5
  Delay = $distance / 30 (seconds)
  
Example:
  Living room brightness = 
    100 - $outside_brightness
```

### Loops and Repeats

```yaml
Repeat Actions:
  Flash light 3 times:
    REPEAT 3:
      Light ON
      Wait 1 second
      Light OFF
      Wait 1 second
      
  Gradual dim:
    FOR brightness FROM 100 TO 0 STEP -10:
      Set brightness to $brightness
      Wait 2 seconds
```

## Examples and Templates

### Popular Templates

**1. Good Morning Routine**
```yaml
Trigger: 7 AM weekdays OR "Good morning"
Actions:
  - Fade in bedroom lights (10 min)
  - Start coffee
  - Set thermostat to day temp
  - Open blinds
  - Play news podcast
  - Display weather on tablet
```

**2. Away Security**
```yaml
Trigger: Everyone leaves
Actions:
  - Lock all doors
  - Arm security
  - Turn off lights (except security)
  - Set thermostat to away
  - Enable cameras
  - Random lights (vacation mode)
```

**3. Bedtime for Kids**
```yaml
Trigger: 8 PM OR "Kids bedtime"
Conditions: Kids home
Actions:
  - Dim kids room lights (15 min)
  - Play lullaby playlist
  - Set nightlight
  - Enable baby monitor
  - Send bedtime reminder
```

**4. Pet Care**
```yaml
Trigger: 6 AM & 6 PM
Actions:
  - Dispense pet food
  - Send feeding notification
  - Turn on pet camera
  - If water low: Alert
  - Log feeding time
```

**5. Energy Saver**
```yaml
Trigger: Peak rate hours (3-7 PM)
Actions:
  - Increase AC by 2 degrees
  - Dim unnecessary lights
  - Delay pool pump
  - Pause EV charging
  - Use battery backup
```

### Seasonal Automations

**Summer:**
```yaml
Morning:
  - Open windows if cool outside
  - Close south blinds by 10 AM
  - Pre-cool before peak hours
  
Evening:
  - Open windows when cooler outside
  - Turn on fans
  - Outdoor lighting for BBQ
```

**Winter:**
```yaml
Morning:
  - Pre-heat bathroom
  - Warm up car (if connected)
  - Check for frozen pipes
  
Evening:
  - Close blinds at sunset (insulation)
  - Fireplace on (if smart)
  - Heated blanket on 30 min before bed
```

### Emergency Automations

**Fire/Smoke:**
```yaml
Trigger: Smoke detected
Actions:
  - All lights to 100% red
  - Unlock all doors
  - Turn off HVAC
  - Alert all phones
  - Call emergency contacts
  - Voice: "Fire detected, evacuate"
```

**Intrusion:**
```yaml
Trigger: Alarm triggered
Actions:
  - All lights flash
  - Siren on
  - Record all cameras
  - Lock interior doors
  - Alert police (if verified)
  - Stream cameras to phone
```

## Best Practices

### Naming Conventions

**Good Names:**
- "Morning - Bedroom Lights"
- "Security - Night Mode"
- "Energy - Peak Hours"
- "Comfort - Home Arrival"

**Organization:**
- Use prefixes for categories
- Include room names
- Be descriptive but concise

### Testing Automations

1. **Test Mode**
   ```
   Enable test mode (notifications only)
   Trigger automation
   Verify logic
   Check timing
   ```

2. **Gradual Rollout**
   ```
   Start simple
   Add conditions gradually
   Test edge cases
   Monitor for conflicts
   ```

### Performance Tips

**Efficiency:**
- Combine similar triggers
- Use scenes for multiple devices
- Avoid overlapping automations
- Minimize polling triggers

**Reliability:**
- Always include fallbacks
- Set reasonable timeouts
- Check device status first
- Log automation runs

### Troubleshooting

**Common Issues:**

1. **Not Triggering**
   - Check conditions
   - Verify device online
   - Review time zones
   - Check automation enabled

2. **Partial Execution**
   - Device offline
   - Conflicting automation
   - Rate limiting
   - Permission issues

3. **Unexpected Behavior**
   - Multiple triggers
   - Missing conditions
   - Variable conflicts
   - Time zone issues

### Security Considerations

**Safe Automations:**
- Never auto-unlock without conditions
- Require presence for security changes
- Use notifications for critical actions
- Implement delays for reversible actions
- Keep security automations private

### Family Considerations

**Multi-User Homes:**
- Consider all occupants
- Use presence detection
- Allow manual overrides
- Respect privacy
- Create user-specific automations

## Advanced Tips

### Automation Chains

Link automations together:
```yaml
Automation 1: Arrive home
  → Triggers Automation 2: Welcome sequence
    → Triggers Automation 3: Comfort settings
```

### State Machines

Track complex states:
```yaml
States: [Away, Arriving, Home, Leaving]
Transitions based on:
  - Location
  - Door sensors  
  - Motion patterns
  - Time of day
```

### Machine Learning

Let RSA AI optimize:
```yaml
AI Learning: Temperature preferences
Factors:
  - Time of day
  - Outside temperature
  - Occupancy
  - Activity level
  - Historical preferences
  
Result: Perfect temperature without manual adjustment
```

## Getting Help

### Resources

**Built-in Help:**
- Tap ? on any automation screen
- Voice: "Help with automations"
- Automation wizard for guidance

**Community:**
- Share automations
- Browse templates
- Get inspiration
- Troubleshoot issues

**Support:**
- support@rsconnect.com
- Live chat in app
- Video tutorials
- Automation library

---

Remember: Start simple, test thoroughly, and gradually build complexity. The best automation is one that works reliably and makes your life easier!