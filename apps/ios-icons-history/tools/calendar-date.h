// The date on Calendar's icon, which until iOS 14 was not in its picture: the system drew the day on
// an empty page. Drawn here the same way, as Friday 29, for June 29, 2007, when the first iPhone came
// out. Fonts, sizes and places were measured on icons as they were on screen, within a pixel or so.
// San Francisco is this Mac's, whose numerals are those of iOS 9 to 14.
#import <AppKit/AppKit.h>
#import <CoreText/CoreText.h>

typedef struct {
  int since;           // the first iOS that drew it so
  const char *day;     // the weekday as written
  const char *dayFont, *dateFont;  // NULL for San Francisco
  double dayWeight, dateWeight;    // San Francisco's, 400 for regular
  double daySize, dayBase, dateSize, dateBase;  // points, on an icon 60 high; bases from its top
  int dayColor, dateColor;
  int shadow;          // under the weekday, as on iOS 6's glossy icons
} DateStyle;

// The last is iOS 14's from its beta 2 on; its beta 1 still had iOS 11's.
static const DateStyle kDateStyles[] = {
  {1, "Friday", "Helvetica-Bold", "Helvetica-Bold", 0, 0, 9, 11.75, 39, 49.75, 0xffffff, 0x333333, 1},
  {7, "Friday", "HelveticaNeue", "HelveticaNeue-UltraLight", 0, 0, 10.5, 15, 40, 49.5, 0xff3b30, 0, 0},
  {9, "Friday", NULL, NULL, 400, 25, 11, 15.5, 40, 49.5, 0xff3b30, 0, 0},
  {11, "Friday", NULL, NULL, 400, 165, 11.5, 16.5, 40, 50, 0xff3b30, 0, 0},
  {14, "FRI", NULL, NULL, 700, 240, 11.5, 15.9, 38, 49.9, 0xff3b30, 0x222222, 0},
};

static CTLineRef dateLine(const char *text, const char *font, double weight, double size, int rgb) {
  NSFont *f = font ? [NSFont fontWithName:@(font) size:size] : [NSFont systemFontOfSize:size];
  if (!font)
    f = [NSFont fontWithDescriptor:[f.fontDescriptor fontDescriptorByAddingAttributes:@{
      NSFontVariationAttribute : @{@(0x77676874 /* wght */) : @(weight)}}] size:size];
  NSColor *color = [NSColor colorWithSRGBRed:(rgb >> 16) / 255.0 green:(rgb >> 8 & 255) / 255.0
                                        blue:(rgb & 255) / 255.0 alpha:1];
  NSDictionary *look = @{NSFontAttributeName : f, (id)kCTForegroundColorAttributeName : (id)color.CGColor};
  NSAttributedString *s = [[NSAttributedString alloc] initWithString:@(text) attributes:look];
  return CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)s);
}

// `page` with the date as iOS `major` drew it.
static CGImageRef withDate(CGImageRef page, int major) {
  const DateStyle *style = kDateStyles;
  for (size_t i = 0; i < sizeof kDateStyles / sizeof *kDateStyles; i++)
    if (kDateStyles[i].since <= major) style = &kDateStyles[i];
  size_t w = CGImageGetWidth(page), h = CGImageGetHeight(page);
  const double points = 60, scale = h / points;  // until iOS 6 59 wide, the last row a shadow
  CGColorSpaceRef cs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef c = CGBitmapContextCreate(NULL, w, h, 8, 0, cs, (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
  CGContextDrawImage(c, CGRectMake(0, 0, w, h), page);
  CGContextScaleCTM(c, scale, scale);
  CGContextSetShouldSmoothFonts(c, false);
  for (int i = 0; i < 2; i++) {
    CTLineRef line = i ? dateLine("29", style->dateFont, style->dateWeight, style->dateSize, style->dateColor)
                       : dateLine(style->day, style->dayFont, style->dayWeight, style->daySize, style->dayColor);
    double wide = CTLineGetTypographicBounds(line, NULL, NULL, NULL);
    CGContextSaveGState(c);
    if (!i && style->shadow) {
      CGColorRef dark = CGColorCreateSRGB(0, 0, 0, 0.35);
      CGContextSetShadowWithColor(c, CGSizeMake(0, -scale), 0, dark);
      CGColorRelease(dark);
    }
    CGContextSetTextPosition(c, (w / scale - wide) / 2, points - (i ? style->dateBase : style->dayBase));
    CTLineDraw(line, c);
    CGContextRestoreGState(c);
    CFRelease(line);
  }
  CGImageRef out = CGBitmapContextCreateImage(c);
  CGContextRelease(c);
  CGColorSpaceRelease(cs);
  return out;
}
