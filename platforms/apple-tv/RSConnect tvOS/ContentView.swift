import SwiftUI
import TVUIKit

struct ContentView: View {
    @StateObject private var viewModel = RSConnectTVViewModel()
    @State private var selectedTab: Int = 0
    @FocusState private var focusedTab: Int?
    
    var body: some View {
        NavigationView {
            TabView(selection: $selectedTab) {
                // Home Dashboard
                HomeDashboardView(viewModel: viewModel)
                    .tabItem {
                        Label("Dashboard", systemImage: "house.fill")
                    }
                    .tag(0)
                
                // Rooms
                RoomsGridView(viewModel: viewModel)
                    .tabItem {
                        Label("Rooms", systemImage: "square.grid.2x2.fill")
                    }
                    .tag(1)
                
                // Devices
                DevicesGridView(viewModel: viewModel)
                    .tabItem {
                        Label("Devices", systemImage: "lightbulb.fill")
                    }
                    .tag(2)
                
                // Scenes
                ScenesGridView(viewModel: viewModel)
                    .tabItem {
                        Label("Scenes", systemImage: "sparkles")
                    }
                    .tag(3)
                
                // Analytics
                AnalyticsView(viewModel: viewModel)
                    .tabItem {
                        Label("Analytics", systemImage: "chart.line.uptrend.xyaxis")
                    }
                    .tag(4)
                
                // Settings
                SettingsView(viewModel: viewModel)
                    .tabItem {
                        Label("Settings", systemImage: "gear")
                    }
                    .tag(5)
            }
            .focused($focusedTab, equals: selectedTab)
            .onChange(of: focusedTab) { newFocus in
                if let newFocus = newFocus {
                    selectedTab = newFocus
                }
            }
        }
        .navigationTitle("RS Connect")
        .onAppear {
            viewModel.loadData()
        }
        .alert("Connection Error", isPresented: $viewModel.showError) {
            Button("Retry") {
                viewModel.retryConnection()
            }
            Button("Settings") {
                selectedTab = 5
            }
            Button("OK") {}
        } message: {
            Text(viewModel.errorMessage)
        }
    }
}

// MARK: - Home Dashboard
struct HomeDashboardView: View {
    @ObservedObject var viewModel: RSConnectTVViewModel
    @State private var refreshTimer: Timer?
    
    var body: some View {
        ScrollView {
            LazyVGrid(columns: [
                GridItem(.flexible()),
                GridItem(.flexible())
            ], spacing: 40) {
                // Status Overview Card
                StatusOverviewCard(viewModel: viewModel)
                
                // Quick Actions Card
                QuickActionsCard(viewModel: viewModel)
                
                // Recent Activity Card
                RecentActivityCard(viewModel: viewModel)
                
                // Weather & Climate Card
                WeatherClimateCard(viewModel: viewModel)
                
                // Energy Usage Card
                EnergyUsageCard(viewModel: viewModel)
                
                // Security Status Card
                SecurityStatusCard(viewModel: viewModel)
            }
            .padding(60)
        }
        .navigationTitle("Home Dashboard")
        .onAppear {
            startAutoRefresh()
        }
        .onDisappear {
            stopAutoRefresh()
        }
    }
    
    private func startAutoRefresh() {
        refreshTimer = Timer.scheduledTimer(withTimeInterval: 30, repeats: true) { _ in
            viewModel.refreshData()
        }
    }
    
    private func stopAutoRefresh() {
        refreshTimer?.invalidate()
        refreshTimer = nil
    }
}

struct StatusOverviewCard: View {
    @ObservedObject var viewModel: RSConnectTVViewModel
    
    var body: some View {
        DashboardCard(
            title: "Home Status",
            color: .blue
        ) {
            VStack(alignment: .leading, spacing: 20) {
                HStack {
                    Image(systemName: "house.fill")
                        .font(.largeTitle)
                        .foregroundColor(.blue)
                    
                    VStack(alignment: .leading) {
                        Text(viewModel.homeStatus.displayName)
                            .font(.title2)
                            .fontWeight(.bold)
                        
                        Text("Current mode")
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }
                    
                    Spacer()
                }
                
                HStack(spacing: 40) {
                    StatusItem(
                        title: "Devices Online",
                        value: "\(viewModel.onlineDevicesCount)/\(viewModel.totalDevicesCount)",
                        icon: "lightbulb.fill",
                        color: .green
                    )
                    
                    StatusItem(
                        title: "Active Scenes",
                        value: "\(viewModel.activeScenesCount)",
                        icon: "sparkles",
                        color: .purple
                    )
                    
                    StatusItem(
                        title: "Automations",
                        value: "\(viewModel.activeAutomationsCount)",
                        icon: "gearshape.fill",
                        color: .orange
                    )
                }
            }
        }
    }
}

