#include "NativeZIPInflater.h"
#include <zlib.h>

int ssl_inflate_raw(const uint8_t *source, size_t sourceLength, uint8_t *destination, size_t destinationLength) {
    z_stream stream;
    stream.zalloc = Z_NULL; stream.zfree = Z_NULL; stream.opaque = Z_NULL;
    stream.next_in = (Bytef *)source; stream.avail_in = (uInt)sourceLength;
    stream.next_out = destination; stream.avail_out = (uInt)destinationLength;
    if (inflateInit2(&stream, -MAX_WBITS) != Z_OK) return Z_STREAM_ERROR;
    int result = inflate(&stream, Z_FINISH);
    int ended = inflateEnd(&stream);
    if (result != Z_STREAM_END || ended != Z_OK || stream.total_out != destinationLength || stream.total_in != sourceLength) return Z_DATA_ERROR;
    return Z_OK;
}

uint32_t ssl_crc32(const uint8_t *bytes, size_t length) {
    return (uint32_t)crc32(0L, bytes, (uInt)length);
}
