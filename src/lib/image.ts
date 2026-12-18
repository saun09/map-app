export const MAX_PHOTO_EDGE = 1600;
export const JPEG_QUALITY = 0.82;

/** Scale (w, h) down so the longer edge is at most `max`. Never upscales. */
export function fitWithin(w: number, h: number, max = MAX_PHOTO_EDGE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      // 'from-image' applies the EXIF orientation, so phone photos come out upright
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      /* fall through to <img>, e.g. older Safari */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Resize a user photo client-side to max 1600px on the long edge and re-encode it as JPEG.
 * Throws a readable error if the browser can't decode the file (e.g. HEIC on desktop Chrome).
 */
export async function processPhoto(file: Blob): Promise<Blob> {
  let src: ImageBitmap | HTMLImageElement;
  try {
    src = await decode(file);
  } catch {
    throw new Error("This image format couldn't be read. Try a JPEG or PNG.");
  }
  const sw = 'naturalWidth' in src ? src.naturalWidth : src.width;
  const sh = 'naturalHeight' in src ? src.naturalHeight : src.height;
  const { width, height } = fitWithin(sw, sh);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser.');
  ctx.fillStyle = '#fff'; // JPEG has no alpha; flatten transparent PNGs onto white
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, width, height);
  if ('close' in src) src.close();

  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', JPEG_QUALITY));
  if (!blob) throw new Error('Could not compress the photo.');
  return blob;
}
