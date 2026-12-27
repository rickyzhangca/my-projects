// extract-icons: export the highest-fidelity app icon for every .app under a macOS system root.
//
// usage: extract-icons <systemRoot> <outDir> [--macos <major> [--skip <file>]]
//   <major> is the release the root holds (11, 12, ...); <file> lists apps to leave out, by path
//
// Strategy per app:
//   * Icon Composer icons (Assets.car has an IconImageStack, macOS 26+): rendered by IconServices
//     at 2048 px, because they are vector layers plus glass effects drawn at runtime.
//   * Everything else: the largest stored bitmap, from the .icns or the Assets.car "Icon Image"
//     renditions, written out as-is (never re-rendered, so the modern OS cannot add a squircle plate).
//     Only iPad-format icons get the tile the system draws them on: on macOS 11-15 see tiledIcon,
//     and from 26 on IconServices renders them as it does Icon Composer's.
// Writes <outDir>/<bundleId>.png and prints one JSON object per app to stdout.

#import <AppKit/AppKit.h>
#import <dlfcn.h>
#import <mach-o/fat.h>
#import <mach-o/loader.h>
#import <objc/message.h>
#import <sys/stat.h>

static NSString *gRoot;
static int gMajor;  // the release the root holds (11, 12, ...), 0 when not given
static BOOL gOldGlass;  // have macOS 27 or later draw in macOS 26's glass (see renderISIcon)
static int gFailed;  // apps whose icon could not be had faithfully (the exit status says so)

static BOOL writePNG(CGImageRef img, NSString *path) {
  NSURL *url = [NSURL fileURLWithPath:path];
  CGImageDestinationRef d = CGImageDestinationCreateWithURL((__bridge CFURLRef)url, CFSTR("public.png"), 1, NULL);
  if (!d) return NO;
  CGImageDestinationAddImage(d, img, NULL);
  BOOL ok = CGImageDestinationFinalize(d);
  CFRelease(d);
  return ok;
}

static NSArray *assetutilInfo(NSString *car) {
  // Asked several times per app: keep the last catalog's answer.
  static NSString *lastCar; static NSArray *lastInfo;
  if (lastCar && [lastCar isEqualToString:car]) return lastInfo;
  NSTask *t = [NSTask new];
  t.launchPath = @"/usr/bin/assetutil";
  t.arguments = @[ @"-I", car ];
  NSPipe *p = [NSPipe pipe];
  t.standardOutput = p;
  t.standardError = [NSFileHandle fileHandleWithNullDevice];
  @try { [t launch]; } @catch (id e) { return nil; }
  NSData *data = [p.fileHandleForReading readDataToEndOfFile];
  [t waitUntilExit];
  id json = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
  lastCar = [car copy];
  lastInfo = [json isKindOfClass:[NSArray class]] ? json : nil;
  return lastInfo;
}

// Largest "Icon Image" rendition for name in the catalog (Aqua / no appearance only).
static CGImageRef largestCarImageFor(NSString *car, NSString *name, NSString *wantAppearance, int *outPx);
static long gIdiom;  // what the last image largestCarImageFor returned is for: 0 any, 1 iPhone, 2 iPad, 6 the App Store
static CGImageRef largestCarImage(NSString *car, NSString *name, int *outPx) {
  return largestCarImageFor(car, name, nil, outPx);
}

// Appearances other than the light/default one that hold "Icon Image" renditions for name.
static NSArray<NSString *> *carOtherAppearances(NSString *car, NSString *name);

static CGImageRef largestCarImageFor(NSString *car, NSString *name, NSString *wantAppearance, int *outPx) {
  *outPx = 0;
  Class Cat = NSClassFromString(@"CUICatalog");
  if (!Cat) return NULL;
  // Only an icon the catalog really holds under that name. Asked for a name it lacks, CoreUI can
  // answer with something else: macOS 26's DiskImageMounter names "AppIcon" but ships only a "dmg"
  // document icon and packed atlases, and got a 166x132 atlas sheet. LaunchServices shows such an
  // app with the generic icon, so it has no icon of its own.
  BOOL held = NO;
  for (NSDictionary *a in assetutilInfo(car))
    if ([a[@"Name"] isEqual:name] && [a[@"AssetType"] hasPrefix:@"Icon"]) { held = YES; break; }
  if (!held) return NULL;
  NSError *err = nil;
  id cat = ((id (*)(id, SEL, NSURL *, NSError **))objc_msgSend)([Cat alloc], NSSelectorFromString(@"initWithURL:error:"),
                                                               [NSURL fileURLWithPath:car], &err);
  if (!cat) return NULL;
  NSArray *imgs = ((id (*)(id, SEL, id))objc_msgSend)(cat, NSSelectorFromString(@"imagesWithName:"), name);
  CGImageRef best = NULL; int bestPx = 0;
  gIdiom = 0;
  for (id ni in imgs) {
    if (![ni respondsToSelector:NSSelectorFromString(@"image")]) continue;
    if ([ni respondsToSelector:NSSelectorFromString(@"appearance")]) {
      NSString *ap = ((id (*)(id, SEL))objc_msgSend)(ni, NSSelectorFromString(@"appearance"));
      // Light/default appearance only. Catalogs name it differently: NSAppearanceNameAqua or
      // NSAppearanceNameSystem, or UIAppearanceAny in catalogs built the iOS way (Sonoma's Messages).
      static NSSet *light;
      if (!light) light = [NSSet setWithArray:@[ @"NSAppearanceNameAqua", @"NSAppearanceNameSystem", @"UIAppearanceAny", @"NSAppearanceNameAny" ]];
      if (wantAppearance ? ![ap isEqualToString:wantAppearance] : (ap.length && ![light containsObject:ap])) continue;
    }
    if ([ni respondsToSelector:NSSelectorFromString(@"name")]) {
      NSString *n = ((id (*)(id, SEL))objc_msgSend)(ni, NSSelectorFromString(@"name"));
      if ([n isKindOfClass:[NSString class]] && ![n isEqualToString:name]) continue;
    }
    // From macOS 12 an icon can come mirrored for right-to-left languages too (Contacts, Stickies):
    // direction 4 is that one, 5 the usual one.
    if ([ni respondsToSelector:NSSelectorFromString(@"layoutDirection")] &&
        ((long (*)(id, SEL))objc_msgSend)(ni, NSSelectorFromString(@"layoutDirection")) == 4) continue;
    CGImageRef im = ((CGImageRef (*)(id, SEL))objc_msgSend)(ni, NSSelectorFromString(@"image"));
    if (!im) continue;
    int px = (int)CGImageGetWidth(im);
    if ((size_t)px != CGImageGetHeight(im)) continue;  // app icons are square; atlases are not
    // A Catalyst app can hold the iPad's icon and the App Store's square one beside the Mac's: the
    // Mac's wins whatever its size (Podcasts and Find My in 10.15's first betas).
    long idiom = [ni respondsToSelector:NSSelectorFromString(@"idiom")] ? ((long (*)(id, SEL))objc_msgSend)(ni, NSSelectorFromString(@"idiom")) : 0;
    if (!best || (!idiom && gIdiom) || (!idiom == !gIdiom && px > bestPx)) {
      if (best) CGImageRelease(best);
      best = CGImageRetain(im); bestPx = px; gIdiom = idiom;
    }
  }
  *outPx = bestPx;
  return best;
}

