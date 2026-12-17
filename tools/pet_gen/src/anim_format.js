// .anim: "PETA", u16 version=1, u16 reserved, u16 width, u16 height, u16 fps,
// u16 frame_count, then frame_count x (u32 offset, u32 length), then the JPEG frames. Little-endian.
export const ANIM_HEADER_SIZE = 16;

export function writeAnim(frames, { width, height, fps }) {
  if (!Array.isArray(frames) || frames.length === 0) throw new Error('writeAnim: no frames');
  if (frames.length > 0xffff) throw new Error('writeAnim: too many frames');
  const tableEnd = ANIM_HEADER_SIZE + frames.length * 8;
  const head = Buffer.alloc(tableEnd);
  head.write('PETA', 0, 'ascii');
  head.writeUInt16LE(1, 4);
  head.writeUInt16LE(0, 6);
  head.writeUInt16LE(width, 8);
  head.writeUInt16LE(height, 10);
  head.writeUInt16LE(fps, 12);
  head.writeUInt16LE(frames.length, 14);
  let off = tableEnd;
  frames.forEach((f, i) => {
    head.writeUInt32LE(off, ANIM_HEADER_SIZE + i * 8);
    head.writeUInt32LE(f.length, ANIM_HEADER_SIZE + i * 8 + 4);
    off += f.length;
  });
  return Buffer.concat([head, ...frames]);
}
