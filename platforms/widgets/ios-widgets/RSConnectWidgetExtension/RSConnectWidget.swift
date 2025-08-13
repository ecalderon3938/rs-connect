import WidgetKit
import SwiftUI
import Intents

/**
 * RS Connect iOS Widget Extension
 * Provides home screen widgets for quick smart home access
 */

// MARK: - Widget Configuration

struct RSConnectWidget: Widget {
    let kind: String = "RSConnectWidget"
    
    var body: some WidgetConfiguration {
        IntentConfiguration(kind: kind, intent: RSConnectWidgetConfigurationIntent.self, provider: Provider()) { entry in
            RSConnectWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("RS Connect")
        .description("Quick access to your smart home controls")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

// MARK: - Timeline Provider

struct Provider: IntentTimelineProvider {
    func placeholder(in context: Context) -> RSConnectEntry {
        RSConnectEntry(
            date: Date(),
            configuration: RSConnectWidgetConfigurationIntent(),
            homeStatus: HomeStatus.placeholder,
            quickActions: QuickAction.placeholders,
            rooms: Room.placeholders,
            isLoading: false,
            error: nil
        )
    }
    
    func getSnapshot(for configuration: RSConnectWidgetConfigurationIntent, in context: Context, completion: @escaping (RSConnectEntry) -> ()) {
        let entry = RSConnectEntry(
            date: Date(),
            configuration: configuration,
            homeStatus: HomeStatus.sample,
            quickActions: QuickAction.samples,
            rooms: Room.samples,
            isLoading: false,
            error: nil
        )
        completion(entry)
    }
    
    func getTimeline(for configuration: RSConnectWidgetConfigurationIntent, in context: Context, completion: @escaping (Timeline<Entry>) -> ()) {
        Task {
            do {
                let widgetData = try await RSConnectWidgetService.shared.fetchWidgetData(
                    widgetType: configuration.widgetType,
                    selectedRooms: configuration.rooms?.compactMap { $0.identifier } ?? [],
                    selectedActions: configuration.quickActions?.compactMap { $0.identifier } ?? []
                )
                
                let entry = RSConnectEntry(
                    date: Date(),
                    configuration: configuration,
                    homeStatus: widgetData.homeStatus,
                    quickActions: widgetData.quickActions,
                    rooms: widgetData.rooms,
                    isLoading: false,
                    error: nil
                )
                
                // Update every 15 minutes
                let nextUpdate = Calendar.current.date(byAdding: .minute, value: 15, to: Date()) ?? Date()
                let timeline = Timeline(entries: [entry], policy: .after(nextUpdate))
                completion(timeline)
                
            } catch {
                print("Widget timeline error: \(error)")
                
                let errorEntry = RSConnectEntry(
                    date: Date(),
                    configuration: configuration,
                    homeStatus: HomeStatus.placeholder,
                    quickActions: [],
                    rooms: [],
                    isLoading: false,
                    error: error.localizedDescription
                )
                
                // Retry in 5 minutes on error
                let retryDate = Calendar.current.date(byAdding: .minute, value: 5, to: Date()) ?? Date()
                let timeline = Timeline(entries: [errorEntry], policy: .after(retryDate))
                completion(timeline)
            }
        }
    }
}

// MARK: - Entry Model

struct RSConnectEntry: TimelineEntry {
    let date: Date
    let configuration: RSConnectWidgetConfigurationIntent
    let homeStatus: HomeStatus
    let quickActions: [QuickAction]
    let rooms: [Room]
    let isLoading: Bool
    let error: String?
}

// MARK: - Widget Views

struct RSConnectWidgetEntryView: View {
    var entry: Provider.Entry
    @Environment(\.widgetFamily) var family
    
    var body: some View {
        switch family {
        case .systemSmall:
            SmallWidgetView(entry: entry)
        case .systemMedium:
            MediumWidgetView(entry: entry)
        case .systemLarge:
            LargeWidgetView(entry: entry)
        @unknown default:
            SmallWidgetView(entry: entry)
        }
    }
}

// MARK: - Small Widget (2x2)

struct SmallWidgetView: View {
    let entry: RSConnectEntry
    
    var body: some View {
        VStack(spacing: 8) {
            if let error = entry.error {
                ErrorView(error: error)
            } else {
                HeaderView(homeStatus: entry.homeStatus, isCompact: true)
                
                if let primaryAction = entry.quickActions.first {
                    QuickActionButton(action: primaryAction, isCompact: true)
                        .frame(maxHeight: .infinity)
                } else {
                    StatusSummaryView(homeStatus: entry.homeStatus)
                }
            }
        }
        .padding(.all, 12)
        .background(
            LinearGradient(
                gradient: Gradient(colors: [Color(.systemBackground), Color(.secondarySystemBackground)]),
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
        )
        .containerBackground(.fill.tertiary, for: .widget)
    }
}

// MARK: - Medium Widget (4x2)

struct MediumWidgetView: View {
    let entry: RSConnectEntry
    
    var body: some View {
        VStack(spacing: 12) {
            HeaderView(homeStatus: entry.homeStatus, isCompact: false)
            
            if let error = entry.error {
                ErrorView(error: error)
            } else {
                HStack(spacing: 12) {
                    ForEach(entry.quickActions.prefix(2), id: \.id) { action in
                        QuickActionButton(action: action, isCompact: false)
                    }
                }
            }
            
            Spacer(minLength: 0)
        }
        .padding(.all, 16)
        .background(
            LinearGradient(
                gradient: Gradient(colors: [Color(.systemBackground), Color(.secondarySystemBackground)]),
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
        )
        .containerBackground(.fill.tertiary, for: .widget)
    }
}

// MARK: - Large Widget (4x4)

struct LargeWidgetView: View {
    let entry: RSConnectEntry
    
    var body: some View {
        VStack(spacing: 16) {
            HeaderView(homeStatus: entry.homeStatus, isCompact: false)
            
            if let error = entry.error {
                ErrorView(error: error)
                Spacer()
            } else {
                // Quick Actions Grid
                VStack(alignment: .leading, spacing: 8) {
                    Text("Quick Actions")
                        .font(.headline)
                        .foregroundColor(.secondary)
                    
                    LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 2), spacing: 8) {
                        ForEach(entry.quickActions.prefix(4), id: \.id) { action in
                            QuickActionButton(action: action, isCompact: false)
                        }
                    }
                }
                
                // Room Status
                VStack(alignment: .leading, spacing: 8) {
                    Text("Rooms")
                        .font(.headline)
                        .foregroundColor(.secondary)
                    
                    ForEach(entry.rooms.prefix(3), id: \.id) { room in
                        RoomStatusRow(room: room)
                    }
                }
                
                Spacer(minLength: 0)
            }
        }
        .padding(.all, 16)
        .background(
            LinearGradient(
                gradient: Gradient(colors: [Color(.systemBackground), Color(.secondarySystemBackground)]),
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
        )
        .containerBackground(.fill.tertiary, for: .widget)
    }
}

// MARK: - Subviews

struct HeaderView: View {
    let homeStatus: HomeStatus
    let isCompact: Bool
    
    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text("RS Connect")
                    .font(isCompact ? .caption : .headline)
                    .fontWeight(.bold)
                
                if !isCompact {
                    Text("\(homeStatus.mode) Mode")
                        .font(.caption)
                        .foregroundColor(.secondary)
                }
            }
            
            Spacer()
            
            VStack(alignment: .trailing, spacing: 2) {
                Text("\(homeStatus.onlineDevices)/\(homeStatus.totalDevices)")
                    .font(isCompact ? .caption : .subheadline)
                    .fontWeight(.semibold)
                
                if !isCompact {
                    Text("Online")
                        .font(.caption2)
                        .foregroundColor(.secondary)
                }
            }
        }
    }
}

struct QuickActionButton: View {
    let action: QuickAction
    let isCompact: Bool
    
