import { useState, useCallback } from "react";
import type { DropPayload, ImportedVideo, ImportedImage, ImportedAudio } from "../types";

type ImportedTab = "video" | "image" | "audio";

interface ImportedPanelProps {
  importedVideos: ImportedVideo[];
  importedImages: ImportedImage[];
  importedAudios: ImportedAudio[];
  onAddImportedVideo: (video: ImportedVideo) => void;
  onAddImportedImage: (img: ImportedImage) => void;
  onAddImportedAudio: (audio: ImportedAudio) => void;
}

export function ImportedPanel({
  importedVideos,
  importedImages,
  importedAudios,
  onAddImportedVideo,
  onAddImportedImage,
  onAddImportedAudio,
}: ImportedPanelProps) {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<ImportedTab>("video");

  const handleDragStart = useCallback((e: React.DragEvent, data: DropPayload) => {
    const json = JSON.stringify(data);
    e.dataTransfer.setData("application/json", json);
    e.dataTransfer.setData("text/plain", json);
    e.dataTransfer.effectAllowed = "copy";
  }, []);

  const totalCount = importedVideos.length + importedImages.length + importedAudios.length;

  return (
    <div className="imported-panel">
      <div className="imported-panel-header">
        <span>已导入素材 ({totalCount})</span>
      </div>
      <div className="imported-panel-tabs">
        <button
          type="button"
          className={activeTab === "video" ? "active" : ""}
          onClick={() => setActiveTab("video")}
        >
          视频 ({importedVideos.length})
        </button>
        <button
          type="button"
          className={activeTab === "image" ? "active" : ""}
          onClick={() => setActiveTab("image")}
        >
          图片 ({importedImages.length})
        </button>
        <button
          type="button"
          className={activeTab === "audio" ? "active" : ""}
          onClick={() => setActiveTab("audio")}
        >
          音频 ({importedAudios.length})
        </button>
      </div>
      <div className="imported-panel-search">
        <input
          type="text"
          placeholder="搜索..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="imported-panel-list">
        {activeTab === "video" && (
          importedVideos.length === 0 ? (
            <div className="imported-empty">暂无导入的视频</div>
          ) : (
            importedVideos
              .filter((v) => !search || v.name.includes(search))
              .map((v) => (
                <div
                  key={v.id}
                  className="imported-item"
                  draggable
                  onClick={() => onAddImportedVideo(v)}
                  onKeyDown={(e) => e.key === "Enter" && onAddImportedVideo(v)}
                  onDragStart={(e) => handleDragStart(e, { type: "imported", payload: v })}
                  role="button"
                  tabIndex={0}
                >
                  <video
                    className="imported-thumb"
                    src={v.src}
                    preload="metadata"
                    muted
                    playsInline
                    onLoadedMetadata={(e) => {
                      const video = e.currentTarget;
                      video.currentTime = Math.min(1, video.duration / 2);
                    }}
                  />
                  <span className="imported-name">{v.name}</span>
                </div>
              ))
          )
        )}
        {activeTab === "image" && (
          importedImages.length === 0 ? (
            <div className="imported-empty">暂无导入的图片</div>
          ) : (
            importedImages
              .filter((i) => !search || i.name.includes(search))
              .map((i) => (
                <div
                  key={i.id}
                  className="imported-item"
                  draggable
                  onClick={() => onAddImportedImage(i)}
                  onKeyDown={(e) => e.key === "Enter" && onAddImportedImage(i)}
                  onDragStart={(e) => handleDragStart(e, { type: "imported_image", payload: i })}
                  role="button"
                  tabIndex={0}
                >
                  <img className="imported-thumb" src={i.src} alt="" />
                  <span className="imported-name">{i.name}</span>
                </div>
              ))
          )
        )}
        {activeTab === "audio" && (
          importedAudios.length === 0 ? (
            <div className="imported-empty">暂无导入的音频</div>
          ) : (
            importedAudios
              .filter((a) => !search || a.name.includes(search))
              .map((a) => (
                <div
                  key={a.id}
                  className="imported-item"
                  draggable
                  onClick={() => onAddImportedAudio(a)}
                  onKeyDown={(e) => e.key === "Enter" && onAddImportedAudio(a)}
                  onDragStart={(e) => handleDragStart(e, { type: "imported_audio", payload: a })}
                  role="button"
                  tabIndex={0}
                >
                  <span className="imported-thumb imported-thumb-audio">♪</span>
                  <span className="imported-name">{a.name}</span>
                </div>
              ))
          )
        )}
      </div>
    </div>
  );
}
