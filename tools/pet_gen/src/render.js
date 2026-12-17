import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';

export const SIZE = 640;

export function wrapSvg(inner, bg, size = SIZE) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" width="${size}" height="${size}">` +
    `<rect width="640" height="640" fill="${bg}"/>${inner}</svg>`;
}

// Inner SVG (viewBox 0 0 640 640) -> JPEG. 4:4:4 keeps flat-colour edges clean.
export async function renderFrame(svg, { size = SIZE, quality = 85 } = {}) {
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render();
  return sharp(png.asPng()).jpeg({ quality, chromaSubsampling: '4:4:4' }).toBuffer();
}