static NSArray<NSString *> *carOtherAppearances(NSString *car, NSString *name) {
  NSMutableOrderedSet *out = [NSMutableOrderedSet orderedSet];
  NSSet *light = [NSSet setWithArray:@[ @"NSAppearanceNameAqua", @"NSAppearanceNameSystem", @"UIAppearanceAny", @"NSAppearanceNameAny" ]];
  id cat = ((id (*)(id, SEL, NSURL *, NSError **))objc_msgSend)([NSClassFromString(@"CUICatalog") alloc],
      NSSelectorFromString(@"initWithURL:error:"), [NSURL fileURLWithPath:car], nil);
  for (id ni in ((id (*)(id, SEL, id))objc_msgSend)(cat, NSSelectorFromString(@"imagesWithName:"), name)) {
    if (![ni respondsToSelector:NSSelectorFromString(@"image")] || ![ni respondsToSelector:NSSelectorFromString(@"appearance")]) continue;
    NSString *ap = ((id (*)(id, SEL))objc_msgSend)(ni, NSSelectorFromString(@"appearance"));
    if (ap.length && ![light containsObject:ap]) [out addObject:ap];
  }
  return out.array;
}

// Share of the visible pixels that are black (what ImageIO returns for a classic icon it misreads).
static double blackShare(CGImageRef img) {
  size_t w = 64, h = 64;
  NSMutableData *buf = [NSMutableData dataWithLength:w * h * 4];
  CGColorSpaceRef cs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef c = CGBitmapContextCreate(buf.mutableBytes, w, h, 8, w * 4, cs, kCGImageAlphaPremultipliedLast);
  CGContextDrawImage(c, CGRectMake(0, 0, w, h), img);
  CGContextRelease(c); CGColorSpaceRelease(cs);
  const uint8_t *p = buf.bytes; size_t seen = 0, black = 0;
  for (size_t i = 0; i < w * h * 4; i += 4)
    if (p[i + 3] > 40) { seen++; if (p[i] < 20 && p[i + 1] < 20 && p[i + 2] < 20) black++; }
  return seen ? (double)black / seen : 0;
}

// A classic (pre-10.5) RGB icon decoded by hand: the PackBits-style channel runs of is32/il32/
// ih32/it32 and the 8-bit mask beside it. ImageIO reads some of these as solid black (PEFViewer in
// the 10.0-10.3 developer tools), keeping only the mask's silhouette.
static CGImageRef classicIcnsImage(NSString *icns, int px) {
  NSData *data = [NSData dataWithContentsOfFile:icns];
  const uint8_t *b = data.bytes; size_t len = data.length;
  if (len < 8 || memcmp(b, "icns", 4)) return NULL;
  const char *rgbType = px == 16 ? "is32" : px == 32 ? "il32" : px == 48 ? "ih32" : px == 128 ? "it32" : NULL;
  const char *maskType = px == 16 ? "s8mk" : px == 32 ? "l8mk" : px == 48 ? "h8mk" : px == 128 ? "t8mk" : NULL;
  if (!rgbType) return NULL;
  const uint8_t *rgb = NULL, *mask = NULL; size_t rgbLen = 0, maskLen = 0;
  for (size_t i = 8; i + 8 <= len;) {
    uint32_t n = (uint32_t)b[i + 4] << 24 | (uint32_t)b[i + 5] << 16 | (uint32_t)b[i + 6] << 8 | b[i + 7];
    if (n < 8 || i + n > len) break;
    if (!memcmp(b + i, rgbType, 4)) { rgb = b + i + 8; rgbLen = n - 8; }
    if (!memcmp(b + i, maskType, 4)) { mask = b + i + 8; maskLen = n - 8; }
    i += n;
  }
  size_t count = (size_t)px * px;
  if (!rgb || !mask || maskLen < count) return NULL;
  if (px == 128 && rgbLen >= 4) { rgb += 4; rgbLen -= 4; }  // it32 starts with four zero bytes
  NSMutableData *planes = [NSMutableData dataWithLength:count * 3];
  uint8_t *out = planes.mutableBytes; size_t o = 0, j = 0;
  if (rgbLen == count * 3) memcpy(out, rgb, count * 3), o = count * 3;  // stored uncompressed
  while (o < count * 3 && j < rgbLen) {
    uint8_t c = rgb[j++];
    if (c < 128) { size_t k = c + 1; if (j + k > rgbLen) break; for (size_t m = 0; m < k && o < count * 3; m++) out[o++] = rgb[j + m]; j += k; }
    else { if (j >= rgbLen) break; size_t k = c - 125; for (size_t m = 0; m < k && o < count * 3; m++) out[o++] = rgb[j]; j++; }
  }
  if (o < count * 3) return NULL;
  NSMutableData *px4 = [NSMutableData dataWithLength:count * 4];
  uint8_t *q = px4.mutableBytes;
  for (size_t i = 0; i < count; i++) {
    q[i * 4] = out[i]; q[i * 4 + 1] = out[count + i]; q[i * 4 + 2] = out[2 * count + i]; q[i * 4 + 3] = mask[i];
  }
  CGColorSpaceRef cs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGDataProviderRef dp = CGDataProviderCreateWithCFData((__bridge CFDataRef)px4);
  CGImageRef im = CGImageCreate(px, px, 8, 32, px * 4, cs, kCGImageAlphaLast | kCGBitmapByteOrderDefault, dp, NULL, NO,
                                kCGRenderingIntentDefault);
  CGDataProviderRelease(dp); CGColorSpaceRelease(cs);
  return im;
}

