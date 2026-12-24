// extract-layers: export the layers of every Icon Composer icon of a release, each on its own.
//
// usage: extract-layers <systemRoot> <iconsDir> --macos <major>   (26 or 27)
//        extract-layers <systemRoot> <iconsDir> --ios <major>     (the same, for an iPhone's apps)
//   <iconsDir> holds the manifest.jsonl extract-icons wrote; layers go to
//   <iconsDir>/layers/<icon>/<look>-<n>.png, back to front, at 512 px.
//
// An Icon Composer icon is a stack: a background, then groups of artwork, each with its own glass.
// IconServices composites that stack at runtime, so this asks it for the stack with all but one
// layer taken out. The background comes out as it is. A group is drawn over solid white, then over
// solid black, and what differs gives its transparency (a difference matte), glass, highlights and
// shadow included.
//
// Tinted, clear and the alternative dark look put a background of their own under the artwork, the
// two solids too. There the matte comes from the same artwork drawn as if it were the light look's,
// and the colours from the look itself: what has to lie over its background, at that transparency,
// to give what it drew. The two looks extract-icons calls v4 differ from light and dark-v1 only by a
// shade, and have no layers of their own.

#import <AppKit/AppKit.h>
#import <dlfcn.h>
#import <objc/message.h>
#import <objc/runtime.h>

#define CALL(ret, ...) ((ret (*)(id, SEL, ##__VA_ARGS__))objc_msgSend)
#define SEL_(x) NSSelectorFromString(@x)
enum { PX = 512 };

static const long kAll = -1, kNone = -2;
static long gKeep = kAll;    // the layer of the stack to leave in
static NSString *gArtwork;    // the appearance to take the artwork from, not the look's own
static NSString *gAsked;      // the appearance the last stack was read for
static CGColorRef gSolid;    // what to put behind it
static BOOL gOnBackground;   // or leave the icon's own background behind it
static long gCount;          // layers in the last stack read
static BOOL gHasBackground;  // whether its first is a colour or gradient rather than artwork
static IMP gStack;
static BOOL gIOS;            // an iPhone's icons: edge to edge, without the Mac's margin

static CGColorRef solidColor(id self, SEL s) { return gSolid; }

// A layer that multiplies or lightens what is under it has nothing under it here: draw it plainly.
static IMP gBlend[8];
static Class gBlendClass[8];
static int gBlends;
static int blendMode(id self, SEL s) {
  if (gKeep != kAll && !gOnBackground) return kCGBlendModeNormal;
  for (int i = 0; i < gBlends; i++)
    if ([self isKindOfClass:gBlendClass[i]]) return ((int (*)(id, SEL))gBlend[i])(self, s);
  return kCGBlendModeNormal;
}

static id stackWithName(id self, SEL s, id name, double scale, long idiom, unsigned long subtype,
                        unsigned long gamut, id appearance, id locale) {
  if (gArtwork) appearance = gArtwork;
  id stack = ((id (*)(id, SEL, id, double, long, unsigned long, unsigned long, id, id))gStack)(
      self, s, name, scale, idiom, subtype, gamut, appearance, locale);
  if (!stack) return nil;
  gAsked = appearance;
  NSArray *layers = [stack valueForKey:@"layers"];
  gCount = layers.count;
  gHasBackground = ![layers.firstObject isKindOfClass:NSClassFromString(@"CUINamedIconLayerGroup")];
  if (gKeep == kAll) return stack;
  NSMutableArray *kept = [NSMutableArray array];
  if (gSolid) [kept addObject:class_createInstance(NSClassFromString(@"SolidColor"), 0)];
  if (gOnBackground && gKeep != 0) [kept addObject:layers[0]];
  if (gKeep >= 0 && gKeep < gCount) [kept addObject:layers[gKeep]];
  CALL(void, id)(stack, SEL_("setLayers:"), kept);
  return stack;
}

