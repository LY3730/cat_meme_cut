/**
 * 生成最小的合法 Windows ICO 文件（32x32 单色）
 * 写入到 src-tauri/icons/icon.ico
 */
const fs = require("fs");
const path = require("path");
const outDir = path.join(path.dirname(__filename), "..", "src-tauri", "icons");

// 32x32 32bpp ICO，带 AND 掩码（BMP 高度 64 = 32 图像 + 32 掩码）
// ICONDIR: 6 bytes
const icondir = Buffer.from([0x00, 0x00, 0x01, 0x00, 0x01, 0x00]);
const rowBytes = 32 * 4;  // 128, 已 4 字节对齐
const xorSize = 32 * rowBytes;   // 4096
const andRowBytes = ((32 + 31) / 32) * 4;  // 4
const andSize = 32 * andRowBytes;           // 128
const bmpSize = 40 + xorSize + andSize;    // 4264
const entry = Buffer.alloc(16);
entry[0] = 32; entry[1] = 32;
entry[2] = 0; entry[3] = 0;
entry.writeUInt16LE(1, 4);
entry.writeUInt16LE(32, 6);
entry.writeUInt32LE(bmpSize, 8);
entry.writeUInt32LE(22, 12);

// BITMAPINFOHEADER: height = 64 (XOR + AND)
const bih = Buffer.alloc(40);
bih.writeUInt32LE(40, 0);
bih.writeUInt32LE(32, 4);
bih.writeUInt32LE(64, 8);
bih.writeUInt16LE(1, 12);
bih.writeUInt16LE(32, 14);
bih.writeUInt32LE(0, 16);

// XOR 掩码：32 行，自底向上（BMP 惯例）
const pixels = Buffer.alloc(xorSize);
for (let i = 0; i < xorSize; i += 4) {
  pixels[i] = 255;     // B
  pixels[i + 1] = 128;  // G
  pixels[i + 2] = 0;    // R
  pixels[i + 3] = 255;  // A
}
// AND 掩码：全 0 = 不透明
const andMask = Buffer.alloc(andSize);
andMask.fill(0);

const ico = Buffer.concat([icondir, entry, bih, pixels, andMask]);
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "icon.ico");
fs.writeFileSync(outPath, ico);
console.log("Written", outPath);
