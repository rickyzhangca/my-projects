# Stay Awake

A menu bar app for the Mac mini. It needs only the Command Line Tools.

- **Keep Awake** (on by default): the Mac never idles to sleep, with or without a display. The displays still turn off on their own.
- **Turn Off Displays**: everything keeps running. Any key or mouse movement lights them again.
- **Sleep**: sleeps now, Keep Awake or not.
- **Open at Login**.

`./build.sh` builds `dist/Stay Awake.app`; `./build.sh --install` also puts it in `~/Applications` and opens it.

## Never stuck on a black screen

- Displays are turned off only by the system's own display sleep (`pmset displaysleepnow`). Do not block input, dim to black or disconnect a display here: those can outlive the app.
- A display plugged in while the displays sleep is woken, once per user input, so a flaky link cannot light the room all night.

## Logs

`log show --last 1h --predicate 'subsystem == "local.stay-awake"'`
