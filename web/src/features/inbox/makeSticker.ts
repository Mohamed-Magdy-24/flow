/**
 * A picture becomes a sticker: cropped to a square so it sits in the chat like a sticker and not like a
 * photo (his section 14: "create stickers"). Where the browser cannot draw it, the picture itself is the
 * sticker rather than nothing.
 */
export async function makeSticker(file: File, size = 320): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) return file;
    const side = Math.min(bitmap.width, bitmap.height);
    context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}-sticker.png`, { type: 'image/png' });
  } catch {
    return file;
  }
}
