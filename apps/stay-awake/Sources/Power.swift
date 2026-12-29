import Foundation
import IOKit.pwr_mgt
import os

let log = Logger(subsystem: "local.stay-awake", category: "power")

/// Stops the system from idling to sleep while held. It leaves the displays and a
/// requested sleep alone, and macOS drops it if the app quits or crashes.
final class AwakeAssertion {
    private var id = IOPMAssertionID(kIOPMNullAssertionID)
    private var isHeld: Bool { id != IOPMAssertionID(kIOPMNullAssertionID) }

    /// Returns whether the assertion is now in the state asked for.
    @discardableResult
    func set(_ hold: Bool) -> Bool {
        guard hold != isHeld else { return true }
        if hold {
            let result = IOPMAssertionCreateWithName(
                kIOPMAssertPreventUserIdleSystemSleep as CFString,
                IOPMAssertionLevel(kIOPMAssertionLevelOn),
                "Stay Awake" as CFString,
                &id)
            if result != kIOReturnSuccess { id = IOPMAssertionID(kIOPMNullAssertionID) }
        } else {
            IOPMAssertionRelease(id)
            id = IOPMAssertionID(kIOPMNullAssertionID)
        }
        log.notice("assertion wanted: \(hold), held: \(self.isHeld)")
        return hold == isHeld
    }
}

enum Power {
    /// The system's own display sleep: any input ends it, whether or not this app still runs.
    static func displaysOff() -> Bool { pmset("displaysleepnow") }

    static func sleep() -> Bool { pmset("sleepnow") }

    /// Counts as user input, which lights the displays.
    static func wakeDisplays() {
        var id = IOPMAssertionID(kIOPMNullAssertionID)
        IOPMAssertionDeclareUserActivity(
            "Stay Awake: display connected" as CFString, kIOPMUserActiveLocal, &id)
    }

    private static func pmset(_ command: String) -> Bool {
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/pmset")
        process.arguments = [command]
        do {
            try process.run()
            process.waitUntilExit()
        } catch {
            return false
        }
        log.notice("pmset \(command, privacy: .public): \(process.terminationStatus)")
        return process.terminationStatus == 0
    }
}