// The looks, as extract-icons draws and names them.
typedef struct { const char *name; long appearance, variant; } Look;
static const Look kLooks[] = {
  {"light", 0, 0},        {"dark", 1, 0},        {"clear-light", 0, 3}, {"clear-dark", 1, 3},
  {"tinted-light", 0, 2}, {"tinted-dark", 1, 2}, {"dark-v1", 1, 1},
};

static uint8_t *render(NSString *car, NSString *name, int major, Look look, BOOL mask) {
  id res = nil;
  // Platform 1 is macOS; an icon made for iPad (Maps, Messages) is under 2, as the iPhone's are.
  for (unsigned long platform = gIOS ? 2 : 1; platform <= 2; platform++) {
    res = CALL(id, id, id, unsigned long, NSError **)((id)NSClassFromString(@"ISIconStackAssetCatalogResource"),
        SEL_("assetCatalogResourceWithURL:imageName:platform:error:"), [NSURL fileURLWithPath:car], name, platform, NULL);
    if ([res respondsToSelector:SEL_("setCompositingDescriptor:")]) break;
    res = nil;
  }
  if (!res) return NULL;
  CGSize size = CGSizeMake(PX / 2, PX / 2);
  CALL(void, long)(res, SEL_("setAppearance:"), look.appearance);
  CALL(void, long)(res, SEL_("setAppearanceVariant:"), look.variant);  // which artwork it takes
  id d = CALL(id, CGSize, double)(res, SEL_("_compositingDescriptorWithSize:scale:"), size, 2.0);
  if (gIOS) CALL(void, unsigned long)(d, SEL_("setPlatformStyle:"), 1);
  // Design generation 1 is macOS 26's glass, lit at 45 degrees; 0 is the system's own.
  CALL(void, long)(d, SEL_("setDesignGeneration:"), major == 26 ? 1 : 0);
  CALL(void, long)(d, SEL_("setAppearance:"), look.appearance);
  CALL(void, long)(d, SEL_("setAppearanceVariant:"), look.variant);
  if (look.variant == 2) {  // macOS's default accent blue (#007AFF)
    id tint = CALL(id, double, double, double, double)([NSClassFromString(@"IFColor") alloc],
        SEL_("initWithRed:green:blue:alpha:"), 0.0, 122 / 255.0, 1.0, 1.0);
    CALL(void, id)(d, SEL_("setTintColor:"), tint);
  }
  CALL(void, BOOL)(d, SEL_("setShouldApplyMask:"), mask);
  CALL(void, id)(res, SEL_("setCompositingDescriptor:"), d);
  id image = CALL(id, CGSize, double)(res, SEL_("imageForSize:scale:"), size, 2.0);
  CGImageRef cg = image ? (CGImageRef)CALL(void *)(image, SEL_("CGImage")) : NULL;
  if (!cg) return NULL;
  uint8_t *px = calloc(PX * PX, 4);
  CGColorSpaceRef cs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef c = CGBitmapContextCreate(px, PX, PX, 8, PX * 4, cs, (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
  CGContextDrawImage(c, CGRectMake(0, 0, PX, PX), cg);
  CGContextRelease(c);
  CGColorSpaceRelease(cs);
  return px;
}

static uint8_t *renderOver(CGColorRef solid, long keep, NSString *car, NSString *name, int major, Look look, BOOL mask) {
  gKeep = keep;
  gSolid = solid;
  uint8_t *px = render(car, name, major, look, mask);
  gKeep = kAll;
  gSolid = NULL;
  return px;
}

static BOOL writePNG(uint8_t *px, NSString *path) {
  CGColorSpaceRef cs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef c = CGBitmapContextCreate(px, PX, PX, 8, PX * 4, cs, (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
  CGImageRef img = CGBitmapContextCreateImage(c);
  CGImageDestinationRef d =
      CGImageDestinationCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:path], CFSTR("public.png"), 1, NULL);
  CGImageDestinationAddImage(d, img, NULL);
  BOOL ok = CGImageDestinationFinalize(d);
  CFRelease(d);
  CGImageRelease(img);
  CGContextRelease(c);
  CGColorSpaceRelease(cs);
  return ok;
}

static double clamp(double v, double top) { return v < 0 ? 0 : v > top ? top : v; }

// Writes one look's layers; returns how many, or -1 when one could not be drawn.
static long exportLook(NSString *car, NSString *name, int major, Look look, NSString *dir) {
  gCount = 0;
  uint8_t *whole = render(car, name, major, look, YES);
  if (!whole) return -1;
  long n = gCount;
  BOOL background = gHasBackground, own = look.variant != 0;  // a background of the look's own
  NSString *artwork = own ? gAsked : nil;
  Look lit = own ? kLooks[0] : look;
  CGColorRef white = CGColorCreateSRGB(1, 1, 1, 1), black = CGColorCreateSRGB(0, 0, 0, 1);
  // The backgrounds alone: the compositor shades even a plain one a little. A look with its own can
  // still colour the artwork after the icon's (Messages' bubble turns green), so that stays in.
  gOnBackground = own && background;
  uint8_t *base = own ? renderOver(gOnBackground ? NULL : black, kNone, car, name, major, look, YES) : NULL;
  gOnBackground = NO;
  gArtwork = artwork;
  uint8_t *w0 = renderOver(white, kNone, car, name, major, lit, NO);
  uint8_t *b0 = renderOver(black, kNone, car, name, major, lit, NO);
  gArtwork = nil;
  for (long i = 0; i < n; i++) {
    uint8_t *out;
    if (i == 0 && background) {
      out = renderOver(NULL, 0, car, name, major, look, YES);
    } else {
      gArtwork = artwork;
      uint8_t *w = renderOver(white, i, car, name, major, lit, NO);
      uint8_t *b = renderOver(black, i, car, name, major, lit, NO);
      gArtwork = nil;
      gOnBackground = own && background;
      uint8_t *drawn = own ? renderOver(gOnBackground ? NULL : black, i, car, name, major, look, YES) : b;
      gOnBackground = NO;
      uint8_t *under = own ? base : b0;
      out = w && b && w0 && b0 && drawn && under ? calloc(PX * PX, 4) : NULL;
      for (int p = 0; out && p < PX * PX * 4; p += 4) {
        double over = 0, alone = 0;
        for (int j = 0; j < 3; j++) over += w[p + j] - b[p + j], alone += w0[p + j] - b0[p + j];
        double through = alone > 0 ? clamp(over / alone, 1) : 1;
        double alpha = (1 - through) * 255, inside = whole[p + 3] / 255.0;  // cut to the icon's outline
        if (alpha < 1.5) alpha = 0;
        double cut = own ? 1 : inside;  // the look's own is cut already
        for (int j = 0; j < 3; j++)
          out[p + j] = round(clamp((drawn[p + j] - under[p + j] * through) * cut, alpha * inside));
        out[p + 3] = round(alpha * inside);
      }
      if (own) free(drawn);
      free(w);
      free(b);
    }
    if (!out || !writePNG(out, [NSString stringWithFormat:@"%@/%s-%ld.png", dir, look.name, i])) return -1;
    free(out);
  }
  free(whole);
  free(base);
  free(w0);
  free(b0);
  CGColorRelease(white);
  CGColorRelease(black);
  return n;
}

// Where an app keeps its icon: the catalog's file, and the icon's name in it.
static NSString *iconOf(NSString *app, NSString **car) {
  NSString *contents = gIOS ? app : [app stringByAppendingPathComponent:@"Contents"];
  NSDictionary *info = [NSDictionary dictionaryWithContentsOfFile:[contents stringByAppendingPathComponent:@"Info.plist"]];
  *car = [contents stringByAppendingPathComponent:gIOS ? @"Assets.car" : @"Resources/Assets.car"];
  if (!gIOS) return info[@"CFBundleIconName"];
  id icons = info[@"CFBundleIcons"], primary = [icons isKindOfClass:NSDictionary.class] ? icons[@"CFBundlePrimaryIcon"] : nil;
  id name = [primary isKindOfClass:NSDictionary.class] ? primary[@"CFBundleIconName"] : nil;
  return name ?: info[@"CFBundleIconName"];
}

// macOS shows every look; iOS has no second dark one, and only home screen apps were drawn in all.
static BOOL hasLook(NSDictionary *record, const char *look) {
  return !gIOS || !strcmp(look, "light") || record[@"variants"][@(look)];
}

static BOOL prepare(void) {
  dlopen("/System/Library/PrivateFrameworks/IconServices.framework/IconServices", RTLD_NOW);
  Class color = NSClassFromString(@"CUINamedColor");
  Method stack = class_getInstanceMethod(NSClassFromString(@"CUICatalog"),
      SEL_("iconLayerStackWithName:scaleFactor:deviceIdiom:deviceSubtype:displayGamut:appearanceName:locale:"));
  if (!color || !stack || !NSClassFromString(@"ISIconStackAssetCatalogResource")) return NO;
  Class solid = objc_allocateClassPair(color, "SolidColor", 0);
  class_addMethod(solid, SEL_("cgColor"), (IMP)solidColor, "^{CGColor=}@:");
  objc_registerClassPair(solid);
  gStack = method_setImplementation(stack, (IMP)stackWithName);
  // Every CoreUI class with a blendMode of its own.
  unsigned count;
  Class *all = objc_copyClassList(&count);
  for (unsigned i = 0; i < count && gBlends < 8; i++) {
    if (strncmp(class_getName(all[i]), "CUINamed", 8)) continue;
    unsigned m;
    Method *methods = class_copyMethodList(all[i], &m);
    for (unsigned j = 0; j < m; j++)
      if (method_getName(methods[j]) == SEL_("blendMode")) {
        gBlendClass[gBlends] = all[i];
        gBlend[gBlends++] = method_setImplementation(methods[j], (IMP)blendMode);
      }
    free(methods);
  }
  free(all);
  return YES;
}

int main(int argc, char **argv) {
  @autoreleasepool {
    gIOS = argc == 5 && !strcmp(argv[3], "--ios");
    int major = gIOS || (argc == 5 && !strcmp(argv[3], "--macos")) ? atoi(argv[4]) : 0;
    if (major < 26) return fprintf(stderr, "usage: extract-layers <systemRoot> <iconsDir> --macos|--ios <26|27>\n"), 2;
    if (!prepare()) return fprintf(stderr, "extract-layers: this macOS has no icon compositor\n"), 1;
    NSString *root = @(argv[1]), *dir = @(argv[2]);
    NSFileManager *fm = NSFileManager.defaultManager;
    NSString *manifest = [NSString stringWithContentsOfFile:[dir stringByAppendingPathComponent:@"manifest.jsonl"]
                                                   encoding:NSUTF8StringEncoding error:nil];
    int done = 0, failed = 0;
    for (NSString *line in [manifest componentsSeparatedByString:@"\n"]) @autoreleasepool {
      if (!line.length) continue;
      NSDictionary *r = [NSJSONSerialization JSONObjectWithData:[line dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
      if (![r[@"source"] isEqual:@"iconservices"] || ![r[@"icon"] isKindOfClass:NSString.class]) continue;
      NSString *car, *name = iconOf([root stringByAppendingPathComponent:r[@"path"]], &car);
      NSString *out = [[dir stringByAppendingPathComponent:@"layers"] stringByAppendingPathComponent:[r[@"icon"] stringByDeletingPathExtension]];
      [fm removeItemAtPath:out error:nil];
      [fm createDirectoryAtPath:out withIntermediateDirectories:YES attributes:nil error:nil];
      BOOL ok = name != nil;
      for (size_t i = 0; ok && i < sizeof kLooks / sizeof *kLooks; i++)
        if (hasLook(r, kLooks[i].name)) ok = exportLook(car, name, major, kLooks[i], out) > 0;
      if (ok) { done++; continue; }
      [fm removeItemAtPath:out error:nil];
      fprintf(stderr, "extract-layers: %s: no layers\n", [r[@"path"] UTF8String]);
      failed++;
    }
    fprintf(stderr, "extract-layers: %d icons, %d failed\n", done, failed);
    return failed ? 1 : 0;
  }
}
