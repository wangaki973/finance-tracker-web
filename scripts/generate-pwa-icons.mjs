import fs from "node:fs";
import path from "node:path";

import { PNG } from "pngjs";

const publicDir = path.resolve("public");

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function mixColor(from, to, ratio) {
  return {
    r: Math.round(from.r + (to.r - from.r) * ratio),
    g: Math.round(from.g + (to.g - from.g) * ratio),
    b: Math.round(from.b + (to.b - from.b) * ratio),
  };
}

function fillRoundedRect(png, x, y, width, height, radius, color) {
  for (let py = y; py < y + height; py += 1) {
    for (let px = x; px < x + width; px += 1) {
      const dx = px < x + radius ? x + radius - px : px >= x + width - radius ? px - (x + width - radius - 1) : 0;
      const dy = py < y + radius ? y + radius - py : py >= y + height - radius ? py - (y + height - radius - 1) : 0;

      if (dx * dx + dy * dy <= radius * radius || dx === 0 || dy === 0) {
        const index = (png.width * py + px) << 2;
        png.data[index] = color.r;
        png.data[index + 1] = color.g;
        png.data[index + 2] = color.b;
        png.data[index + 3] = 255;
      }
    }
  }
}

function fillGradientRect(png, x, y, width, height, radius, start, end) {
  for (let py = y; py < y + height; py += 1) {
    for (let px = x; px < x + width; px += 1) {
      const dx = px < x + radius ? x + radius - px : px >= x + width - radius ? px - (x + width - radius - 1) : 0;
      const dy = py < y + radius ? y + radius - py : py >= y + height - radius ? py - (y + height - radius - 1) : 0;

      if (dx * dx + dy * dy > radius * radius && dx !== 0 && dy !== 0) {
        continue;
      }

      const ratio = ((px - x) / width + (py - y) / height) / 2;
      const color = mixColor(start, end, ratio);
      const index = (png.width * py + px) << 2;
      png.data[index] = color.r;
      png.data[index + 1] = color.g;
      png.data[index + 2] = color.b;
      png.data[index + 3] = 255;
    }
  }
}

function fillSolidRect(png, x, y, width, height, color, alpha = 255) {
  for (let py = y; py < y + height; py += 1) {
    for (let px = x; px < x + width; px += 1) {
      const index = (png.width * py + px) << 2;
      png.data[index] = color.r;
      png.data[index + 1] = color.g;
      png.data[index + 2] = color.b;
      png.data[index + 3] = alpha;
    }
  }
}

function createIcon(size) {
  const png = new PNG({ width: size, height: size });
  const bg = hexToRgb("#09090B");
  const start = hexToRgb("#10B981");
  const end = hexToRgb("#2563EB");
  const white = hexToRgb("#FFFFFF");

  fillRoundedRect(png, 0, 0, size, size, Math.round(size * 0.25), bg);

  const inset = Math.round(size * 0.15);
  fillGradientRect(
    png,
    inset,
    inset,
    size - inset * 2,
    size - inset * 2,
    Math.round(size * 0.18),
    start,
    end,
  );

  const lineX = Math.round(size * 0.34);
  const lineW = Math.round(size * 0.32);
  const lineH = Math.max(8, Math.round(size * 0.08));
  fillSolidRect(png, lineX, Math.round(size * 0.35), lineW, lineH, white, 235);
  fillSolidRect(png, lineX, Math.round(size * 0.49), lineW, lineH, white, 184);
  fillSolidRect(png, lineX, Math.round(size * 0.63), Math.round(lineW * 0.52), lineH, white, 133);

  return png;
}

function writeIcon(filename, size) {
  const icon = createIcon(size);
  const output = PNG.sync.write(icon);
  fs.writeFileSync(path.join(publicDir, filename), output);
}

writeIcon("icon-192.png", 192);
writeIcon("icon-512.png", 512);
writeIcon("apple-touch-icon.png", 180);