struct StatusItem: View {
    let title: String
    let value: String
    let icon: String
    let color: Color
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Image(systemName: icon)
                    .foregroundColor(color)
                Text(value)
                    .font(.title3)
                    .fontWeight(.semibold)
            }
            
            Text(title)
                .font(.caption)
                .foregroundColor(.secondary)
        }
    }
}

struct QuickActionsCard: View {
    @ObservedObject var viewModel: RSConnectTVViewModel
    @FocusState private var focusedAction: String?
    
    var body: some View {
        DashboardCard(
            title: "Quick Actions",
            color: .green
        ) {
            LazyVGrid(columns: [
                GridItem(.flexible()),
                GridItem(.flexible()),
                GridItem(.flexible())
            ], spacing: 16) {
                ForEach(viewModel.quickActions, id: \.id) { action in
                    QuickActionButton(
                        action: action,
                        isExecuting: viewModel.executingActions.contains(action.id)
                    ) {
                        viewModel.executeQuickAction(action)
                    }
                    .focused($focusedAction, equals: action.id)
                }
            }
        }
    }
}

struct QuickActionButton: View {
    let action: TVQuickAction
    let isExecuting: Bool
    let onTap: () -> Void
    
    var body: some View {
        Button(action: onTap) {
            VStack(spacing: 8) {
                ZStack {
                    if isExecuting {
                        ProgressView()
                            .progressViewStyle(CircularProgressViewStyle(tint: .white))
                            .scaleEffect(0.8)
                    } else {
                        Image(systemName: action.iconName)
                            .font(.title2)
                    }
                }
                .frame(height: 40)
                
                Text(action.name)
                    .font(.caption)
                    .multilineTextAlignment(.center)
                    .lineLimit(2)
            }
            .frame(maxWidth: .infinity)
            .frame(height: 100)
            .background(action.isEnabled ? action.color : Color.gray)
            .foregroundColor(.white)
            .cornerRadius(12)
        }
        .buttonStyle(CardButtonStyle())
        .disabled(!action.isEnabled || isExecuting)
    }
}

struct RecentActivityCard: View {
    @ObservedObject var viewModel: RSConnectTVViewModel
    
    var body: some View {
        DashboardCard(
            title: "Recent Activity",
            color: .purple
        ) {
            VStack(alignment: .leading, spacing: 12) {
                ForEach(viewModel.recentActivities.prefix(5), id: \.id) { activity in
                    HStack {
                        Image(systemName: activity.iconName)
                            .foregroundColor(activity.color)
                            .frame(width: 20)
                        
                        VStack(alignment: .leading, spacing: 2) {
                            Text(activity.description)
                                .font(.caption)
                                .fontWeight(.medium)
                            
                            Text(activity.timestamp, style: .relative)
                                .font(.caption2)
                                .foregroundColor(.secondary)
                        }
                        
                        Spacer()
                    }
                }
                
                if viewModel.recentActivities.isEmpty {
                    Text("No recent activity")
                        .font(.caption)
                        .foregroundColor(.secondary)
                        .frame(maxWidth: .infinity, alignment: .center)
                        .padding(.vertical)
                }
            }
        }
    }
}

struct WeatherClimateCard: View {
    @ObservedObject var viewModel: RSConnectTVViewModel
    
    var body: some View {
        DashboardCard(
            title: "Climate",
            color: .cyan
        ) {
            VStack(spacing: 16) {
                HStack {
                    VStack(alignment: .leading) {
                        Text("\(Int(viewModel.currentTemperature))°")
                            .font(.largeTitle)
                            .fontWeight(.bold)
                        
                        Text("Inside")
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }
                    
                    Spacer()
                    
                    VStack(alignment: .trailing) {
                        Text("\(Int(viewModel.targetTemperature))°")
                            .font(.title2)
                            .fontWeight(.semibold)
                        
                        Text("Target")
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }
                }
                
                HStack {
                    ClimateStatusItem(
                        title: "Humidity",
                        value: "\(Int(viewModel.currentHumidity))%",
                        icon: "humidity.fill"
                    )
                    
                    Spacer()
                    
                    ClimateStatusItem(
                        title: "Air Quality",
                        value: viewModel.airQuality,
                        icon: "wind"
                    )
                }
            }
        }
    }
}