    var body: some View {
        Button(intent: QuickActionIntent(actionId: action.id)) {
            VStack(spacing: isCompact ? 4 : 6) {
                Image(systemName: action.iconName)
                    .font(.system(size: isCompact ? 16 : 20))
                    .foregroundColor(action.color)
                
                if !isCompact {
                    Text(action.name)
                        .font(.caption)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(
                RoundedRectangle(cornerRadius: 8)
                    .fill(Color(.tertiarySystemBackground))
            )
        }
        .buttonStyle(.plain)
    }
}

struct StatusSummaryView: View {
    let homeStatus: HomeStatus
    
    var body: some View {
        VStack(spacing: 4) {
            Image(systemName: homeStatus.mode == "Away" ? "house" : "house.fill")
                .font(.title2)
                .foregroundColor(.accentColor)
            
            Text(homeStatus.mode)
                .font(.caption)
                .fontWeight(.medium)
            
            if homeStatus.hasAlerts {
                Image(systemName: "exclamationmark.triangle.fill")
                    .font(.caption)
                    .foregroundColor(.orange)
            }
        }
    }
}

struct RoomStatusRow: View {
    let room: Room
    
    var body: some View {
        HStack {
            Image(systemName: room.iconName)
                .font(.caption)
                .foregroundColor(.secondary)
                .frame(width: 16)
            
            Text(room.name)
                .font(.caption)
                .lineLimit(1)
            
            Spacer()
            
            Text("\(room.onlineDevices)/\(room.totalDevices)")
                .font(.caption)
                .foregroundColor(room.onlineDevices == room.totalDevices ? .green : .orange)
        }
    }
}

struct ErrorView: View {
    let error: String
    
    var body: some View {
        VStack(spacing: 8) {
            Image(systemName: "wifi.slash")
                .font(.title2)
                .foregroundColor(.red)
            
            Text("Connection Error")
                .font(.caption)
                .fontWeight(.medium)
            
            Text(error)
                .font(.caption2)
                .foregroundColor(.secondary)
                .lineLimit(2)
                .multilineTextAlignment(.center)
        }
    }
}

// MARK: - Data Models

struct HomeStatus {
    let mode: String
    let onlineDevices: Int
    let totalDevices: Int
    let temperature: Int
    let securityArmed: Bool
    let hasAlerts: Bool
    
    static let placeholder = HomeStatus(
        mode: "Home",
        onlineDevices: 12,
        totalDevices: 15,
        temperature: 72,
        securityArmed: false,
        hasAlerts: false
    )
    
    static let sample = HomeStatus(
        mode: "Home",
        onlineDevices: 14,
        totalDevices: 15,
        temperature: 73,
        securityArmed: false,
        hasAlerts: false
    )
}

struct QuickAction {
    let id: String
    let name: String
    let iconName: String
    let color: Color
    let isEnabled: Bool
    
    static let placeholders = [
        QuickAction(id: "lights_on", name: "All Lights On", iconName: "lightbulb.fill", color: .yellow, isEnabled: true),
        QuickAction(id: "lights_off", name: "All Lights Off", iconName: "lightbulb", color: .gray, isEnabled: true),
        QuickAction(id: "lock_doors", name: "Lock Doors", iconName: "lock.fill", color: .red, isEnabled: true),
        QuickAction(id: "goodnight", name: "Good Night", iconName: "moon.fill", color: .purple, isEnabled: true)
    ]
    
    static let samples = placeholders
}

struct Room {
    let id: String
    let name: String
    let iconName: String
    let onlineDevices: Int
    let totalDevices: Int
    
    static let placeholders = [
        Room(id: "living_room", name: "Living Room", iconName: "sofa.fill", onlineDevices: 5, totalDevices: 5),
        Room(id: "bedroom", name: "Bedroom", iconName: "bed.double.fill", onlineDevices: 3, totalDevices: 4),
        Room(id: "kitchen", name: "Kitchen", iconName: "cooktop.fill", onlineDevices: 2, totalDevices: 2)
    ]
    
    static let samples = placeholders
}

// MARK: - Widget Bundle

@main
struct RSConnectWidgetBundle: WidgetBundle {
    var body: some Widget {
        RSConnectWidget()
        RSConnectControlCenterWidget()
        RSConnectLockScreenWidget()
    }
}

// MARK: - Control Center Widget

struct RSConnectControlCenterWidget: Widget {
    let kind: String = "RSConnectControlCenter"
    
    var body: some WidgetConfiguration {
        IntentConfiguration(kind: kind, intent: RSConnectControlCenterConfigurationIntent.self, provider: ControlCenterProvider()) { entry in
            ControlCenterWidgetView(entry: entry)
        }
        .configurationDisplayName("RS Connect Controls")
        .description("Quick device controls for Control Center")
        .supportedFamilies([.systemSmall])
    }
}

struct ControlCenterProvider: IntentTimelineProvider {
    typealias Entry = RSConnectEntry
    
    func placeholder(in context: Context) -> RSConnectEntry {
        RSConnectEntry(
            date: Date(),
            configuration: RSConnectWidgetConfigurationIntent(),
            homeStatus: HomeStatus.placeholder,
            quickActions: QuickAction.placeholders,
            rooms: Room.placeholders,
            isLoading: false,
            error: nil
        )
    }
    
    func getSnapshot(for configuration: RSConnectControlCenterConfigurationIntent, in context: Context, completion: @escaping (RSConnectEntry) -> ()) {
        let entry = RSConnectEntry(
            date: Date(),
            configuration: RSConnectWidgetConfigurationIntent(),
            homeStatus: HomeStatus.sample,
            quickActions: QuickAction.samples,
            rooms: Room.samples,
            isLoading: false,
            error: nil
        )
        completion(entry)
    }
    
    func getTimeline(for configuration: RSConnectControlCenterConfigurationIntent, in context: Context, completion: @escaping (Timeline<RSConnectEntry>) -> ()) {
        // Simplified timeline for Control Center
        let entry = RSConnectEntry(
            date: Date(),
            configuration: RSConnectWidgetConfigurationIntent(),
            homeStatus: HomeStatus.sample,
            quickActions: QuickAction.samples,
            rooms: Room.samples,
            isLoading: false,
            error: nil
        )
        
        let timeline = Timeline(entries: [entry], policy: .never)
        completion(timeline)
    }
}

struct ControlCenterWidgetView: View {
    let entry: RSConnectEntry
    
    var body: some View {
        VStack(spacing: 4) {
            HStack(spacing: 4) {
                ForEach(entry.quickActions.prefix(2), id: \.id) { action in
                    Button(intent: QuickActionIntent(actionId: action.id)) {
                        VStack(spacing: 2) {
                            Image(systemName: action.iconName)
                                .font(.system(size: 12))
                            Text(action.name)
                                .font(.system(size: 8))
                                .lineLimit(1)
                        }
                        .foregroundColor(action.color)
                    }
                    .buttonStyle(.plain)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
            
            HStack(spacing: 4) {
                ForEach(entry.quickActions.dropFirst(2).prefix(2), id: \.id) { action in
                    Button(intent: QuickActionIntent(actionId: action.id)) {
                        VStack(spacing: 2) {
                            Image(systemName: action.iconName)
                                .font(.system(size: 12))
                            Text(action.name)
                                .font(.system(size: 8))
                                .lineLimit(1)
                        }
                        .foregroundColor(action.color)
                    }
                    .buttonStyle(.plain)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
        }
        .padding(4)
        .containerBackground(.fill.tertiary, for: .widget)
    }
}

// MARK: - Lock Screen Widget

struct RSConnectLockScreenWidget: Widget {
    let kind: String = "RSConnectLockScreen"
    
    var body: some WidgetConfiguration {
        IntentConfiguration(kind: kind, intent: RSConnectLockScreenConfigurationIntent.self, provider: LockScreenProvider()) { entry in
            LockScreenWidgetView(entry: entry)
        }
        .configurationDisplayName("RS Connect Status")
        .description("Home status on your lock screen")
        .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

struct LockScreenProvider: IntentTimelineProvider {
    typealias Entry = RSConnectEntry
    
    func placeholder(in context: Context) -> RSConnectEntry {
        RSConnectEntry(
            date: Date(),
            configuration: RSConnectWidgetConfigurationIntent(),
            homeStatus: HomeStatus.placeholder,
            quickActions: [],
            rooms: [],
            isLoading: false,
            error: nil
        )
    }
    
    func getSnapshot(for configuration: RSConnectLockScreenConfigurationIntent, in context: Context, completion: @escaping (RSConnectEntry) -> ()) {
        let entry = RSConnectEntry(
            date: Date(),
            configuration: RSConnectWidgetConfigurationIntent(),
            homeStatus: HomeStatus.sample,
            quickActions: [],
            rooms: [],
            isLoading: false,
            error: nil
        )
        completion(entry)
    }
    
    func getTimeline(for configuration: RSConnectLockScreenConfigurationIntent, in context: Context, completion: @escaping (Timeline<RSConnectEntry>) -> ()) {
        Task {
            do {
                let widgetData = try await RSConnectWidgetService.shared.fetchLockScreenData()
                
                let entry = RSConnectEntry(
                    date: Date(),
                    configuration: RSConnectWidgetConfigurationIntent(),
                    homeStatus: widgetData.homeStatus,
                    quickActions: [],
                    rooms: [],
                    isLoading: false,
                    error: nil
                )
                
                // Update every 30 minutes for lock screen
                let nextUpdate = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date()
                let timeline = Timeline(entries: [entry], policy: .after(nextUpdate))
                completion(timeline)
                
            } catch {
                let errorEntry = RSConnectEntry(
                    date: Date(),
                    configuration: RSConnectWidgetConfigurationIntent(),
                    homeStatus: HomeStatus.placeholder,
                    quickActions: [],
                    rooms: [],
                    isLoading: false,
                    error: error.localizedDescription
                )
                
                let timeline = Timeline(entries: [errorEntry], policy: .atEnd)
                completion(timeline)
            }
        }
    }
}

struct LockScreenWidgetView: View {
    let entry: RSConnectEntry
    @Environment(\.widgetFamily) var family
    
    var body: some View {
        switch family {
        case .accessoryCircular:
            CircularLockScreenView(homeStatus: entry.homeStatus)
        case .accessoryRectangular:
            RectangularLockScreenView(homeStatus: entry.homeStatus)
        case .accessoryInline:
            InlineLockScreenView(homeStatus: entry.homeStatus)
        default:
            CircularLockScreenView(homeStatus: entry.homeStatus)
        }
    }
}

struct CircularLockScreenView: View {
    let homeStatus: HomeStatus
    
    var body: some View {
        ZStack {
            if homeStatus.hasAlerts {
                Circle()
                    .stroke(.orange, lineWidth: 2)
            }
            
            VStack(spacing: 2) {
                Image(systemName: homeStatus.mode == "Away" ? "house" : "house.fill")
                    .font(.headline)
                
                Text("\(homeStatus.onlineDevices)/\(homeStatus.totalDevices)")
                    .font(.caption2)
                    .fontWeight(.semibold)
            }
        }
    }
}

struct RectangularLockScreenView: View {
    let homeStatus: HomeStatus
    
    var body: some View {
        HStack {
            Image(systemName: homeStatus.mode == "Away" ? "house" : "house.fill")
                .font(.title3)
            
            VStack(alignment: .leading, spacing: 1) {
                Text("RS Connect")
                    .font(.caption)
                    .fontWeight(.semibold)
                
                Text("\(homeStatus.onlineDevices)/\(homeStatus.totalDevices) devices • \(homeStatus.temperature)°")
                    .font(.caption2)
                    .foregroundColor(.secondary)
            }
            
            Spacer()
            
            if homeStatus.hasAlerts {
                Image(systemName: "exclamationmark.triangle.fill")
                    .font(.caption)
                    .foregroundColor(.orange)
            }
        }
    }
}

struct InlineLockScreenView: View {
    let homeStatus: HomeStatus
    
    var body: some View {
        Text("RS Connect: \(homeStatus.onlineDevices)/\(homeStatus.totalDevices) devices online")
    }
}