static CGImageRef largestIcnsImage(NSString *icns, int *outPx) {
  CGImageSourceRef src = CGImageSourceCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:icns], NULL);
  if (!src) return NULL;
  CGImageRef best = NULL; int bestPx = 0;
  size_t n = CGImageSourceGetCount(src);
  for (size_t i = 0; i < n; i++) {
    CGImageRef im = CGImageSourceCreateImageAtIndex(src, i, NULL);
    if (!im) continue;
    int px = (int)CGImageGetWidth(im);
    if (px > bestPx) { if (best) CGImageRelease(best); best = im; bestPx = px; } else CGImageRelease(im);
  }
  CFRelease(src);
  // A classic-format icon that came out (nearly) all black: decode it by hand, and keep that if it
  // has the colours ImageIO lost.
  if (best && bestPx <= 128 && blackShare(best) > 0.97) {
    CGImageRef own = classicIcnsImage(icns, bestPx);
    if (own && blackShare(own) < 0.9) { CGImageRelease(best); best = own; }
    else if (own) CGImageRelease(own);
  }
  *outPx = bestPx;
  return best;
}

static CGImageRef renderWorkspaceIcon(NSString *app, int px) {
  NSImage *icon = [[NSWorkspace sharedWorkspace] iconForFile:app];
  NSBitmapImageRep *rep = [[NSBitmapImageRep alloc] initWithBitmapDataPlanes:NULL pixelsWide:px pixelsHigh:px
      bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO colorSpaceName:NSCalibratedRGBColorSpace bytesPerRow:0 bitsPerPixel:0];
  // Drawn in sRGB: by way of calibrated RGB, which is narrower, Music's red came out orange.
  rep = [rep bitmapImageRepByRetaggingWithColorSpace:NSColorSpace.sRGBColorSpace];
  rep.size = NSMakeSize(px, px);
  [NSGraphicsContext saveGraphicsState];
  NSGraphicsContext.currentContext = [NSGraphicsContext graphicsContextWithBitmapImageRep:rep];
  NSGraphicsContext.currentContext.imageInterpolation = NSImageInterpolationHigh;
  [icon drawInRect:NSMakeRect(0, 0, px, px) fromRect:NSZeroRect operation:NSCompositingOperationCopy fraction:1];
  [NSGraphicsContext restoreGraphicsState];
  return CGImageRetain(rep.CGImage);
}