struct ClimateStatusItem: View {
    let title: String
    let value: String
    let icon: String
    
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Image(systemName: icon)
                    .foregroundColor(.cyan)
                Text(value)
                    .font(.callout)
                    .fontWeight(.semibold)
            }
            
            Text(title)
                .font(.caption2)
                .foregroundColor(.secondary)
        }
    }
}

struct EnergyUsageCard: View {
    @ObservedObject var viewModel: RSConnectTVViewModel
    
    var body: some View {
        DashboardCard(
            title: "Energy Usage",
            color: .yellow
        ) {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    Text("\(Int(viewModel.currentPowerUsage))W")
                        .font(.largeTitle)
                        .fontWeight(.bold)
                    
                    Spacer()
                    
                    VStack(alignment: .trailing) {
                        Text("\(viewModel.energyTrend > 0 ? "+" : "")\(Int(viewModel.energyTrend))%")
                            .font(.title3)
                            .fontWeight(.semibold)
                            .foregroundColor(viewModel.energyTrend > 0 ? .red : .green)
                        
                        Text("vs yesterday")
                            .font(.caption2)
                            .foregroundColor(.secondary)
                    }
                }
                
                HStack {
                    EnergyItem(
                        title: "Today",
                        value: "\(String(format: "%.1f", viewModel.todayEnergyUsage)) kWh",
                        icon: "bolt.fill"
                    )
                    
                    Spacer()
                    
                    EnergyItem(
                        title: "This Month",
                        value: "\(String(format: "%.0f", viewModel.monthlyEnergyUsage)) kWh",
                        icon: "calendar"
                    )
                }
            }
        }
    }
}

struct EnergyItem: View {
    let title: String
    let value: String
    let icon: String
    
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Image(systemName: icon)
                    .foregroundColor(.yellow)
                Text(value)
                    .font(.callout)
                    .fontWeight(.semibold)
            }
            
            Text(title)
                .font(.caption2)
                .foregroundColor(.secondary)
        }
    }
}

struct SecurityStatusCard: View {
    @ObservedObject var viewModel: RSConnectTVViewModel
    
    var body: some View {
        DashboardCard(
            title: "Security",
            color: viewModel.securityStatus == .armed ? .red : .green
        ) {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    Image(systemName: viewModel.securityStatus.iconName)
                        .font(.largeTitle)
                        .foregroundColor(viewModel.securityStatus == .armed ? .red : .green)
                    
                    VStack(alignment: .leading) {
                        Text(viewModel.securityStatus.displayName)
                            .font(.title2)
                            .fontWeight(.bold)
                        
                        Text("Security system")
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }
                    
                    Spacer()
                }
                
                HStack {
                    SecurityItem(
                        title: "Doors",
                        value: "\(viewModel.lockedDoorsCount)/\(viewModel.totalDoorsCount)",
                        icon: "door.left.hand.closed",
                        status: viewModel.allDoorsLocked ? .good : .warning
                    )
                    
                    Spacer()
                    
                    SecurityItem(
                        title: "Windows",
                        value: viewModel.openWindowsCount == 0 ? "All Closed" : "\(viewModel.openWindowsCount) Open",
                        icon: "window.vertical.closed",
                        status: viewModel.openWindowsCount == 0 ? .good : .info
                    )
                    
                    Spacer()
                    
                    SecurityItem(
                        title: "Cameras",
                        value: "\(viewModel.activeCamerasCount) Active",
                        icon: "video.fill",
                        status: .good
                    )
                }
            }
        }
    }
}

struct SecurityItem: View {
    let title: String
    let value: String
    let icon: String
    let status: SecurityItemStatus
    
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Image(systemName: icon)
                    .foregroundColor(status.color)
                Text(value)
                    .font(.caption)
                    .fontWeight(.semibold)
            }
            
            Text(title)
                .font(.caption2)
                .foregroundColor(.secondary)
        }
    }
}

enum SecurityItemStatus {
    case good, warning, info
    
    var color: Color {
        switch self {
        case .good: return .green
        case .warning: return .orange
        case .info: return .blue
        }
    }
}

// MARK: - Reusable Components
struct DashboardCard<Content: View>: View {
    let title: String
    let color: Color
    @ViewBuilder let content: Content
    
    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            Text(title)
                .font(.title3)
                .fontWeight(.bold)
                .foregroundColor(color)
            
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(30)
        .background(Color.secondary.opacity(0.1))
        .cornerRadius(16)
    }
}

struct CardButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.95 : 1.0)
            .brightness(configuration.isPressed ? -0.1 : 0)
            .animation(.easeInOut(duration: 0.1), value: configuration.isPressed)
    }
}

#Preview {
    ContentView()
}