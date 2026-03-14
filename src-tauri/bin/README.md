# 内置 FFmpeg（二进制）放这里

把以下文件放到本目录（随安装包一起打包，用户无需安装 ffmpeg）：

- `ffmpeg.exe`
- `ffprobe.exe`

建议下载来源（Windows builds）：
- `https://www.gyan.dev/ffmpeg/builds/`

放好后再运行：

```powershell
npm run tauri dev
```

> 注意：`src-tauri/tauri.conf.json` 已配置把这两个文件作为 `bundle.resources` 打包。缺文件会导致构建失败。

