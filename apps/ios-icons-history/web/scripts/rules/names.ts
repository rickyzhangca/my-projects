// The iPhone archive's display names, where the bundle's own is an internal one or another app's: the
// data build writes each app's into icons.json.
const NAMES: Partial<Record<string, string>> = {
  "com.apple.AutoSettings": "CarPlay Vehicle",
  "com.apple.BluetoothUIService": "Bluetooth",
  "com.apple.CarCamera": "CarPlay Camera",
  "com.apple.CarCharge": "CarPlay Charge",
  "com.apple.CarClimate": "CarPlay Climate",
  "com.apple.CarClosures": "CarPlay Closures",
  "com.apple.CarPlaySettings": "CarPlay Settings",
  "com.apple.CarRadio": "CarPlay Radio",
  "com.apple.CarTirePressure": "CarPlay Tire Pressure",
  "com.apple.CarTrip": "CarPlay Trip",
  "com.apple.ClarityCamera": "Camera (Assistive Access)",
  "com.apple.ClarityPhotos": "Photos (Assistive Access)",
  "com.apple.EventViewService": "Events",
  "com.apple.FCAuthenticationUI": "Family Controls Authentication",
  "com.apple.FaceTimeLinkTrampoline": "FaceTime Links",
  "com.apple.FontInstallViewService": "Font Installer",
  "com.apple.GameTrampoline": "Games Launcher",
  "com.apple.Home.HomeControlService": "Home Control Service",
  "com.apple.Home.HomeUIService": "Home UI Service",
  "com.apple.InCallService": "In-Call Service",
  "com.apple.PassbookUIService": "Wallet UI Service",
  "com.apple.PeopleViewService": "Contacts View Service",
  "com.apple.SharingViewService": "Sharing View Service",
  "com.apple.ShazamEventsApp": "Shazam Events",
  "com.apple.avkit.AVKitRoutingService": "AVKit Routing Service",
  "com.apple.gamecenter.widgets": "Game Center Widgets",
  "com.apple.ios.StoreKitUIService": "StoreKit UI Service",
  "com.apple.uikit.PrintStatus": "Print Status",
};

export const displayName = (id: string, name: string) =>
  NAMES[id] ?? name.replaceAll("\u{A0}", " ");
