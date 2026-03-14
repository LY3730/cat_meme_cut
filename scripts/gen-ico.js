/**
 * 生成最小的合法 Windows ICO 文件（32x32 单色）
 * 写入到 src-tauri/icons/icon.ico
 */
const fs = require("fs");
const path = require("path");

// 最小 32x32 32bpp ICO 结构（简化：单帧）
// ICONDIR: 6 bytes
const icondir = Buffer.from([0x00, 0x00, 0x01, 0x00, 0x01, 0x00]);
// ICONDIRENTRY: 16 bytes (32x32, 32bpp)
const bmpSize = 40 + 32 * 32 * 4; // BITMAPINFOHEADER 40 + 32*32*4
const entry = Buffer.alloc(16);
entry[0] = 32; entry[1] = 32;  // width, height
entry[2] = 0; entry[3] = 0;    // color count, reserved
entry.writeUInt16LE(1, 4);     // planes
entry.writeUInt16LE(32, 6);   // bit count
entry.writeUInt32LE(bmpSize, 8);
entry.writeUInt32LE(22, 12);  // offset to image data

// BITMAPINFOHEADER 40 bytes (height negative = top-down)
const bih = Buffer.alloc(40);
bih.writeUInt32LE(40, 0);           // size
bih.writeUInt32LE(32, 4);           // width
bih.writeInt32LE(-32, 8);           // height (negative = top-down, no AND mask)
bih.writeUInt16LE(1, 12);          // planes
bih.writeUInt16LE(32, 14);         // bit count
bih.writeUInt32LE(0, 16);          // compression

// 像素数据：32*32*4，简单蓝色
const pixels = Buffer.alloc(32 * 32 * 4);
for (let i = 0; i < 32 * 32 * 4; i += 4) {
  pixels[i] = 255;     // B
  pixels[i + 1] = 128; // G
  pixels[i + 2] = 0;   // R
  pixels[i + 3] = 255; // A
}

const ico = Buffer.concat([icondir, entry, bih, pixels]);
const outPath = path.join(__dirname, "..", "src-tauri", "icons", "icon.ico");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, ico);
console.log("Written", outPath);
