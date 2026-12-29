import CoreGraphics
import Foundation

/// Lights a display that is plugged in while the displays are asleep, so that moving a
/// monitor back to this Mac never leaves it black.
final class DisplayWatcher {
    /// Monitors may drop off and come back while they power down.
    private let settleTime: TimeInterval = 10
    private var ignoreUntil = Date.distantPast
    private var lastWake: Date?

    func start() {
        CGDisplayRegisterReconfigurationCallback({ display, flags, context in
            guard let context else { return }
            log.notice("display \(display) changed, flags \(flags.rawValue)")
            guard flags.contains(.addFlag) else { return }
            let watcher = Unmanaged<DisplayWatcher>.fromOpaque(context).takeUnretainedValue()
            DispatchQueue.main.asyncAfter(deadline: .now() + 2) { watcher.added(display) }
        }, Unmanaged.passUnretained(self).toOpaque())
    }

    func displaysTurnedOff() {
        ignoreUntil = Date().addingTimeInterval(settleTime)
    }

    private func added(_ display: CGDirectDisplayID) {
        guard Date() > ignoreUntil, CGDisplayIsAsleep(display) != 0 else { return }
        // One wake per user input: a monitor with a flaky link must not light the room all night.
        if let lastWake, idleSeconds() >= Date().timeIntervalSince(lastWake) {
            log.notice("display \(display) added again without input, left asleep")
            return
        }
        lastWake = Date()
        log.notice("display \(display) added while asleep, waking")
        Power.wakeDisplays()
    }

    private func idleSeconds() -> TimeInterval {
        let types: [CGEventType] = [.keyDown, .flagsChanged, .mouseMoved, .leftMouseDown, .scrollWheel]
        return types
            .map { CGEventSource.secondsSinceLastEventType(.hidSystemState, eventType: $0) }
            .min() ?? 0
    }
}
