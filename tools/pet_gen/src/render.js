import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';

export const SIZE = 640;

export function wrapSvg(inner, bg, size = SIZE) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" width="${size}" height="${size}">` +
    `<rect width="640" height="640" fill="${bg}"/>${inner}</svg>`;
}

export const QUALITY = 85;

export function renderPng(svg, { size = SIZE } = {}) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
}

// 4:4:4 keeps flat-colour edges clean.
export function encodeJpeg(png, quality = QUALITY) {
  return sharp(png).jpeg({ quality, chromaSubsampling: '4:4:4' }).toBuffer();
}

// Inner SVG (viewBox 0 0 640 640) -> JPEG.
export async function renderFrame(svg, { size = SIZE, quality = QUALITY } = {}) {
  return encodeJpeg(renderPng(svg, { size }), quality);
}
