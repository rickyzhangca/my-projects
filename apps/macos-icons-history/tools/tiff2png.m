// tiff2png: write the best image of a (multi-image) TIFF as PNG: the largest, then the deepest
// colour. ImageIO reads the NeXT-era formats (2-bit greyscale, planar) that libvips cannot.
// usage: tiff2png <in.tiff> <out.png>    prints the chosen width
#import <Foundation/Foundation.h>
#import <ImageIO/ImageIO.h>
int main(int argc, char **argv) { @autoreleasepool {
  if (argc != 3) return 2;
  CGImageSourceRef src = CGImageSourceCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:@(argv[1])], NULL);
  if (!src) return 1;
  CGImageRef best = NULL; size_t bw = 0, bbpp = 0;
  for (size_t i = 0; i < CGImageSourceGetCount(src); i++) {
    CGImageRef im = CGImageSourceCreateImageAtIndex(src, i, NULL);
    if (!im) continue;
    size_t w = CGImageGetWidth(im), bpp = CGImageGetBitsPerPixel(im);
    BOOL colour = CGColorSpaceGetNumberOfComponents(CGImageGetColorSpace(im)) >= 3;
    size_t score = bpp + (colour ? 1000 : 0);
    if (w > bw || (w == bw && score > bbpp)) { if (best) CGImageRelease(best); best = im; bw = w; bbpp = score; }
    else CGImageRelease(im);
  }
  CFRelease(src);
  if (!best) return 1;
  CGImageDestinationRef d = CGImageDestinationCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:@(argv[2])], CFSTR("public.png"), 1, NULL);
  CGImageDestinationAddImage(d, best, NULL);
  BOOL ok = CGImageDestinationFinalize(d);
  CFRelease(d); CGImageRelease(best);
  printf("%zu\n", bw);
  return ok ? 0 : 1;
}}
