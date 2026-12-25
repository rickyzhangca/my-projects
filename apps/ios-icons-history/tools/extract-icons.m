// extract-icons: export the home screen icon of every Apple app under an iOS system root.
//
// usage: extract-icons <systemRoot> <outDir> --ios <version> writes <outDir>/<bundleId>.png and
//                                                            prints one JSON object per app
//        extract-icons --sheet <outDir> < manifest.jsonl     draws <outDir>/sheet.png, all of the
//                                                            home screen's icons, to look over
//
// Strategy per app:
//   * Icon Composer icons (Assets.car has an IconImageStack, iOS 26 on): drawn by this Mac's
//     IconServices at 1024 px in the iPhone's style, in every appearance for a home screen app, and compared with the flat
//     picture Apple keeps beside the layers ("flatDiff").
//   * Everything else: the stored bitmap of the home screen's size, as it is. Up to iOS 6 the corners,
//     gloss and shadow are part of it; from iOS 7 on it is a full square the system rounds ("square").
//   * Calendar until iOS 14: the stored bitmap is an empty page, so the date is drawn on it ("dated").
//
// "home" tells the apps a person sees from the system's own (services, test and message apps).

#import <AppKit/AppKit.h>
#import <dlfcn.h>
#import <objc/message.h>
#import <zlib.h>

#import "calendar-date.h"

#define CALL(ret, ...) ((ret (*)(id, SEL, ##__VA_ARGS__))objc_msgSend)
#define SEL_(x) NSSelectorFromString(@x)

static NSFileManager *gFiles;
static int gMajor;
static int gCalendar;  // the iOS whose way of drawing Calendar's date this one has (calendar-date.h)

// ---- Pictures --------------------------------------------------------------------------------

static BOOL writePNG(CGImageRef img, NSString *path) {
  CGImageDestinationRef d =
      CGImageDestinationCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:path], CFSTR("public.png"), 1, NULL);
  if (!d) return NO;
  CGImageDestinationAddImage(d, img, NULL);
  BOOL ok = CGImageDestinationFinalize(d);
  CFRelease(d);
  return ok;
}

static uint32_t be32(const uint8_t *p) { return (uint32_t)p[0] << 24 | p[1] << 16 | p[2] << 8 | p[3]; }

