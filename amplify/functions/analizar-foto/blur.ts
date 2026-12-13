import { Jimp } from 'jimp';

type Box = { Left?: number; Top?: number; Width?: number; Height?: number };

// Tapa cada cara: pixelado grueso + desenfoque sobre la zona ampliada un 25 %.
// Rekognition da las cajas en proporciones (0 a 1) de la imagen.
export async function blurFaces(jpeg: Uint8Array, boxes: Box[]): Promise<Buffer> {
  const img = await Jimp.read(Buffer.from(jpeg));
  const { width: W, height: H } = img.bitmap;
  for (const b of boxes) {
    const w = (b.Width ?? 0) * W;
    const h = (b.Height ?? 0) * H;
    if (w < 2 || h < 2) continue;
    const pad = 0.25;
    const x = Math.max(0, Math.floor((b.Left ?? 0) * W - w * pad));
    const y = Math.max(0, Math.floor((b.Top ?? 0) * H - h * pad));
    const cw = Math.min(W - x, Math.ceil(w * (1 + 2 * pad)));
    const ch = Math.min(H - y, Math.ceil(h * (1 + 2 * pad)));
    const block = Math.max(6, Math.round(Math.max(cw, ch) / 7));
    const patch = img.clone().crop({ x, y, w: cw, h: ch }).pixelate(block).blur(Math.max(2, Math.round(block / 3)));
    img.composite(patch, x, y);
  }
  return img.getBuffer('image/jpeg', { quality: 85 });
}
