# 🏠 RS Connect - Open Source Smart Home Platform

**Complete smart home automation platform with Matter protocol support**

## ✨ Features

- 🎯 **Matter Protocol Support** - Future-proof device compatibility
- 🔄 **Multi-Protocol** - Zigbee, Z-Wave, WiFi, Bluetooth
- 📱 **Modern Mobile App** - React Native with 3D floor plans
- 🏠 **Room Management** - Visual home layout with device positioning
- 🤖 **Automation Engine** - Smart rules and scenes
- 🔒 **Local-First** - Privacy-focused, no cloud required
- 🚀 **Real-time Updates** - Instant device state synchronization

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Docker Desktop
- Git

### Installation
```bash
# Install dependencies
npm run install:all

# Start database services
npm run docker:up

# Set up database
npm run db:setup

# Start development server
npm run dev:backend
```

### Verify Installation
```bash
curl http://localhost:3000/health
```

## 📱 Usage

1. **Backend API**: http://localhost:3000
2. **Health Check**: http://localhost:3000/health
3. **API Docs**: http://localhost:3000/docs (coming soon)
4. **Database GUI**: `npm run db:studio`

## 🏗️ Development

### Backend
```bash
cd backend
npm run dev        # Start development server
npm run test       # Run tests
npm run db:studio  # Open database GUI
```

### Mobile App
```bash
cd mobile-app
npm run dev        # Start Metro bundler
npm run android    # Run on Android
npm run ios        # Run on iOS
```

## 🐳 Docker Commands

```bash
npm run docker:up     # Start services
npm run docker:down   # Stop services
npm run docker:logs   # View logs
```

## 📚 Documentation

- [API Documentation](./docs/api.md) (coming soon)
- [Device Integration](./docs/devices.md) (coming soon)
- [Mobile App Guide](./docs/mobile.md) (coming soon)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests
5. Submit a pull request

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

---

**Your smart home, your way.** 🏠✨
