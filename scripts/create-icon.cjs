// 生成占位 PNG 供 tauri icon 使用
const fs = require("fs");
const path = require("path");

// 最小有效 1x1 PNG（tauri icon 会缩放生成各尺寸）
const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const appIconPath = path.join(__dirname, "..", "app-icon.png");
const pngBuffer = Buffer.from(PNG_BASE64, "base64");
fs.writeFileSync(appIconPath, pngBuffer);
console.log("Created app-icon.png - run: npm run tauri icon app-icon.png");
