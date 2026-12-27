export type AllowedMime = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';

/** Detect the real file type from its leading bytes (magic numbers). */
export function detectMimeFromBuffer(buf: Buffer | undefined): AllowedMime | null {
  if (!buf || buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WEBP: "RIFF" .... "WEBP"
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    return 'image/webp';
  }

  // PDF: "%PDF"
  if (buf.toString('ascii', 0, 4) === '%PDF') return 'application/pdf';

  return null;
}
