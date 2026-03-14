interface ToolbarProps {
  onExport: () => void;
  onExportFfmpeg: () => void;
  onImportVideo: () => void;
  onImportImage: () => void;
  onImportAudio: () => void;
  onNew: () => void;
  onSaveProject: () => void;
  onOpenProject: () => void;
  isExporting?: boolean;
}

export function Toolbar({
  onExport,
  onExportFfmpeg,
  onImportVideo,
  onImportImage,
  onImportAudio,
  onNew,
  onSaveProject,
  onOpenProject,
  isExporting,
}: ToolbarProps) {
  return (
    <header className="toolbar">
      <div className="toolbar-left">
        <span className="app-title">猫 meme 创作室</span>
        <nav className="toolbar-nav">
          <button type="button" onClick={onNew}>
            新建
          </button>
          <button type="button" onClick={onSaveProject}>
            保存项目
          </button>
          <button type="button" onClick={onOpenProject}>
            打开项目
          </button>
          <button type="button" onClick={onImportVideo}>
            导入视频
          </button>
          <button type="button" onClick={onImportImage}>
            导入图片
          </button>
          <button type="button" onClick={onImportAudio}>
            导入音频
          </button>
        </nav>
      </div>
      <div className="toolbar-right">
        <button
          type="button"
          className="btn-export btn-export-primary"
          onClick={onExportFfmpeg}
          disabled={!!isExporting}
          title="导出 MP4 视频"
        >
          {isExporting ? "导出中…" : "导出 MP4"}
        </button>
      </div>
    </header>
  );
}