// The image at another size, its values as they are: read as sRGB and drawn in it, nothing is converted.
static CGImageRef scaled(CGImageRef img, int px) {
  CGColorSpaceRef cs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGImageRef same = CGImageCreateCopyWithColorSpace(img, cs);
  CGContextRef c = CGBitmapContextCreate(NULL, px, px, 8, 0, cs, (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
  CGColorSpaceRelease(cs);
  CGImageRef out = NULL;
  if (same && c) {
    CGContextSetInterpolationQuality(c, kCGInterpolationHigh);
    CGContextDrawImage(c, CGRectMake(0, 0, px, px), same);
    out = CGBitmapContextCreateImage(c);
  }
  if (same) CGImageRelease(same);
  if (c) CGContextRelease(c);
  return out;
}

// Mean absolute RGBA difference (0-255) of two images drawn at 64x64, over the central half
// (16..48 on both axes), where LaunchServices puts its "can't open" badge.
// ---- Appearance variants -------------------------------------------------------------------
// Icon Composer icons carry light, dark and "tintable" layer stacks; IconServices renders them in
// every style macOS offers. ISImageDescriptor's appearance is 0 light / 1 dark, and its
// appearanceVariant (found by experiment, names are ours): 0 default, 1 an alternative dark look,
// 2 tinted (uses the tint colour), 3 clear, 4 a subtly different default. Values above 4 repeat 1.
// From macOS 27 on its designGeneration picks the glass: 1 is macOS 26's, lit at 45 degrees, 2 is 27's.
typedef struct { const char *name; long appearance, variant; BOOL tinted; } Variant;
static const Variant kVariants[] = {
  {"dark", 1, 0, NO},          {"clear-light", 0, 3, NO},  {"clear-dark", 1, 3, NO},
  {"tinted-light", 0, 2, YES}, {"tinted-dark", 1, 2, YES}, {"dark-v1", 1, 1, NO},
  {"light-v4", 0, 4, NO},      {"dark-v4", 1, 4, NO},
};

static CGImageRef renderISIcon(NSString *app, long appearance, long variant, BOOL tinted, int px) {
  static dispatch_once_t once;
  dispatch_once(&once, ^{ dlopen("/System/Library/PrivateFrameworks/IconServices.framework/IconServices", RTLD_NOW); });
  id icon = ((id (*)(id, SEL, id))objc_msgSend)([NSClassFromString(@"ISBundleIcon") alloc],
                                                NSSelectorFromString(@"initWithBundleURL:"), [NSURL fileURLWithPath:app]);
  id d = ((id (*)(id, SEL, CGSize, double))objc_msgSend)([NSClassFromString(@"ISImageDescriptor") alloc],
                                                         NSSelectorFromString(@"initWithSize:scale:"), CGSizeMake(px / 2, px / 2), 2);
  if (!icon || !d) return NULL;
  ((void (*)(id, SEL, long))objc_msgSend)(d, NSSelectorFromString(@"setAppearance:"), appearance);
  ((void (*)(id, SEL, long))objc_msgSend)(d, NSSelectorFromString(@"setAppearanceVariant:"), variant);
  if (gOldGlass && [d respondsToSelector:NSSelectorFromString(@"setDesignGeneration:")])
    ((void (*)(id, SEL, long))objc_msgSend)(d, NSSelectorFromString(@"setDesignGeneration:"), 1);
  [d setValue:@YES forKey:@"ignoreCache"];
  if (tinted) {  // macOS's default accent blue (#007AFF)
    id c = ((id (*)(id, SEL, double, double, double, double))objc_msgSend)([NSClassFromString(@"IFColor") alloc],
        NSSelectorFromString(@"initWithRed:green:blue:alpha:"), 0.0, 122 / 255.0, 1.0, 1.0);
    ((void (*)(id, SEL, id))objc_msgSend)(d, NSSelectorFromString(@"setTintColor:"), c);
  }
  // prepareImageForDescriptor: renders synchronously (CGImageForImageDescriptor: can hand back a
  // placeholder while the real image is generated).
  id image = ((id (*)(id, SEL, id))objc_msgSend)(icon, NSSelectorFromString(@"prepareImageForDescriptor:"), d);
  if (!image || ![image respondsToSelector:NSSelectorFromString(@"CGImage")]) return NULL;
  CGImageRef cg = ((CGImageRef (*)(id, SEL))objc_msgSend)(image, NSSelectorFromString(@"CGImage"));
  return cg ? CGImageRetain(cg) : NULL;
}

// Exact pixel equality (same size, same RGBA bytes once drawn into one format).
static BOOL sameImage(CGImageRef a, CGImageRef b) {
  size_t w = CGImageGetWidth(a), h = CGImageGetHeight(a);
  if (w != CGImageGetWidth(b) || h != CGImageGetHeight(b)) return NO;
  NSMutableData *x = [NSMutableData dataWithLength:w * h * 4], *y = [NSMutableData dataWithLength:w * h * 4];
  CGColorSpaceRef cs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  for (int i = 0; i < 2; i++) {
    CGContextRef c = CGBitmapContextCreate((i ? y : x).mutableBytes, w, h, 8, w * 4, cs, kCGImageAlphaPremultipliedLast);
    CGContextDrawImage(c, CGRectMake(0, 0, w, h), i ? b : a);
    CGContextRelease(c);
  }
  CGColorSpaceRelease(cs);
  return [x isEqualToData:y];
}


// True if (almost) every pixel is transparent: some bundles ship placeholder .icns files.
static BOOL isBlank(CGImageRef img) {
  if (!img) return YES;
  size_t w = 64, h = 64;
  NSMutableData *buf = [NSMutableData dataWithLength:w * h * 4];
  CGColorSpaceRef cs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef c = CGBitmapContextCreate(buf.mutableBytes, w, h, 8, w * 4, cs, kCGImageAlphaPremultipliedLast);
  CGContextDrawImage(c, CGRectMake(0, 0, w, h), img);
  CGContextRelease(c); CGColorSpaceRelease(cs);
  const uint8_t *p = buf.bytes; size_t opaque = 0;
  for (size_t i = 3; i < w * h * 4; i += 4) if (p[i] > 8) opaque++;
  return opaque < w * h / 200;  // under 0.5% of pixels
}
static double imageDiff(CGImageRef a, CGImageRef b) {
  const int n = 64;
  uint8_t *pa = calloc(n * n * 4, 1), *pb = calloc(n * n * 4, 1);
  CGColorSpaceRef cs = CGColorSpaceCreateDeviceRGB();
  CGContextRef ca = CGBitmapContextCreate(pa, n, n, 8, n * 4, cs, kCGImageAlphaPremultipliedLast);
  CGContextRef cb = CGBitmapContextCreate(pb, n, n, 8, n * 4, cs, kCGImageAlphaPremultipliedLast);
  CGContextSetInterpolationQuality(ca, kCGInterpolationHigh);
  CGContextSetInterpolationQuality(cb, kCGInterpolationHigh);
  CGContextDrawImage(ca, CGRectMake(0, 0, n, n), a);
  CGContextDrawImage(cb, CGRectMake(0, 0, n, n), b);
  double sum = 0; int count = 0;
  for (int y = 16; y < 48; y++)
    for (int x = 16; x < 48; x++)
      for (int c = 0; c < 4; c++, count++) {
        int i = (y * n + x) * 4 + c;
        sum += abs((int)pa[i] - (int)pb[i]);
      }
  CGContextRelease(ca); CGContextRelease(cb); CGColorSpaceRelease(cs); free(pa); free(pb);
  return sum / count;
}

// Below this mean difference a render is the badged twin's look, i.e. badged.
static const double kBadgedDiff = 8;

// Render a copy of the app with no executable, at small size: LaunchServices badges it "can't open".
static CGImageRef renderBadgedTwin(NSString *app, NSString *bid) {
  NSFileManager *fm = [NSFileManager defaultManager];
  NSString *dir = [[gRoot stringByDeletingLastPathComponent] stringByAppendingPathComponent:@"badged-twins"];
  NSString *twin = [dir stringByAppendingPathComponent:[NSString stringWithFormat:@"%u-%@", arc4random(), app.lastPathComponent]];
  NSString *tc = [twin stringByAppendingPathComponent:@"Contents"];
  [fm createDirectoryAtPath:tc withIntermediateDirectories:YES attributes:nil error:nil];
  NSString *res = [app stringByAppendingPathComponent:@"Contents/Resources"];
  [fm copyItemAtPath:[res stringByResolvingSymlinksInPath] toPath:[tc stringByAppendingPathComponent:@"Resources"] error:nil];
  NSMutableDictionary *m = [[NSDictionary dictionaryWithContentsOfFile:[app stringByAppendingPathComponent:@"Contents/Info.plist"]] mutableCopy];
  m[@"CFBundleIdentifier"] = [NSString stringWithFormat:@"%@.iconatlas.badged.%u", bid, arc4random()];
  [m writeToFile:[tc stringByAppendingPathComponent:@"Info.plist"] atomically:YES];
  CGImageRef img = renderWorkspaceIcon(twin, 256);
  [fm removeItemAtPath:twin error:nil];
  NSString *dbg = NSProcessInfo.processInfo.environment[@"ICONATLAS_TWIN_DIR"];  // debugging aid
  if (dbg && img) {
    NSString *f = [dbg stringByAppendingPathComponent:[bid stringByAppendingString:@".png"]];
    CGImageDestinationRef d = CGImageDestinationCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:f], CFSTR("public.png"), 1, NULL);
    CGImageDestinationAddImage(d, img, NULL); CGImageDestinationFinalize(d); CFRelease(d);
  }
  return img;
}

static void emit(NSDictionary *d) {
  NSData *j = [NSJSONSerialization dataWithJSONObject:d options:NSJSONWritingSortedKeys error:nil];
  printf("%s\n", [[NSString alloc] initWithData:j encoding:NSUTF8StringEncoding].UTF8String);
  fflush(stdout);
}

// A stand-in executable for a skeleton app: a copy of /usr/bin/true, marked as a Mac Catalyst binary
// when the app is one. IconServices goes by the executable's platform: given a plain macOS one, it
// skips a Catalyst app's icon layers and draws the catalog's flattened fallback instead (blank, or
// shrunk onto a grey plate, in the macOS 26 betas and 26.0).
static BOOL writeStub(NSString *path, BOOL catalyst) {
  NSMutableData *d = [NSMutableData dataWithContentsOfFile:@"/usr/bin/true"];
  if (!d) return NO;
  if (catalyst) {
    uint8_t *b = d.mutableBytes;
    const struct fat_header *fat = (const void *)b;
    BOOL isFat = OSSwapBigToHostInt32(fat->magic) == FAT_MAGIC;
    const struct fat_arch *arch = (const void *)(fat + 1);
    for (uint32_t i = 0, n = isFat ? OSSwapBigToHostInt32(fat->nfat_arch) : 1; i < n; i++) {
      struct mach_header_64 *h = (void *)(b + (isFat ? OSSwapBigToHostInt32(arch[i].offset) : 0));
      if (h->magic != MH_MAGIC_64) return NO;
      struct load_command *lc = (void *)(h + 1);
      for (uint32_t c = 0; c < h->ncmds; c++, lc = (void *)((uint8_t *)lc + lc->cmdsize))
        if (lc->cmd == LC_BUILD_VERSION) ((struct build_version_command *)lc)->platform = PLATFORM_MACCATALYST;
    }
  }
  return [d writeToFile:path atomically:YES] && chmod(path.fileSystemRepresentation, 0755) == 0;
}

