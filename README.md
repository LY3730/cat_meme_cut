# 猫 meme 创作室

面向 Windows 的桌面端猫 meme 类视频创作工具，界面类似剪辑软件但更简单易用。

## 功能

- **导入视频**：工具栏「导入视频」选择本地视频文件（mp4/webm/mov 等），自动加入时间轴
- **模板库**：猫 meme 视频素材，点击即可加入时间轴（视频层）
- **背景板 / 字体库**：多种背景色与字体，一键应用
- **剪辑**：横向时间轴显示所有图层，可拖拽调整位置、拖拽边缘调整时长
- **画中画**：视频图层可在预览框直接拖拽调整位置，或选择预设布局
- **扣绿幕**：视频图层支持一键扣绿幕，可调整颜色和阈值
- **导出 MP4**：内置 MP4 导出功能，优先使用打包的 ffmpeg.exe，无需单独安装

## 环境要求

- Node.js 18+
- [Rust](https://www.rust-lang.org/tools/install)（Tauri 构建需要）
- Windows 10/11（主要目标平台）
- **ffmpeg**（可选）：如需内置 MP4 导出，请下载 [ffmpeg.exe](https://ffmpeg.org/download.html) 并放在 `src-tauri/ffmpeg/` 目录下，打包时会自动包含

## 安装与运行

```bash
cd cat-meme-studio
npm install
npm run tauri dev
```

首次运行会编译 Rust，可能需要几分钟。

## 打包为 exe

### 内置 MP4 导出（推荐）

1. 下载 [ffmpeg.exe](https://ffmpeg.org/download.html)（Windows 版本）
2. 创建目录 `src-tauri/ffmpeg/`
3. 将 `ffmpeg.exe` 放入该目录
4. 运行打包：

```bash
npm run tauri build
```

打包后的应用会包含 `ffmpeg.exe`，无需用户单独安装。

### 不使用内置 ffmpeg

如果未放置 `ffmpeg.exe`，应用会尝试从系统 PATH 查找 ffmpeg。如果找不到，导出功能将不可用。

产物在 `src-tauri/target/release/` 下。

## 项目结构

```
cat-meme-studio/
├── src/                 # 前端 React
│   ├── components/      # 工具栏、资源库、画布、时间轴
│   ├── data/            # 模板/背景/字体数据
│   └── types.ts         # 类型与画中画预设
├── src-tauri/
│   ├── src/lib.rs       # 导入对话框、导出 WebM、导出 ffmpeg
│   └── ...
└── package.json
```

## 使用说明++

1. **导入**：点「导入视频」选本地文件，或从模板库添加素材。
2. **剪辑**：在横向时间轴上拖拽图层调整位置，拖拽边缘调整时长。
3. **画中画**：选中视频图层后，可在预览框直接拖拽调整位置，或在右侧属性面板精确设置坐标。
4. **扣绿幕**：选中视频图层，在右侧属性面板启用「扣绿幕」，选择颜色和调整阈值。
5. **导出**：点击「导出 MP4」按钮，选择保存位置即可。
