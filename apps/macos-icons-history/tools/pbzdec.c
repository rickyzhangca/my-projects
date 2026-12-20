// pbzdec: decompress one Apple pbz* stream (pbzx, pbzm, pbze, ...) from <file> at <offset> to stdout.
// Uses the public AppleArchive byte-stream API, which detects the pbz* variant itself.
#include <AppleArchive/AppleArchive.h>
#include <stdio.h>
#include <stdlib.h>
#include <fcntl.h>
#include <unistd.h>
int main(int argc, char **argv) {
  if (argc < 2) { fprintf(stderr, "usage: pbzdec <file> [offset]\n"); return 1; }
  int fd = open(argv[1], O_RDONLY);
  if (fd < 0) { perror("open"); return 1; }
  if (argc > 2) lseek(fd, strtoll(argv[2], NULL, 0), SEEK_SET);
  AAByteStream in = AAFileStreamOpenWithFD(fd, 0);
  AAByteStream dec = AADecompressionInputStreamOpen(in, 0, 0);
  if (!dec) { fprintf(stderr, "not a pbz stream\n"); return 2; }
  static char buf[1 << 20];
  ssize_t n; unsigned long long total = 0;
  while ((n = AAByteStreamRead(dec, buf, sizeof buf)) > 0) { fwrite(buf, 1, n, stdout); total += n; }
  AAByteStreamClose(dec); AAByteStreamClose(in);
  fprintf(stderr, "decoded %llu bytes (last read %zd)\n", total, n);
  return n < 0 ? 3 : 0;
}