// macOS 11, called 10.16 for most of its development, kept an app's Catalina icon under its usual
// name and the redrawn one beside it with "-1016" added, in the catalog or as an .icns, and showed
// that one. Most were renamed by the last betas; a few (Contacts, Setup Assistant) shipped that way.
// macOS 12, 13 and 14 still show the "-1016" icon where there is one (AirPort Utility, Panel Editor,
// Ticket Viewer); 15 and 26 show the plain name's. Each checked in the system itself, 11 apart.
static void bigSurIcon(NSString *res, NSString *car, NSString **iconName, NSString **iconFile) {
  if (*iconName) {
    NSString *n = [*iconName stringByAppendingString:@"-1016"];
    for (NSDictionary *a in assetutilInfo(car))
      if ([a[@"Name"] isEqual:n] && [a[@"AssetType"] hasPrefix:@"Icon"]) { *iconName = n; *iconFile = nil; return; }
  }
  NSString *base = (*iconFile ?: *iconName).stringByDeletingPathExtension;
  if (!base || [base hasPrefix:@"/"]) return;
  NSString *f = [base stringByAppendingString:@"-1016.icns"];
  if ([[NSFileManager defaultManager] fileExistsAtPath:[res stringByAppendingPathComponent:f]]) { *iconName = nil; *iconFile = f; }
}

// The outline of Apple's app icons: a rounded rectangle whose corners ease into the sides, as
// UIBezierPath draws it. Points are offsets from a corner, in radii.
static CGPathRef newTilePath(CGRect b, CGFloat r) {
  static const CGFloat p[][2] = {
    { 1.52866471, 0 }, { 1.08849323, 0 }, { 0.86840689, 0 }, { 0.66993427, 0.06549600 },
    { 0.63149399, 0.07491100 }, { 0.37282392, 0.16905899 }, { 0.16906013, 0.37282401 }, { 0.07491176, 0.63149399 },
    { 0, 0.86840701 }, { 0, 1.08849299 }, { 0, 1.52866483 } };
  CGPoint q[11];
  CGMutablePathRef m = CGPathCreateMutable();
  for (int side = 0; side < 4; side++) {
    CGAffineTransform t = CGAffineTransformRotate(CGAffineTransformMakeTranslation(CGRectGetMidX(b), CGRectGetMidY(b)), -M_PI_2 * side);
    for (int i = 0; i < 11; i++) q[i] = CGPointMake(b.size.width / 2 - p[i][0] * r, b.size.width / 2 - p[i][1] * r);
    if (side) CGPathAddLineToPoint(m, &t, q[0].x, q[0].y); else CGPathMoveToPoint(m, &t, q[0].x, q[0].y);
    CGPathAddCurveToPoint(m, &t, q[1].x, q[1].y, q[2].x, q[2].y, q[3].x, q[3].y);
    CGPathAddLineToPoint(m, &t, q[4].x, q[4].y);
    CGPathAddCurveToPoint(m, &t, q[5].x, q[5].y, q[6].x, q[6].y, q[7].x, q[7].y);
    CGPathAddCurveToPoint(m, &t, q[8].x, q[8].y, q[9].x, q[9].y, q[10].x, q[10].y);
  }
  CGPathCloseSubpath(m);
  return m;
}

