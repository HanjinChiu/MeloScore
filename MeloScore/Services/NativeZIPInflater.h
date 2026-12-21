#ifndef NativeZIPInflater_h
#define NativeZIPInflater_h
#include <stddef.h>
#include <stdint.h>
int ssl_inflate_raw(const uint8_t *source, size_t sourceLength, uint8_t *destination, size_t destinationLength);
uint32_t ssl_crc32(const uint8_t *bytes, size_t length);
#endif
