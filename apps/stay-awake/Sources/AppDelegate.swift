import AppKit
import ServiceManagement

@main
final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate {
    private static let keepAwakeKey = "keepAwake"

    private let statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    private let assertion = AwakeAssertion()
    private let displays = DisplayWatcher()
    private let keepAwakeItem = NSMenuItem(
        title: "Keep Awake", action: #selector(toggleKeepAwake), keyEquivalent: "")
    private let loginItem = NSMenuItem(
        title: "Open at Login", action: #selector(toggleLogin), keyEquivalent: "")
    /// Set from "Turn Off Displays" until they wake: work goes on even with Keep Awake off.
    private var displaysOff = false

    private var keepAwake: Bool {
        get { UserDefaults.standard.bool(forKey: Self.keepAwakeKey) }
        set { UserDefaults.standard.set(newValue, forKey: Self.keepAwakeKey) }
    }

    static func main() {
        let app = NSApplication.shared
        let delegate = AppDelegate()
        app.delegate = delegate
        app.setActivationPolicy(.accessory)
        withExtendedLifetime(delegate) { app.run() }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        UserDefaults.standard.register(defaults: [Self.keepAwakeKey: true])
        buildMenu()
        update()
        displays.start()
        NSWorkspace.shared.notificationCenter.addObserver(
            self, selector: #selector(displaysDidWake),
            name: NSWorkspace.screensDidWakeNotification, object: nil)
    }

    func menuWillOpen(_ menu: NSMenu) {
        loginItem.state = SMAppService.mainApp.status == .enabled ? .on : .off
    }

    private func buildMenu() {
        let menu = NSMenu()
        menu.delegate = self
        menu.items = [
            keepAwakeItem,
            .separator(),
            NSMenuItem(title: "Turn Off Displays", action: #selector(turnOffDisplays), keyEquivalent: ""),
            NSMenuItem(title: "Sleep", action: #selector(sleep), keyEquivalent: ""),
            .separator(),
            loginItem,
            NSMenuItem(title: "Quit Stay Awake", action: #selector(quit), keyEquivalent: ""),
        ]
        for item in menu.items { item.target = self }
        statusItem.menu = menu
    }

    private func update() {
        let isRight = assertion.set(keepAwake || displaysOff)
        keepAwakeItem.state = keepAwake ? .on : .off
        let symbol = !isRight ? "exclamationmark.triangle" : keepAwake ? "cup.and.saucer.fill" : "cup.and.saucer"
        statusItem.button?.image = NSImage(systemSymbolName: symbol, accessibilityDescription: "Stay Awake")
    }

    @objc private func toggleKeepAwake() {
        keepAwake.toggle()
        update()
    }

    @objc private func turnOffDisplays() {
        displaysOff = true
        update()
        // Time to let go of the mouse, or its last movement would light them again.
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [self] in
            displays.displaysTurnedOff()
            if !Power.displaysOff() { displaysDidWake() }
        }
    }

    @objc private func displaysDidWake() {
        log.notice("displays awake")
        displaysOff = false
        update()
    }

    @objc private func sleep() {
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { _ = Power.sleep() }
    }

    @objc private func toggleLogin() {
        do {
            if SMAppService.mainApp.status == .enabled {
                try SMAppService.mainApp.unregister()
            } else {
                try SMAppService.mainApp.register()
            }
        } catch {
            NSApp.activate()
            NSAlert(error: error).runModal()
        }
    }

    @objc private func quit() { NSApp.terminate(nil) }
}
