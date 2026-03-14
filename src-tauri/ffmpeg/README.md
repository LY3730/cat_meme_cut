# FFmpeg 打包说明

如需内置 MP4 导出功能，请将 `ffmpeg.exe` 放在此目录下。

## 获取 ffmpeg.exe

1. 访问 https://ffmpeg.org/download.html
2. 下载 Windows 版本的 ffmpeg（推荐使用 gyan.dev 的构建版本：https://www.gyan.dev/ffmpeg/builds/）
3. 解压后找到 `ffmpeg.exe`
4. 将 `ffmpeg.exe` 复制到此目录（`src-tauri/ffmpeg/`）

## 打包时包含 ffmpeg

打包时，Tauri 会自动将此目录下的 `ffmpeg.exe` 包含到应用资源中。

## 运行时查找顺序

应用会按以下顺序查找 ffmpeg：
1. 应用目录下的 `ffmpeg.exe`（打包的资源）
2. 系统 PATH 中的 `ffmpeg`

如果都找不到，导出功能将不可用。
