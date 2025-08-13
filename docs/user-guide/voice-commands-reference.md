# RSA AI Voice Commands Reference

Complete guide to voice commands and natural language interactions with RS Connect's RSA AI system.

## Table of Contents
- [Getting Started with Voice](#getting-started-with-voice)
- [Basic Commands](#basic-commands)
- [Advanced Commands](#advanced-commands)
- [Natural Language Understanding](#natural-language-understanding)
- [Custom Commands](#custom-commands)
- [Contextual Awareness](#contextual-awareness)
- [Multi-Language Support](#multi-language-support)
- [Troubleshooting](#troubleshooting)

## Getting Started with Voice

### Activation Methods

**Wake Words:**
- "Hey RS"
- "OK RS"
- "RS Connect"

**Alternative Activation:**
- Tap the microphone icon in the app
- Use the dedicated RS Connect button (if available)
- Configure always-listening mode in settings

### Voice Setup

1. **Grant Permissions**
   - Microphone access required
   - Optional: Always-listening permission

2. **Voice Training** (Recommended)
   - Improves recognition accuracy
   - Adapts to your accent and speech patterns
   - Takes about 5 minutes

3. **Language Selection**
   - English (US, UK, AU, CA)
   - Spanish (ES, MX)
   - French (FR, CA)
   - German
   - Italian
   - [See full list](#multi-language-support)

## Basic Commands

### Lights

**Power Control:**
```
"Turn on the lights"
"Turn off the bedroom lights"
"Switch on the kitchen light"
"Lights off"
"All lights on"
```

**Brightness:**
```
"Dim the lights"
"Brighten the living room"
"Set bedroom lights to 50%"
"Dim lights to 20 percent"
"Maximum brightness"
"Minimum brightness"
```

**Color Control:**
```
"Make the lights blue"
"Change living room to red"
"Set lights to warm white"
"Cool white in the kitchen"
"Party colors"
"Romantic lighting"
```

**Specific Adjustments:**
```
"Make it brighter"
"A little dimmer"
"More blue"
"Warmer color"
"Cooler temperature"
```

### Climate Control

**Temperature:**
```
"Set temperature to 72"
"Make it warmer"
"Make it cooler"
"Increase temperature by 2 degrees"
"What's the current temperature?"
"Too hot"
"Too cold"
```

**HVAC Modes:**
```
"Turn on the heat"
"Switch to cooling"
"Auto mode"
"Fan only"
"Turn off the AC"
"Eco mode"
```

**Scheduling:**
```
"Set temperature to 68 at bedtime"
"Heat to 70 at 6 AM"
"Cool down before I get home"
```

### Locks & Security

**Lock Control:**
```
"Lock the front door"
"Unlock the back door"
"Lock all doors"
"Is the garage locked?"
"Check all locks"
```

**Security System:**
```
"Arm the security system"
"Disarm security"
"Set to away mode"
"Night mode"
"Check security status"
"Panic mode"
```

**Cameras:**
```
"Show front door camera"
"Check the backyard"
"Any motion detected?"
"Save the last 5 minutes"
"Enable motion alerts"
```

### Entertainment

**Media Control:**
```
"Play music"
"Pause"
"Next song"
"Volume up"
"Mute"
"Play jazz in the living room"
"Stop all music"
```

**TV Control:**
```
"Turn on the TV"
"Switch to Netflix"
"Channel 5"
"Volume 20"
"Movie mode"
```

### Appliances

**Kitchen:**
```
"Start the coffee maker"
"Preheat oven to 350"
"Is the dishwasher running?"
"Turn off the stove"
```

**Cleaning:**
```
"Start the vacuum"
"Clean the living room"
"Send vacuum home"
"Schedule cleaning for tomorrow"
```

**Other Appliances:**
```
"Start the washer"
"Turn on the fan"
"Close the garage door"
"Water the plants"
```

## Advanced Commands

### Multi-Device Commands

**Simultaneous Control:**
```
"Turn on the lights and set temperature to 72"
"Lock all doors and turn off all lights"
"Dim the lights and play relaxing music"
"Close all blinds and turn on the TV"
```

**Room-Based:**
```
"Turn everything off in the bedroom"
"Set living room to movie mode"
"Prepare the kitchen for cooking"
"Everything off except security"
```

### Conditional Commands

**Time-Based:**
```
"Turn on porch light at sunset"
"Wake me up at 7 with lights and music"
"Turn off everything at midnight"
"Dim lights after 10 PM"
```

**Trigger-Based:**
```
"If motion detected, turn on lights"
"When I leave, lock all doors"
"If temperature drops below 60, turn on heat"
"Alert me if door opens after 11 PM"
```

**Presence-Based:**
```
"When I arrive home, unlock door and turn on lights"
"If nobody's home, turn everything off"
"When last person leaves, arm security"
```

### Scenes & Routines

**Activation:**
```
"Good morning"
"Good night"
"I'm home"
"I'm leaving"
"Movie time"
"Dinner time"
"Party mode"
"Romantic evening"
"Wake up the house"
"Bedtime"
```

**Custom Scenes:**
```
"Activate my workout scene"
"Reading mode"
"Cooking setup"
"Game time"
"Study mode"
```

### Queries & Information

**Status Checks:**
```
"What's the temperature?"
"Are any lights on?"
"Is the door locked?"
"Check all sensors"
"What's my energy usage?"
"Any alerts?"
```

**Device Information:**
```
"Which lights are on?"
"What's the thermostat set to?"
"Battery level of sensors"
"Which devices are offline?"
```

**Historical Data:**
```
"What was the temperature yesterday?"
"When did I last lock the door?"
"Energy usage this month"
"How long were lights on today?"
```

## Natural Language Understanding

RSA AI understands context and variations:

### Synonyms & Variations

The AI understands multiple ways to say the same thing:

**"Turn on the lights"** also works as:
- "Lights on"
- "Switch on the lights"
- "Illuminate the room"
- "I need light"
- "It's dark"
- "Can't see"

**"Set temperature to 72"** also works as:
- "Make it 72 degrees"
- "72 degrees please"
- "Change temperature to 72"
- "I want 72 degrees"
- "Heat to 72"
- "Cool to 72"

### Contextual Understanding

**Relative Commands:**
```
"Make it brighter" (increases current brightness)
"A bit warmer" (increases temperature slightly)
"Too loud" (decreases volume)
"Perfect" (saves current settings)
```

**Follow-up Commands:**
```
You: "Turn on the living room lights"
RS: "Living room lights are on"
You: "Make them blue"
RS: "Changed to blue"
You: "And dim them"
RS: "Dimmed to 50%"
```

### Conversational Flow

**Natural Dialogue:**
```
You: "I'm cold"
RS: "The current temperature is 68°F. Would you like me to increase it?"
You: "Yes, make it comfortable"
RS: "Setting temperature to 72°F"

You: "Getting ready for bed"
RS: "Shall I activate your bedtime routine?"
You: "Not yet, in 30 minutes"
RS: "I'll activate bedtime routine at 10:30 PM"
```

## Custom Commands

### Creating Custom Phrases

1. **Open Settings**
   - Voice & Speech → Custom Commands

2. **Add New Command**
   ```
   Phrase: "Coffee time"
   Actions:
   - Turn on kitchen lights
   - Start coffee maker
   - Play morning news
   ```

3. **Multiple Triggers**
   - Add alternative phrases
   - "Morning coffee"
   - "Make coffee"
   - "Brew coffee"

### Variables in Commands

Use variables for dynamic commands:

```
"Set a timer for [NUMBER] minutes"
"Change temperature to [NUMBER] degrees"
"Dim lights to [NUMBER] percent"
"Play [GENRE] music"
"Call [CONTACT]"
```

### Complex Custom Commands

**Example: Workout Routine**
```
Trigger: "Workout time"
Actions:
1. Set living room lights to bright white
2. Start workout playlist
3. Set temperature to 68°F
4. Start 45-minute timer
5. Enable do not disturb
```

## Contextual Awareness

### Location-Based

RSA AI understands which room you're in:

```
"Turn on the lights" (turns on lights in current room)
"Make it cooler" (adjusts current room temperature)
"Play music" (plays in current room)
```

### Time-Based

Commands adapt based on time:

```
"Turn on the lights"
- Morning: Bright white
- Evening: Warm dim
- Night: Minimal brightness

"I'm home"
- Day: Basic welcome
- Night: Quiet mode, dim lights
```

### User-Based

Different responses for different users:

```
"Play my music" (plays user's preferred playlist)
"My usual morning routine" (personalized routine)
"Set my temperature" (user's preferred temperature)
```

## Multi-Language Support

### Supported Languages

**Fully Supported:**
- English (US, UK, Australian, Canadian)
- Spanish (Spain, Mexico, Latin America)
- French (France, Canada)
- German (Germany, Austria, Switzerland)
- Italian
- Portuguese (Brazil, Portugal)
- Dutch
- Japanese
- Mandarin Chinese
- Korean

**Beta Languages:**
- Russian
- Polish
- Swedish
- Norwegian
- Danish
- Finnish
- Turkish
- Arabic
- Hebrew
- Hindi

### Language Switching

**Change Language:**
```
"Switch to Spanish"
"Cambiar a español"
"Speak French"
"Parle français"
```

**Mixed Language:**
RS Connect can understand mixed language commands in multilingual households.

## Command Shortcuts

### Quick Actions

**Single Words:**
```
"Lights" (toggles lights)
"Lock" (locks all doors)
"Goodnight" (bedtime routine)
"Emergency" (emergency protocol)
"Stop" (stops all media)
```

### Gesture Shortcuts

When using the app:
- Double-tap: Repeat last command
- Long press: Continuous listening
- Swipe up: Increase (brightness/volume/temperature)
- Swipe down: Decrease

## Troubleshooting

### Common Issues

**"I don't understand"**
- Speak more clearly
- Use simpler commands
- Check internet connection
- Retrain voice model

**Wrong Device Activated**
- Use specific device names
- Rename similar devices
- Specify room: "bedroom lights"

**Delayed Response**
- Check Wi-Fi connection
- Verify device connectivity
- Restart RS Connect hub
- Update app

### Improving Recognition

1. **Voice Training**
   - Complete all training sessions
   - Train in quiet environment
   - Speak naturally

2. **Device Naming**
   - Use distinct names
   - Avoid similar sounding names
   - Include room in name

3. **Environment**
   - Reduce background noise
   - Speak toward microphone
   - Optimal distance: 3-6 feet

### Error Commands

**Reset Commands:**
```
"Cancel"
"Stop"
"Never mind"
"Forget it"
```

**Help Commands:**
```
"Help"
"What can you do?"
"Show commands"
"I need help with lights"
```

## Advanced Features

### Compound Conditions

```
"If it's after sunset and I'm home, turn on porch light"
"When temperature is above 75 and sunny, close blinds"
"If motion detected and it's dark, turn on lights for 5 minutes"
```

### Mathematical Operations

```
"Increase brightness by 25%"
"Reduce temperature by 3 degrees"
"Set volume to half"
"Double the fan speed"
```

### Sequences

```
"Turn on lights, wait 5 seconds, then dim to 50%"
"Flash the lights 3 times"
"Gradually dim lights over 30 minutes"
```

### Scheduling

```
"Every day at 7 AM, turn on lights"
"On weekdays, start coffee at 6:30"
"Tomorrow at 3 PM, remind me about meeting"
"In 2 hours, turn off everything"
```

## Privacy & Security

### Voice Data

- Voice commands are processed securely
- Option for local processing
- Delete voice history anytime
- Opt-out of voice improvement program

### Secure Commands

Some commands require authentication:
- Unlocking doors
- Disarming security
- Accessing cameras
- Making purchases

### Guest Restrictions

Configure what guests can control:
- Basic lights and temperature
- No security changes
- No privacy-sensitive devices

## Tips & Best Practices

### Speaking Tips

1. **Speak Naturally**
   - Don't shout
   - Normal pace
   - Clear pronunciation

2. **Be Specific**
   - Name devices clearly
   - Specify rooms when needed
   - Use percentages for precision

3. **Keep It Simple**
   - Start with basic commands
   - Build complexity gradually
   - Use scenes for complex setups

### Naming Conventions

**Good Names:**
- "Living Room Lamp"
- "Kitchen Ceiling"
- "Bedroom Fan"

**Avoid:**
- "Light 1", "Light 2"
- Similar sounding names
- Very long names

### Daily Use

**Morning:**
- "Good morning" routine
- Weather update
- Calendar briefing

**Evening:**
- "I'm home" scene
- Dinner preparations
- Entertainment mode

**Night:**
- "Goodnight" routine
- Security check
- Sleep mode

## Integration with Other Services

### Calendar Integration
```
"What's on my calendar?"
"When's my next meeting?"
"Add dentist appointment tomorrow at 2"
```

### Weather Commands
```
"What's the weather?"
"Will it rain today?"
"Temperature outside"
```

### Music Services
```
"Play my Spotify playlist"
"Next song on Apple Music"
"Play podcast on Google"
```

---

For more help with voice commands:
- In-app tutorial: Settings → Voice → Tutorial
- Video guides: [youtube.com/rsconnect](https://youtube.com/rsconnect)
- Community: [community.rsconnect.com](https://community.rsconnect.com)
- Support: support@rsconnect.com

**Remember:** RSA AI is always learning and improving. New commands and features are added regularly through updates!