// An icon made for iPhone or iPad fills its square, and macOS 11-15 draw it smaller, on the standard
// tile with its shadow (Screen Time, Books 7 in macOS 15). The numbers are measured from what
// macOS 12-15 draw, all four alike; 11 is taken to be the same.
static CGImageRef tiledIcon(CGImageRef art, int px) {
  int n = MIN(1024, (int)lround(px * 1024 / 824.0));
  CGFloat u = n / 1024.0;
  CGRect tile = CGRectMake(100 * u, 100 * u, 824 * u, 824 * u);
  CGColorSpaceRef cs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef c = CGBitmapContextCreate(NULL, n, n, 8, 0, cs, (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
  CGContextSetInterpolationQuality(c, kCGInterpolationHigh);
  CGPathRef path = newTilePath(tile, 184 * u);
  CGColorRef shadow = CGColorCreate(cs, (CGFloat[]){ 0, 0, 0, 0.29 });
  CGContextSetShadowWithColor(c, CGSizeMake(0, -20 * u), 17 * u, shadow);
  CGContextBeginTransparencyLayer(c, NULL);
  CGContextAddPath(c, path);
  CGContextClip(c);
  CGContextDrawImage(c, tile, art);
  CGContextEndTransparencyLayer(c);
  CGImageRef out = CGBitmapContextCreateImage(c);
  CGColorRelease(shadow); CGPathRelease(path); CGContextRelease(c); CGColorSpaceRelease(cs);
  return out;
}

static const double kTileDiff = 12;  // imageDiff between a rendered iPad-format icon and its flat tile

static void processApp(NSString *app, NSString *outDir) {
  NSString *contents = [app stringByAppendingPathComponent:@"Contents"];
  NSDictionary *info = [NSDictionary dictionaryWithContentsOfFile:[contents stringByAppendingPathComponent:@"Info.plist"]];
  if (!info) return;
  NSString *res = [contents stringByAppendingPathComponent:@"Resources"];
  NSString *bid = info[@"CFBundleIdentifier"] ?: app.lastPathComponent.stringByDeletingPathExtension;
  BOOL noId = ![info[@"CFBundleIdentifier"] isKindOfClass:[NSString class]] || ![info[@"CFBundleIdentifier"] length];
  // Pre-releases (PRERELEASE=1, the Developer Previews) predate bundle identifiers: an app with none
  // is Apple's unless its copyright names someone else (Fetch, NewsWatcher on DP4). tools/
  // prerelease-ids.py later gives it its successor's identifier.
  if (noId && getenv("PRERELEASE")) {
    NSString *c = [NSString stringWithFormat:@"%@ %@", info[@"NSHumanReadableCopyright"] ?: @"", info[@"CFBundleGetInfoString"] ?: @""];
    if ([c rangeOfString:@"Copyright" options:NSCaseInsensitiveSearch].location != NSNotFound &&
        [c rangeOfString:@"Apple"].location == NSNotFound) return;
    NSString *n = [[app.lastPathComponent.stringByDeletingPathExtension componentsSeparatedByCharactersInSet:
                    [[NSCharacterSet alphanumericCharacterSet] invertedSet]] componentsJoinedByString:@""];
    bid = [@"com.apple.prerelease." stringByAppendingString:n];
  }
  if (![bid hasPrefix:@"com.apple."]) return;  // first-party only
  NSString *rel = [app substringFromIndex:gRoot.length];
  NSMutableDictionary *variantImgs = [NSMutableDictionary dictionary];  // variant name -> CGImage
  NSMutableDictionary *rec = [@{ @"bundleId": bid, @"path": rel,
    @"name": info[@"CFBundleDisplayName"] ?: info[@"CFBundleName"] ?: app.lastPathComponent.stringByDeletingPathExtension,
    @"version": info[@"CFBundleShortVersionString"] ?: @"" } mutableCopy];

  NSString *iconName = info[@"CFBundleIconName"];
  NSString *iconFile = info[@"CFBundleIconFile"];
  // iOS-style declaration (Catalyst and iPad apps): CFBundleIcons > CFBundlePrimaryIcon.
  NSDictionary *primary = [info[@"CFBundleIcons"] isKindOfClass:[NSDictionary class]] ? info[@"CFBundleIcons"][@"CFBundlePrimaryIcon"] : nil;
  if ([primary isKindOfClass:[NSDictionary class]]) {
    if (!iconName && [primary[@"CFBundleIconName"] isKindOfClass:[NSString class]]) iconName = primary[@"CFBundleIconName"];
  }
  if (![iconName isKindOfClass:[NSString class]]) iconName = nil;
  if (![iconFile isKindOfClass:[NSString class]]) iconFile = nil;
  NSString *car = [res stringByAppendingPathComponent:@"Assets.car"];
  // Like LaunchServices, an app that names its icon only by CFBundleIconFile ("AppIcon") and ships
  // no such file finds it under that name in its asset catalog (Directory Utility, About This Mac
  // in macOS 11-15).
  if (!iconName && iconFile && ![iconFile hasPrefix:@"/"] &&
      [[NSFileManager defaultManager] fileExistsAtPath:car]) {
    NSString *f = [res stringByAppendingPathComponent:iconFile];
    if (!f.pathExtension.length) f = [f stringByAppendingPathExtension:@"icns"];
    if (![[NSFileManager defaultManager] fileExistsAtPath:f]) {
      NSString *n = iconFile.stringByDeletingPathExtension;
      for (NSDictionary *a in assetutilInfo(car))
        if ([a[@"Name"] isEqual:n] && [a[@"AssetType"] hasPrefix:@"Icon"]) { iconName = n; rec[@"iconNameFromFile"] = @YES; break; }
    }
  }
  if (gMajor >= 11 && gMajor <= 14) {
    NSString *was = iconName ?: iconFile;
    bigSurIcon(res, car, &iconName, &iconFile);
    if (![(iconName ?: iconFile) ?: @"" isEqual:was ?: @""]) rec[@"iconNamed"] = iconName ?: iconFile;
  }
  BOOL hasCar = iconName && [[NSFileManager defaultManager] fileExistsAtPath:car];

  BOOL composer = NO;
  if (hasCar) {
    for (NSDictionary *a in assetutilInfo(car))
      if ([a[@"AssetType"] isEqual:@"IconImageStack"] && [a[@"Name"] isEqual:iconName]) { composer = YES; break; }
  }
  // macOS 26 on also draw an iPad-format icon themselves, on a glass-edged tile, in every style.
  int flatPx = 0;  // as with tiledIcon, the record gives the size of the picture the app holds
  CGImageRef flatTile = NULL;  // roughly what such an icon must look like, to check the render by
  if (!composer && hasCar && gMajor >= 26) {
    CGImageRef flat = largestCarImage(car, iconName, &flatPx);
    if (flat && gIdiom) { composer = YES; flatTile = tiledIcon(flat, flatPx); }
    if (flat) CGImageRelease(flat);
  }

  CGImageRef img = NULL; int px = 0; NSString *source = nil;
  if (composer) {
    // The unpacked skeleton has no executable, and LaunchServices badges such an app as unable to
    // open. Give it a stub (only ever inside an extracted root, never on the live system).
    NSString *exe = info[@"CFBundleExecutable"];
    if (gRoot.length && exe.length) {
      NSString *macos = [contents stringByAppendingPathComponent:@"MacOS"];
      NSString *exePath = [macos stringByAppendingPathComponent:exe];
      if (![[NSFileManager defaultManager] fileExistsAtPath:exePath]) {
        [[NSFileManager defaultManager] createDirectoryAtPath:macos withIntermediateDirectories:YES attributes:nil error:nil];
        // Catalyst apps' catalogs, and only theirs, are built for "macosx-ios" (checked against the
        // real executables of macOS 27).
        BOOL catalyst = [assetutilInfo(car).firstObject[@"Platform"] isEqual:@"macosx-ios"];
        if (catalyst) rec[@"catalyst"] = @YES;
        if (!writeStub(exePath, catalyst)) { fprintf(stderr, "extract-icons: %s: no stub written\n", rel.UTF8String); gFailed++; }
      }
    }
    // Likewise an app that asks for a newer macOS than the one doing the rendering (27.3 apps on
    // 27.2) gets the same badge, so drop the minimum-version keys from the skeleton's Info.plist.
    if (gRoot.length) {
      NSString *plistPath = [contents stringByAppendingPathComponent:@"Info.plist"];
      NSMutableDictionary *m = [info mutableCopy];
      BOOL changed = NO;
      for (NSString *k in @[ @"LSMinimumSystemVersion", @"LSMinimumSystemVersionByArchitecture" ])
        if (m[k]) { [m removeObjectForKey:k]; changed = YES; }
      if (changed) [m writeToFile:plistPath atomically:YES];
    }
    px = 2048; img = renderWorkspaceIcon(app, px); source = @"iconservices";
    // LaunchServices can stamp a "can't open" badge on a skeleton app, sometimes even with the stub
    // in place (it happened in bursts while other installs were running). Detect it directly: render
    // a twin of this app that has no executable, which LaunchServices always badges, and compare.
    // A render that matches the badged twin is retried under a fresh bundle id (skeletons only).
    // For an iPad-format icon the system first hands back a blank document, and so it does for the
    // twin. Its look is known, so wait until the render is that.
    if (gRoot.length && flatTile) {
      double b = imageDiff(img, flatTile);
      for (int i = 0; b > kTileDiff && i < 20; i++) {
        [NSThread sleepForTimeInterval:0.5];
        CGImageRef again = renderISIcon(app, 0, 0, NO, px);  // NSWorkspace would repeat its first answer
        if (!again) continue;
        CGImageRelease(img);
        img = again;
        b = imageDiff(img, flatTile);
      }
      rec[@"tileDiff"] = @(round(b * 10) / 10);
      if (b > kTileDiff) {
        CGImageRelease(img); CGImageRelease(flatTile);
        rec[@"error"] = @"the render is not the app's icon on its tile";
        rec[@"icon"] = [NSNull null];
        gFailed++;
        emit(rec);
        return;
      }
    } else if (gRoot.length) {
      CGImageRef badged = renderBadgedTwin(app, bid);
      double b = badged ? imageDiff(img, badged) : 999;
      int attempt = 0;
      for (; b < kBadgedDiff && attempt < 6; attempt++) {
        [NSThread sleepForTimeInterval:0.5 * (attempt + 1)];
        NSString *plistPath = [contents stringByAppendingPathComponent:@"Info.plist"];
        NSMutableDictionary *m = [[NSDictionary dictionaryWithContentsOfFile:plistPath] mutableCopy];
        m[@"CFBundleIdentifier"] = [NSString stringWithFormat:@"%@.iconatlas.%d.%u", bid, attempt, arc4random()];
        [m writeToFile:plistPath atomically:YES];
        CGImageRelease(img);
        img = renderWorkspaceIcon(app, px);
        b = imageDiff(img, badged);
      }
      if (attempt) rec[@"renderAttempts"] = @(attempt + 1);
      rec[@"badgeDiff"] = @(round(b * 10) / 10);
      if (!badged) rec[@"badgeCheck"] = @"twin render failed";
      if (badged) CGImageRelease(badged);
      // Still badged after every retry: the render shows LaunchServices' "can't open" document, not
      // the app's icon. Record no icon rather than that, and fail the run so it is not archived.
      if (b < kBadgedDiff) {
        CGImageRelease(img);
        rec[@"badged"] = @YES;
        rec[@"error"] = @"IconServices rendered the badged placeholder on every attempt";
        rec[@"icon"] = [NSNull null];
        fprintf(stderr, "extract-icons: %s: still badged after %d renders\n", rel.UTF8String, attempt + 1);
        gFailed++;
        emit(rec);
        return;
      }
    }
    // Every appearance variant. First confirm IconServices' own light render matches the checked
    // render above (same registration, so the variants are not badged either).
    CGImageRef isLight = renderISIcon(app, 0, 0, NO, px);
    double lv = isLight ? imageDiff(isLight, img) : 999;
    rec[@"variantCheckDiff"] = @(round(lv * 10) / 10);
    // They differ when the first one carries a badge the twin check missed (a full disk did that).
    if (lv > 6) {
      rec[@"variantCheck"] = @"IconServices light render differs from the checked render";
      fprintf(stderr, "extract-icons: %s: two light renders differ by %.1f\n", rel.UTF8String, lv);
      gFailed++;
    }
    else {
      // All above is in the running system's own glass, as NSWorkspace draws. A newer one than the
      // icon's own is only right for the check: from here on, it draws in macOS 26's.
      gOldGlass = gMajor == 26 && NSProcessInfo.processInfo.operatingSystemVersion.majorVersion > 26;
      CGImageRef old = gOldGlass ? renderISIcon(app, 0, 0, NO, px) : NULL;
      CGImageRef big = old ? scaled(old, px) : NULL;  // it comes at 1024 px, which NSWorkspace scales up too
      if (old) CGImageRelease(old);
      if (big) { CGImageRelease(img); img = big; }
      NSMutableArray *kept = [NSMutableArray arrayWithObject:(__bridge id)img];
      for (size_t i = 0; i < sizeof kVariants / sizeof *kVariants; i++) {
        CGImageRef v = renderISIcon(app, kVariants[i].appearance, kVariants[i].variant, kVariants[i].tinted, px);
        if (!v) { rec[@"variantCheck"] = [NSString stringWithFormat:@"%s did not render", kVariants[i].name]; continue; }
        BOOL dup = NO;
        for (id k in kept) if (sameImage((__bridge CGImageRef)k, v)) { dup = YES; break; }
        if (!dup) { [kept addObject:(__bridge id)v]; variantImgs[@(kVariants[i].name)] = (__bridge id)v; }
        CGImageRelease(v);
      }
      if (gOldGlass && !big) { fprintf(stderr, "extract-icons: %s: not drawn in macOS 26's glass\n", rel.UTF8String); gFailed++; }
      gOldGlass = NO;
    }
    if (isLight) CGImageRelease(isLight);
    // For reference, how far the render is from the catalog's own flattened fallback bitmap.
    int fbPx = 0;
    CGImageRef fallback = flatTile ? NULL : largestCarImage(car, iconName, &fbPx);
    if (flatTile) { CGImageRelease(flatTile); px = flatPx; source = @"assets.car"; }
    if (fallback) {
      rec[@"fallbackDiff"] = @(round(imageDiff(img, fallback) * 10) / 10);
      CGImageRelease(fallback);
    }
  } else {
    int carPx = 0, icnsPx = 0;
    CGImageRef carImg = hasCar ? largestCarImage(car, iconName, &carPx) : NULL;
    BOOL forPad = carImg && gIdiom;
    BOOL tile = forPad && gMajor >= 11 && gMajor <= 15;
    CGImageRef icnsImg = NULL;
    if (iconFile) {
      // Usually a name in Resources ("AppIcon" means AppIcon.icns), but it can be another image
      // type ("Tamil.tiff") or an absolute path into the system ("/System/.../KEXT.icns").
      NSString *f = [iconFile hasPrefix:@"/"] ? [gRoot stringByAppendingString:iconFile]
                                               : [res stringByAppendingPathComponent:iconFile];
      if (!f.pathExtension.length) f = [f stringByAppendingPathExtension:@"icns"];
      // Like CFBundle, fall back to a localization folder (iCal 1.5 in 10.3 keeps its icon in
      // English.lproj): the development region's first, then English.
      if (![iconFile hasPrefix:@"/"] && ![[NSFileManager defaultManager] fileExistsAtPath:f]) {
        NSString *dev = [info[@"CFBundleDevelopmentRegion"] isKindOfClass:[NSString class]] ? info[@"CFBundleDevelopmentRegion"] : @"English";
        for (NSString *lproj in @[[dev stringByAppendingPathExtension:@"lproj"], @"English.lproj", @"en.lproj", @"Base.lproj"]) {
          NSString *g = [[res stringByAppendingPathComponent:lproj] stringByAppendingPathComponent:f.lastPathComponent];
          if ([[NSFileManager defaultManager] fileExistsAtPath:g]) { f = g; rec[@"iconLocalized"] = lproj; break; }
        }
      }
      icnsImg = largestIcnsImage(f, &icnsPx);
    }
    if (hasCar) for (NSString *ap in carOtherAppearances(car, iconName)) {
      int vpx = 0;
      CGImageRef v = largestCarImageFor(car, iconName, ap, &vpx);
      if (v) { variantImgs[[@"catalog-" stringByAppendingString:ap]] = (__bridge_transfer id)v; }
    }
    if (carImg && isBlank(carImg)) { CGImageRelease(carImg); carImg = NULL; carPx = 0; rec[@"skippedBlank"] = @"assets.car"; }
    if (icnsImg && isBlank(icnsImg)) { CGImageRelease(icnsImg); icnsImg = NULL; icnsPx = 0; rec[@"skippedBlank"] = @"icns"; }
    // Before macOS 11, which draws the iPad's icon, one only for it yields to the .icns the app names
    // for the Mac (News in 10.15 beta 2).
    if (forPad && icnsImg && gMajor < 11) { CGImageRelease(carImg); carImg = NULL; carPx = 0; }
    if (carImg && carPx >= icnsPx) { img = carImg; px = carPx; source = @"assets.car"; if (icnsImg) CGImageRelease(icnsImg); }
    else if (icnsImg) { img = icnsImg; px = icnsPx; source = @"icns"; if (carImg) CGImageRelease(carImg); }
    if (tile && img == carImg) { img = tiledIcon(carImg, px); CGImageRelease(carImg); rec[@"tiled"] = @YES; }
  }
  if (img && isBlank(img)) rec[@"blank"] = @YES;
  if (!img) { rec[@"icon"] = [NSNull null]; emit(rec); return; }

  NSString *file = [NSString stringWithFormat:@"%@.png", bid];
  // Two bundles can share an id (rare); keep both.
  NSString *outPath = [outDir stringByAppendingPathComponent:file];
  for (int i = 2; [[NSFileManager defaultManager] fileExistsAtPath:outPath]; i++) {
    file = [NSString stringWithFormat:@"%@~%d.png", bid, i];
    outPath = [outDir stringByAppendingPathComponent:file];
  }
  BOOL ok = writePNG(img, outPath);
  CGImageRelease(img);
  rec[@"icon"] = ok ? file : [NSNull null];
  if (ok && variantImgs.count) {
    NSMutableDictionary *vs = [NSMutableDictionary dictionary];
    NSString *base = [file stringByDeletingPathExtension];
    for (NSString *name in variantImgs) {
      NSString *vf = [NSString stringWithFormat:@"%@@%@.png", base, name];
      if (writePNG((__bridge CGImageRef)variantImgs[name], [outDir stringByAppendingPathComponent:vf])) vs[name] = vf;
      else rec[@"variantCheck"] = [NSString stringWithFormat:@"could not write %@", vf];
    }
    rec[@"variants"] = vs;
  }
  rec[@"px"] = @(px);
  rec[@"source"] = source;
  emit(rec);
}

static void scan(NSString *dir, NSMutableArray *apps) {
  NSArray *items = [[NSFileManager defaultManager] contentsOfDirectoryAtPath:dir error:nil];
  for (NSString *name in items) {
    NSString *p = [dir stringByAppendingPathComponent:name];
    BOOL isDir = NO;
    if (![[NSFileManager defaultManager] fileExistsAtPath:p isDirectory:&isDir] || !isDir) continue;
    NSDictionary *attrs = [[NSFileManager defaultManager] attributesOfItemAtPath:p error:nil];
    if ([attrs[NSFileType] isEqual:NSFileTypeSymbolicLink]) continue;
    if ([name.pathExtension isEqualToString:@"app"]) [apps addObject:p];
    scan(p, apps);  // keep descending: apps nest inside apps (Finder's AirDrop) and frameworks
  }
}

int main(int argc, const char **argv) {
  @autoreleasepool {
    if (argc < 3) { fprintf(stderr, "usage: extract-icons <systemRoot> <outDir> [--macos <major> [--skip <list of app paths>]]\n"); return 1; }
    dlopen("/System/Library/PrivateFrameworks/CoreUI.framework/CoreUI", RTLD_NOW);
    [NSApplication sharedApplication];
    gRoot = [@(argv[1]) stringByStandardizingPath];
    if ([gRoot isEqualToString:@"/"]) gRoot = @"";
    // Rendering edits the apps it renders (stub executables, Info.plist keys, bundle ids) and writes
    // beside the root, so it must run on a scratch copy, never on an archived skeleton.
    if ([gRoot rangeOfString:@"/skeletons/"].location != NSNotFound) {
      fprintf(stderr, "extract-icons: %s is an archived skeleton; export from a scratch copy (see extract-version.sh)\n", gRoot.UTF8String);
      return 1;
    }
    NSString *outDir = @(argv[2]);
    if (argc > 4 && !strcmp(argv[3], "--macos")) gMajor = atoi(argv[4]);
    // Apps whose icon is known from an earlier release (reuse.py), as their records give the path.
    NSSet *skip = nil;
    if (argc > 6 && !strcmp(argv[5], "--skip")) {
      NSString *list = [NSString stringWithContentsOfFile:@(argv[6]) encoding:NSUTF8StringEncoding error:nil];
      if (!list) { fprintf(stderr, "extract-icons: cannot read %s\n", argv[6]); return 1; }
      skip = [NSSet setWithArray:[list componentsSeparatedByString:@"\n"]];
    }
    [[NSFileManager defaultManager] createDirectoryAtPath:outDir withIntermediateDirectories:YES attributes:nil error:nil];
    NSMutableArray *apps = [NSMutableArray array];
    // An extracted skeleton holds only app bundles, so walk all of it. On the live system (root "/")
    // walk the places system apps live instead of the whole disk.
    NSArray *subs = gRoot.length ? @[ @"" ] : @[ @"/Applications", @"/System", @"/Library" ];
    for (NSString *sub in subs) scan([gRoot stringByAppendingString:sub], apps);
    for (NSString *app in apps) @autoreleasepool {
      if (![skip containsObject:[app substringFromIndex:gRoot.length]]) processApp(app, outDir);
    }
    if (gFailed) {
      fprintf(stderr, "extract-icons: %d app(s) without a faithful icon (\"error\" in their records)\n", gFailed);
      return 2;
    }
  }
  return 0;
}