static int paeth(int a, int b, int c) {
  int p = a + b - c, pa = abs(p - a), pb = abs(p - b), pc = abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

// Xcode's iPhone PNGs ("CgBI"): raw deflate, BGRA, premultiplied. ImageIO reads them, but applies
// the gamma or colour profile a few carry, which shifts their colours; this gives the stored values. NULL
// for any other PNG, or a kind of this one no icon uses.
static CGImageRef readCgBI(NSData *file) {
  const uint8_t *d = file.bytes;
  size_t len = file.length;
  if (len < 24 || memcmp(d + 12, "CgBI", 4)) return NULL;
  NSMutableData *packed = [NSMutableData data];
  size_t w = 0, h = 0;
  for (size_t p = 8; p + 12 <= len;) {
    size_t n = be32(d + p);
    const uint8_t *type = d + p + 4, *body = d + p + 8;
    if (n > len - p - 12) return NULL;
    if (!memcmp(type, "IHDR", 4)) {
      if (n < 13 || body[8] != 8 || body[9] != 6 || body[12]) return NULL;  // 8-bit RGBA, not interlaced
      w = be32(body);
      h = be32(body + 4);
    }
    if (!memcmp(type, "IDAT", 4)) [packed appendBytes:body length:n];
    p += n + 12;
  }
  if (!w || !h || w > 4096 || h > 4096) return NULL;
  size_t row = w * 4;
  NSMutableData *lines = [NSMutableData dataWithLength:h * (row + 1)], *pixels = [NSMutableData dataWithLength:h * row];
  z_stream z = {.next_in = (Bytef *)packed.bytes, .avail_in = (uInt)packed.length,
                .next_out = lines.mutableBytes, .avail_out = (uInt)lines.length};
  if (inflateInit2(&z, -15) != Z_OK) return NULL;
  inflate(&z, Z_FINISH);
  BOOL whole = z.total_out == lines.length;
  inflateEnd(&z);
  if (!whole) return NULL;
  uint8_t *raw = lines.mutableBytes, *out = pixels.mutableBytes;
  for (size_t y = 0; y < h; y++) {
    uint8_t *line = raw + y * (row + 1) + 1, filter = line[-1];
    const uint8_t *above = y ? line - row - 1 : NULL;
    for (size_t i = 0; i < row; i++) {
      int a = i > 3 ? line[i - 4] : 0, b = above ? above[i] : 0, c = above && i > 3 ? above[i - 4] : 0;
      line[i] += filter == 1 ? a : filter == 2 ? b : filter == 3 ? (a + b) / 2 : filter == 4 ? paeth(a, b, c) : 0;
    }
    for (size_t x = 0; x < row; x += 4) {
      int alpha = line[x + 3];
      for (int k = 0; k < 3; k++)
        out[y * row + x + k] = alpha ? MIN(255, (line[x + 2 - k] * 255 + alpha / 2) / alpha) : 0;
      out[y * row + x + 3] = alpha;
    }
  }
  CGColorSpaceRef cs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGDataProviderRef data = CGDataProviderCreateWithCFData((__bridge CFDataRef)pixels);
  CGImageRef img = CGImageCreate(w, h, 8, 32, row, cs, (CGBitmapInfo)kCGImageAlphaLast, data, NULL, NO,
                                 kCGRenderingIntentDefault);
  CGDataProviderRelease(data);
  CGColorSpaceRelease(cs);
  return img;
}

static CGImageRef readPNG(NSString *path) {
  NSData *file = [NSData dataWithContentsOfFile:path];
  if (!file) return NULL;
  CGImageRef img = readCgBI(file);
  if (img) return img;
  CGImageSourceRef s = CGImageSourceCreateWithData((__bridge CFDataRef)file, NULL);
  img = s ? CGImageSourceCreateImageAtIndex(s, 0, NULL) : NULL;
  if (s) CFRelease(s);
  return img;
}

enum { N = 64 };
// The image at N x N on white, RGBA.
static void sample(CGImageRef img, uint8_t *px) {
  CGColorSpaceRef cs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef c = CGBitmapContextCreate(px, N, N, 8, N * 4, cs, (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
  CGContextSetRGBFillColor(c, 1, 1, 1, 1);
  CGContextFillRect(c, CGRectMake(0, 0, N, N));
  CGContextSetInterpolationQuality(c, kCGInterpolationHigh);
  CGContextDrawImage(c, CGRectMake(0, 0, N, N), img);
  CGContextRelease(c);
  CGColorSpaceRelease(cs);
}

// Mean difference (0-255) of two icons, leaving out the outer tenth: the flat picture has a rim there.
static double imageDiff(CGImageRef a, CGImageRef b) {
  uint8_t p[N * N * 4], q[N * N * 4];
  sample(a, p);
  sample(b, q);
  double sum = 0, n = 0;
  for (int y = N / 10; y < N - N / 10; y++)
    for (int x = N / 10; x < N - N / 10; x++)
      for (int k = 0; k < 3; k++, n++) sum += abs(p[(y * N + x) * 4 + k] - q[(y * N + x) * 4 + k]);
  return sum / n;
}

static BOOL isBlank(CGImageRef img) {
  uint8_t p[N * N * 4];
  sample(img, p);
  for (int i = 4; i < N * N * 4; i++)
    if (abs(p[i] - p[i % 4]) > 6) return NO;
  return YES;
}

// Whether the corners are filled in, for the system to round (a few whole icons are a little see-through).
static BOOL isSquare(CGImageRef img) {
  uint8_t px[4] = {0};
  CGColorSpaceRef cs = CGColorSpaceCreateDeviceRGB();
  CGContextRef c = CGBitmapContextCreate(px, 1, 1, 8, 4, cs, (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
  CGContextDrawImage(c, CGRectMake(0, 1.0 - CGImageGetHeight(img), CGImageGetWidth(img), CGImageGetHeight(img)), img);
  CGContextRelease(c);
  CGColorSpaceRelease(cs);
  return px[3] > 128;
}

// ---- Asset catalogs --------------------------------------------------------------------------

static NSArray *catalogInfo(NSString *car) {
  NSTask *t = [NSTask new];
  t.launchPath = @"/usr/bin/assetutil";
  t.arguments = @[ @"-I", car ];
  NSPipe *p = [NSPipe pipe];
  t.standardOutput = p;
  t.standardError = [NSFileHandle fileHandleWithNullDevice];
  @try { [t launch]; } @catch (id e) { return @[]; }
  NSData *data = [p.fileHandleForReading readDataToEndOfFile];
  [t waitUntilExit];
  id json = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
  return [json isKindOfClass:[NSArray class]] ? json : @[];
}

// How good a picture is as the home screen's icon: its sizes on an iPhone first, the largest best,
// then any other (an iPad's, or the small ones of Settings and Spotlight).
static int rank(CGImageRef img) {
  static NSSet *home;
  if (!home) home = [NSSet setWithArray:@[ @57, @59, @60, @114, @118, @120, @180, @1024 ]];
  int w = img ? (int)CGImageGetWidth(img) : -1;
  return [home containsObject:@(w)] ? 10000 + w : w;
}

// Better than the best so far, and an icon's shape (they were 59 x 60, then 118 x 120).
static BOOL better(CGImageRef img, CGImageRef than) {
  return img && labs((long)CGImageGetWidth(img) - (long)CGImageGetHeight(img)) <= 2 && rank(img) > rank(than);
}

// The best icon the catalog holds under these names, in one appearance (nil: the light one). `stray`
// are the widths at which an unmarked picture is the tinted one (see strayTinted).
static CGImageRef catalogIcon(NSString *car, NSArray *names, NSString *appearance, NSSet *stray) {
  BOOL tinted = stray.count && [appearance isEqual:@"ISAppearanceTintable"];
  if (tinted) appearance = nil;
  id catalog = CALL(id, NSURL *, NSError **)([NSClassFromString(@"CUICatalog") alloc], SEL_("initWithURL:error:"),
                                             [NSURL fileURLWithPath:car], NULL);
  static NSSet *light;
  if (!light) light = [NSSet setWithArray:@[ @"UIAppearanceAny", @"UIAppearanceLight", @"NSAppearanceNameSystem" ]];
  CGImageRef best = NULL;
  for (NSString *name in names)
    for (id image in CALL(id, id)(catalog, SEL_("imagesWithName:"), name)) {
      if (![image respondsToSelector:SEL_("image")]) continue;
      NSString *is = [image respondsToSelector:SEL_("appearance")] ? CALL(id)(image, SEL_("appearance")) : nil;
      if (appearance ? ![is isEqual:appearance] : is && ![light containsObject:is]) continue;
      CGImageRef img = CALL(CGImageRef)(image, SEL_("image"));
      if (!img) continue;
      if (!appearance && [stray containsObject:@(CGImageGetWidth(img))] != tinted) continue;
      // Small icons are packed together, and CoreUI hands back the whole sheet: not the icon's size.
      double px = CALL(CGSize)(image, SEL_("size")).width * CALL(double)(image, SEL_("scale"));
      if (fabs(px - CGImageGetWidth(img)) > 1.5 || !better(img, best)) continue;
      CGImageRelease(best);
      best = CGImageRetain(img);
    }
  return best;
}

// iOS 18 beta 1 stored some tinted icons unmarked, as plain images that took the light one's place at
// their size: the widths of those.
static NSSet *strayTinted(NSArray *assets, NSArray *names) {
  NSMutableSet *plain = [NSMutableSet set], *light = [NSMutableSet set];
  BOOL dark = NO;
  for (NSDictionary *a in assets) {
    if (![names containsObject:a[@"Name"] ?: @""]) continue;
    BOOL isIcon = [a[@"AssetType"] isEqual:@"Icon Image"];
    if (isIcon && [a[@"Appearance"] isEqual:@"UIAppearanceDark"]) dark = YES;
    if (a[@"Appearance"] || !a[@"PixelWidth"]) continue;
    if (isIcon) [light addObject:a[@"PixelWidth"]];
    if ([a[@"AssetType"] isEqual:@"Image"]) [plain addObject:a[@"PixelWidth"]];
  }
  [plain minusSet:light];
  return dark ? plain : nil;
}

// ---- Icon Composer ---------------------------------------------------------------------------

typedef struct { NSString *name; long appearance, variant; BOOL tinted; } Look;

// platformStyle 1 is the iPhone's: edge to edge, without the Mac's margin and shadow.
// designGeneration 1 is the glass of the 26 releases, lit at 45 degrees; 2 is that of 27.
static CGImageRef renderIcon(NSString *app, Look look, int px, long glass) {
  id icon = CALL(id, NSURL *)([NSClassFromString(@"ISBundleIcon") alloc], SEL_("initWithBundleURL:"),
                              [NSURL fileURLWithPath:app]);
  id d = CALL(id, CGSize, double)([NSClassFromString(@"ISImageDescriptor") alloc], SEL_("initWithSize:scale:"),
                                  CGSizeMake(px / 2, px / 2), 2);
  if (!icon || !d) return NULL;
  [d setValue:@YES forKey:@"ignoreCache"];
  CALL(void, long)(d, SEL_("setPlatformStyle:"), 1);
  CALL(void, long)(d, SEL_("setDesignGeneration:"), glass);
  CALL(void, long)(d, SEL_("setAppearance:"), look.appearance);
  CALL(void, long)(d, SEL_("setAppearanceVariant:"), look.variant);
  if (look.tinted)  // the system's blue, #007AFF
    CALL(void, id)(d, SEL_("setTintColor:"),
                   CALL(id, double, double, double, double)([NSClassFromString(@"IFColor") alloc],
                       SEL_("initWithRed:green:blue:alpha:"), 0.0, 122 / 255.0, 1.0, 1.0));
  id image = CALL(id, id)(icon, SEL_("prepareImageForDescriptor:"), d);
  CGImageRef img = [image respondsToSelector:SEL_("CGImage")] ? CALL(CGImageRef)(image, SEL_("CGImage")) : NULL;
  return img ? CGImageRetain(img) : NULL;
}

// ---- Apps ------------------------------------------------------------------------------------

static id kind(id value, Class c) { return [value isKindOfClass:c] ? value : nil; }

// "Icon@2x~iphone.png" -> "icon": what an Info.plist calls the file, give or take its case.
static NSString *bareName(NSString *file) {
  NSString *n = [file.pathExtension isEqual:@"png"] ? file.stringByDeletingPathExtension : file;
  for (NSString *end in @[ @"~iphone", @"@2x", @"@3x" ])
    if ([n hasSuffix:end]) n = [n substringToIndex:n.length - end.length];
  return n.lowercaseString;
}

// A picture too tall for an icon, without the all but clear rows above and below it (the iPod's in
// iPhone OS 3 beta 2 is 59 x 66).
static CGImageRef trimmed(CGImageRef img) {
  size_t w = CGImageGetWidth(img), h = CGImageGetHeight(img);
  if (h <= w + 2) return CGImageRetain(img);
  uint8_t *alpha = calloc(w * h, 1);
  CGContextRef c = CGBitmapContextCreate(alpha, w, h, 8, w, NULL, (CGBitmapInfo)kCGImageAlphaOnly);
  CGContextDrawImage(c, CGRectMake(0, 0, w, h), img);
  CGContextRelease(c);
  size_t top = h, end = 0;
  for (size_t i = 0; i < w * h; i++) {
    if (alpha[i] < 8) continue;
    top = MIN(top, i / w);
    end = i / w + 1;
  }
  free(alpha);
  return end > top ? CGImageCreateWithImageInRect(img, CGRectMake(0, top, w, end - top)) : CGImageRetain(img);
}

static CGImageRef looseIcon(NSString *app, NSArray *names, NSString **file) {
  NSMutableSet *wanted = [NSMutableSet set];
  for (NSString *n in names) [wanted addObject:bareName(n)];
  CGImageRef best = NULL;
  for (NSString *f in [[gFiles contentsOfDirectoryAtPath:app error:nil] sortedArrayUsingSelector:@selector(compare:)]) {
    if (![f.pathExtension isEqual:@"png"] || ![wanted containsObject:bareName(f)]) continue;
    CGImageRef whole = readPNG([app stringByAppendingPathComponent:f]);
    if (!whole) continue;
    CGImageRef img = trimmed(whole);
    CGImageRelease(whole);
    if (better(img, best)) {
      CGImageRelease(best);
      best = CGImageRetain(img);
      *file = f;
    }
    CGImageRelease(img);
  }
  return best;
}

static NSString *englishName(NSString *app, NSDictionary *info) {
  NSString *(^path)(NSString *) = ^(NSString *f) { return [app stringByAppendingPathComponent:f]; };
  NSDictionary *table = [NSDictionary dictionaryWithContentsOfFile:path(@"InfoPlist.loctable")][@"en"];
  // The name to display, from anywhere, before the bundle's own.
  NSArray *sources = @[ table ?: @{}, [NSDictionary dictionaryWithContentsOfFile:path(@"en.lproj/InfoPlist.strings")] ?: @{},
                             [NSDictionary dictionaryWithContentsOfFile:path(@"English.lproj/InfoPlist.strings")] ?: @{}, info ];
  for (NSString *key in @[ @"CFBundleDisplayName", @"CFBundleName" ])
    for (NSDictionary *d in sources)
      if ([kind(d[key], NSString.class) length]) return d[key];
  return app.lastPathComponent.stringByDeletingPathExtension;
}

static BOOL onHomeScreen(NSString *path, NSDictionary *info) {
  if ([path hasPrefix:@"/System/"]) return NO;
  NSString *tags = [info[@"SBAppTags"] description];
  if ([tags containsString:@"hidden"] || [tags containsString:@"SBInternalAppTag"]) return NO;
  if ([info[@"LSApplicationLaunchProhibited"] boolValue]) return NO;  // stickers and other message apps
  static NSSet *internal;
  if (!internal) internal = [NSSet setWithArray:@[
    @"com.apple.webapp", @"com.apple.webapp1",      // what a web page saved to the home screen runs in
    @"com.apple.DemoApp", @"com.apple.fieldtest",   // not yet tagged as hidden in iPhone OS 1
    @"com.apple.dt.XcodePreviews",                  // while an app is being developed on the phone
    @"com.apple.NanoUniverse.AegirProxyApp",        // the Astronomy wallpaper, untagged since iOS 27
    @"com.apple.FTMInternal", @"com.apple.PreviewShell", @"com.apple.sidecar",
  ]];
  NSString *bid = info[@"CFBundleIdentifier"];
  // iOS 27's wallpapers are apps of their own, most without an icon.
  return ![bid containsString:@"Poster"] && ![internal containsObject:bid];
}

static void emit(NSDictionary *record) {
  NSData *json = [NSJSONSerialization dataWithJSONObject:record
                                                 options:NSJSONWritingSortedKeys | NSJSONWritingWithoutEscapingSlashes error:nil];
  printf("%s\n", [[NSString alloc] initWithData:json encoding:NSUTF8StringEncoding].UTF8String);
}

static void save(CGImageRef img, NSMutableDictionary *record, NSString *out) {
  NSString *file = [record[@"bundleId"] stringByAppendingPathExtension:@"png"];
  for (int i = 2; [gFiles fileExistsAtPath:[out stringByAppendingPathComponent:file]]; i++)
    file = [NSString stringWithFormat:@"%@~%d.png", record[@"bundleId"], i];
  if (!writePNG(img, [out stringByAppendingPathComponent:file])) return;
  record[@"icon"] = file;
  record[@"px"] = @(CGImageGetWidth(img));
  if (isBlank(img)) record[@"blank"] = @YES;
  if (isSquare(img)) record[@"square"] = @YES;
}

static void saveVariant(CGImageRef img, NSString *look, NSMutableDictionary *record, NSString *out) {
  NSString *file = [NSString stringWithFormat:@"%@@%@.png", [record[@"icon"] stringByDeletingPathExtension], look];
  if (!img || !writePNG(img, [out stringByAppendingPathComponent:file])) return;
  NSMutableDictionary *all = [record[@"variants"] ?: @{} mutableCopy];
  all[look] = file;
  record[@"variants"] = all;
}

// What iOS 18 puts under a dark or tinted icon that has no ground of its own: #313131 to #141414, as
// the opaque ones have it drawn in. The tint is left out: a tinted icon stays grey.
static CGImageRef onDark(CGImageRef img) {
  if (!img) return NULL;
  size_t w = CGImageGetWidth(img), h = CGImageGetHeight(img);
  CGColorSpaceRef cs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef c = CGBitmapContextCreate(NULL, w, h, 8, 0, cs, (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
  const CGFloat ends[] = {49 / 255.0, 49 / 255.0, 49 / 255.0, 1, 20 / 255.0, 20 / 255.0, 20 / 255.0, 1};
  CGGradientRef ground = CGGradientCreateWithColorComponents(cs, ends, NULL, 2);
  CGContextDrawLinearGradient(c, ground, CGPointMake(0, h), CGPointZero, 0);
  CGContextDrawImage(c, CGRectMake(0, 0, w, h), img);
  CGImageRef out = CGBitmapContextCreateImage(c);
  CGGradientRelease(ground);
  CGContextRelease(c);
  CGColorSpaceRelease(cs);
  return out;
}

// One bundle, two icons: Photos and Camera until iOS 4, as "roles". The iPod's bundle also holds the
// Music and Videos an iPod touch showed in its place; an iPhone had only this one.
static BOOL exportRoles(NSString *app, NSDictionary *record, NSString *out) {
  NSDictionary *roles = @{ @"Photos" : @[ @"Photos", record[@"bundleId"] ], @"Camera" : @[ @"Camera", @"com.apple.camera" ],
                           @"MediaPlayer" : @[ @"iPod", record[@"bundleId"] ], @"FaceTime" : @[ @"FaceTime", record[@"bundleId"] ] };
  BOOL any = NO;
  for (NSString *role in [roles.allKeys sortedArrayUsingSelector:@selector(compare:)]) {
    NSString *file = nil;
    CGImageRef img = looseIcon(app, @[ [@"icon-" stringByAppendingString:role] ], &file);
    if (!img) continue;
    NSMutableDictionary *r = [record mutableCopy];
    r[@"role"] = role;
    r[@"name"] = roles[role][0];
    r[@"bundleId"] = roles[role][1];
    r[@"source"] = file;
    save(img, r, out);
    CGImageRelease(img);
    emit(r);
    any = YES;
  }
  return any;
}

static void processApp(NSString *app, NSString *root, NSString *out) {
  NSDictionary *info = [NSDictionary dictionaryWithContentsOfFile:[app stringByAppendingPathComponent:@"Info.plist"]];
  NSString *bid = kind(info[@"CFBundleIdentifier"], NSString.class);
  if (![bid hasPrefix:@"com.apple."]) return;
  NSString *path = [app substringFromIndex:root.length];
  NSMutableDictionary *record = [@{
    @"bundleId" : bid, @"path" : path, @"name" : englishName(app, info), @"icon" : NSNull.null,
    @"version" : kind(info[@"CFBundleShortVersionString"], NSString.class) ?: @"", @"home" : @(onHomeScreen(path, info)),
  } mutableCopy];

  // Shown or not as the app itself decides (Phone where there is one, Feedback Assistant in betas).
  if ([info[@"SBIconVisibilitySetByAppPreference"] boolValue]) record[@"optional"] = @YES;

  // Where the icon is named changed four times; before any of it, the file was just icon.png.
  NSDictionary *primary = kind(kind(info[@"CFBundleIcons"], NSDictionary.class)[@"CFBundlePrimaryIcon"], NSDictionary.class);
  NSString *asset = kind(primary[@"CFBundleIconName"] ?: info[@"CFBundleIconName"], NSString.class);
  NSArray *files = kind(primary[@"CFBundleIconFiles"] ?: info[@"CFBundleIconFiles"], NSArray.class);
  if (!files && kind(info[@"CFBundleIconFile"], NSString.class)) files = @[ info[@"CFBundleIconFile"] ];
  if (!files.count && !asset) files = @[ @"icon" ];

  NSString *car = [app stringByAppendingPathComponent:@"Assets.car"];
  NSMutableArray *names = [NSMutableArray array];
  if (asset) [names addObject:asset];
  for (NSString *f in files) [names addObject:[f.pathExtension isEqual:@"png"] ? f.stringByDeletingPathExtension : f];
  BOOL layered = NO;
  NSSet *stray = nil;
  NSMutableSet *looks = [NSMutableSet set];
  if ([gFiles fileExistsAtPath:car]) {
    NSArray *assets = catalogInfo(car);
    // Asked for a name it lacks, CoreUI can hand back a sheet of small pictures (Bluetooth in iOS 18).
    NSArray *held = [assets valueForKey:@"Name"];
    if (assets.count) [names filterUsingPredicate:[NSPredicate predicateWithFormat:@"SELF IN %@", held]];
    stray = strayTinted(assets, names);
    if (stray.count) [looks addObject:@"ISAppearanceTintable"];
    for (NSDictionary *a in assets) {
      if (![names containsObject:a[@"Name"] ?: @""]) continue;
      if ([a[@"AssetType"] isEqual:@"IconImageStack"]) layered = YES;
      if ([a[@"AssetType"] isEqual:@"Icon Image"] && a[@"Appearance"]) [looks addObject:a[@"Appearance"]];
    }
  } else {
    car = nil;
  }

  NSString *file = nil;
  CGImageRef flat = car ? catalogIcon(car, names, nil, stray) : NULL;
  if (layered) {
    const Look all[] = {{@"dark", 1, 0, NO}, {@"clear-light", 0, 3, NO}, {@"clear-dark", 1, 3, NO},
                        {@"tinted-light", 0, 2, YES}, {@"tinted-dark", 1, 2, YES}};
    const Look plain = {@"light", 0, 0, NO};
    long glass = gMajor == 26 ? 1 : 2;
    CGImageRef img = renderIcon(app, plain, 1024, glass);
    if (img) {
      save(img, record, out);
      record[@"source"] = @"iconservices";
      if (flat) {
        // Apple's flat pictures are of the first glass, in iOS 27 too.
        CGImageRef like = glass == 1 ? CGImageRetain(img) : renderIcon(app, plain, 1024, 1);
        if (like) record[@"flatDiff"] = @(round(imageDiff(like, flat) * 10) / 10);
        CGImageRelease(like);
      }
      for (size_t i = 0; [record[@"home"] boolValue] && i < sizeof all / sizeof *all; i++) {
        CGImageRef v = renderIcon(app, all[i], 1024, glass);
        saveVariant(v, all[i].name, record, out);
        CGImageRelease(v);
      }
      CGImageRelease(img);
    }
  } else {
    CGImageRef loose = looseIcon(app, files ?: @[], &file);
    BOOL useLoose = loose && rank(loose) >= rank(flat);
    if (useLoose || flat) {
      if (gCalendar < 15 && [bid isEqual:@"com.apple.mobilecal"]) {
        CGImageRef dated = withDate(useLoose ? loose : flat, gCalendar);
        save(dated, record, out);
        CGImageRelease(dated);
        record[@"dated"] = @YES;
      } else {
        save(useLoose ? loose : flat, record, out);
      }
      record[@"source"] = useLoose ? file : @"assets.car";
      // iOS 18's dark and tinted icons, before they were layers.
      NSDictionary *stored = @{ @"UIAppearanceDark" : @"dark", @"ISAppearanceTintable" : @"tinted" };
      for (NSString *look in stored) {
        if (![looks containsObject:look]) continue;
        CGImageRef v = catalogIcon(car, names, look, stray);
        CGImageRef grounded = onDark(v);
        saveVariant(grounded, stored[look], record, out);
        CGImageRelease(grounded);
        CGImageRelease(v);
      }
    } else if (exportRoles(app, record, out)) {
      return;
    }
    CGImageRelease(loose);
  }
  CGImageRelease(flat);
  emit(record);
}

// ---- Contact sheet ---------------------------------------------------------------------------

static int drawSheet(NSString *out) {
  NSString *manifest = [[NSString alloc] initWithData:[NSFileHandle.fileHandleWithStandardInput readDataToEndOfFile]
                                             encoding:NSUTF8StringEncoding];
  NSMutableArray *files = [NSMutableArray array];
  for (NSString *line in [manifest componentsSeparatedByString:@"\n"]) {
    NSDictionary *r = line.length ? [NSJSONSerialization JSONObjectWithData:[line dataUsingEncoding:NSUTF8StringEncoding]
                                                                    options:0 error:nil] : nil;
    if ([r[@"home"] boolValue] && kind(r[@"icon"], NSString.class)) [files addObject:r[@"icon"]];
  }
  enum { COLS = 10, CELL = 130, SIZE = 120 };
  int rows = MAX(1, ((int)files.count + COLS - 1) / COLS);
  CGColorSpaceRef cs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef c = CGBitmapContextCreate(NULL, COLS * CELL, rows * CELL, 8, 0, cs, (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
  CGContextSetRGBFillColor(c, 0.6, 0.6, 0.6, 1);
  CGContextFillRect(c, CGRectMake(0, 0, COLS * CELL, rows * CELL));
  CGContextSetInterpolationQuality(c, kCGInterpolationHigh);
  for (int i = 0; i < (int)files.count; i++) {
    CGImageRef img = readPNG([out stringByAppendingPathComponent:files[i]]);
    if (img) CGContextDrawImage(c, CGRectMake(i % COLS * CELL + 5, (rows - 1 - i / COLS) * CELL + 5, SIZE, SIZE), img);
    CGImageRelease(img);
  }
  CGImageRef sheet = CGBitmapContextCreateImage(c);
  BOOL ok = writePNG(sheet, [out stringByAppendingPathComponent:@"sheet.png"]);
  CGImageRelease(sheet);
  CGContextRelease(c);
  CGColorSpaceRelease(cs);
  return ok ? 0 : 1;
}

int main(int argc, const char **argv) {
  @autoreleasepool {
    gFiles = NSFileManager.defaultManager;
    if (argc == 3 && !strcmp(argv[1], "--sheet")) return drawSheet(@(argv[2]));
    if (argc != 5 || strcmp(argv[3], "--ios")) {
      fprintf(stderr, "usage: extract-icons <systemRoot> <outDir> --ios <version>\n       extract-icons --sheet <outDir> < manifest.jsonl\n");
      return 1;
    }
    gMajor = atoi(argv[4]);
    gCalendar = !strcmp(argv[4], "14.0-beta1") ? 13 : gMajor;
    dlopen("/System/Library/PrivateFrameworks/CoreUI.framework/CoreUI", RTLD_NOW);
    dlopen("/System/Library/PrivateFrameworks/IconServices.framework/IconServices", RTLD_NOW);
    [NSApplication sharedApplication];
    NSString *root = [@(argv[1]) stringByStandardizingPath], *out = @(argv[2]);
    for (NSString *folder in @[ @"Applications", @"private/var/staged_system_apps", @"System/Library/CoreServices" ]) {
      NSString *dir = [root stringByAppendingPathComponent:folder];
      for (NSString *name in [[gFiles contentsOfDirectoryAtPath:dir error:nil] sortedArrayUsingSelector:@selector(compare:)])
        if ([name.pathExtension isEqual:@"app"]) @autoreleasepool { processApp([dir stringByAppendingPathComponent:name], root, out); }
    }
  }
  return 0;
}
