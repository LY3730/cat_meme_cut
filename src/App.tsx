import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { convertFileSrc } from "@tauri-apps/api/core";
import { Toolbar } from "./components/Toolbar";
import { ResourcePanel } from "./components/ResourcePanel";
import { ImportedPanel } from "./components/ImportedPanel";
import { PropertiesPanel } from "./components/PropertiesPanel";
import { Canvas, type CanvasHandle } from "./components/Canvas";
import { Timeline } from "./components/Timeline";
import type { Layer, Template, Background, DropPayload, ImportedVideo, ImportedImage, ImportedAudio, ProjectFile } from "./types";
import { layerEndTime, CANVAS_W, CANVAS_H } from "./types";

const defaultLayers: Layer[] = [
  { id: "1", trackId: "track_1", type: "text", content: "在这里输入文字", fontId: "default", x: 100, y: 80, fontSize: 32, fill: "#fff", duration: 3, startTime: 0 },
];

const FPS = 30;
const MAX_HISTORY = 50;

export default function App() {
  const [layers, setLayers] = useState<Layer[]>(defaultLayers);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>("1");
  const [activeResourceTab, setActiveResourceTab] = useState<"templates" | "backgrounds" | "fonts">("templates");
  const [currentTime, setCurrentTime] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [importedVideos, setImportedVideos] = useState<ImportedVideo[]>([]);
  const [importedImages, setImportedImages] = useState<ImportedImage[]>([]);
  const [importedAudios, setImportedAudios] = useState<ImportedAudio[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const playIntervalRef = useRef<number | null>(null);
  const audioRefsMap = useRef<Record<string, HTMLAudioElement>>({});
  const [leftSplitRatio, setLeftSplitRatio] = useState(0.66); // 上：资源库，下：已导入
  const isDraggingSplitRef = useRef(false);
  const [historyPast, setHistoryPast] = useState<Layer[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<Layer[][]>([]);
  const [pickColorForLayerId, setPickColorForLayerId] = useState<string | null>(null);

  const totalDuration = useMemo(() => {
    if (layers.length === 0) return 0;
    return Math.max(1, ...layers.map(layerEndTime));
  }, [layers]);

  /** 时间轴刻度最大时长（秒），拨动可超出素材结尾 */
  const rulerMaxSeconds = Math.max(60, Math.ceil(totalDuration) + 30);

  const pushHistory = useCallback((prevLayers: Layer[]) => {
    setHistoryPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prevLayers]);
    setHistoryFuture([]);
  }, []);

  const addLayer = (layer: Omit<Layer, "id">, options?: { trackId?: string }) => {
    const id = String(Date.now());
    const trackId = options?.trackId ?? `track_${id}`;
    setLayers((prev) => {
      pushHistory(prev);
      return [...prev, { ...layer, id, trackId }];
    });
    setSelectedLayerId(id);
  };

  const nextStartTime = useMemo(() => {
    return Math.max(0, ...layers.map((l) => ("startTime" in l && "duration" in l ? l.startTime + l.duration : 0)));
  }, [layers]);

  const addTemplate = (t: Template, pos?: { x: number; y: number }) => {
    const startTime = nextStartTime;
    addLayer({ type: "video", src: t.videoUrl, x: pos?.x ?? 80, y: pos?.y ?? 60, width: 320, height: 180, duration: 5, startTime });
  };

  const addBackground = useCallback(
    (b: Background) => {
      const duration = Math.max(10, Math.ceil(totalDuration));
      addLayer({ type: "background", src: b.thumb, fill: b.fill ?? "#000000", duration, startTime: 0 });
    },
    [totalDuration]
  );

  const updateLayer = (id: string, patch: Partial<Layer>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const removeLayer = useCallback((id: string) => {
    setLayers((prev) => {
      pushHistory(prev);
      return prev.filter((l) => l.id !== id);
    });
    setSelectedLayerId((prev) => (prev === id ? null : prev));
  }, [pushHistory]);

  const moveLayer = (id: string, direction: "up" | "down") => {
    setLayers((prev) => {
      const i = prev.findIndex((l) => l.id === id);
      if (i < 0) return prev;
      const j = direction === "up" ? i - 1 : i + 1;
      if (j < 0 || j >= prev.length) return prev;
      pushHistory(prev);
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };

  const handleNew = useCallback(() => {
    setLayers([{ id: "1", type: "text", content: "在这里输入文字", fontId: "default", x: 100, y: 80, fontSize: 32, fill: "#fff", duration: 3, startTime: 0 }]);
    setSelectedLayerId("1");
    setCurrentTime(0);
  }, []);

  const handleImportVideo = useCallback(async () => {
    try {
      const paths = await invoke<string[]>("open_video_dialog");
      const newVideos: ImportedVideo[] = [];
      for (const path of paths) {
        const src = convertFileSrc(path);
        const name = path.split(/[/\\]/).pop() || "未命名视频";
        const id = `imported-${Date.now()}-${Math.random()}`;
        newVideos.push({ id, path, src, name });
      }
      setImportedVideos((prev) => [...prev, ...newVideos]);
    } catch (e) {
      console.error("导入失败:", e);
    }
  }, []);

  const handleImportImage = useCallback(async () => {
    try {
      const paths = await invoke<string[]>("open_image_dialog");
      const newImages: ImportedImage[] = [];
      for (const path of paths) {
        const src = convertFileSrc(path);
        const name = path.split(/[/\\]/).pop() || "未命名图片";
        const id = `imported-img-${Date.now()}-${Math.random()}`;
        newImages.push({ id, path, src, name });
      }
      setImportedImages((prev) => [...prev, ...newImages]);
    } catch (e) {
      console.error("导入失败:", e);
    }
  }, []);

  const handleImportAudio = useCallback(async () => {
    try {
      const paths = await invoke<string[]>("open_audio_dialog");
      const newAudios: ImportedAudio[] = [];
      for (const path of paths) {
        const src = convertFileSrc(path);
        const name = path.split(/[/\\]/).pop() || "未命名音频";
        const id = `imported-audio-${Date.now()}-${Math.random()}`;
        newAudios.push({ id, path, src, name });
      }
      setImportedAudios((prev) => [...prev, ...newAudios]);
    } catch (e) {
      console.error("导入失败:", e);
    }
  }, []);

  const handleSaveProject = useCallback(async () => {
    try {
      const project: ProjectFile = {
        version: 1,
        layers,
        importedVideos: importedVideos.map((v) => ({ id: v.id, path: v.path, name: v.name })),
        importedImages: importedImages.map((i) => ({ id: i.id, path: i.path, name: i.name })),
        importedAudios: importedAudios.map((a) => ({ id: a.id, path: a.path, name: a.name })),
      };
      const path = await invoke<string | null>("save_project_file", { projectJson: JSON.stringify(project) });
      if (path) console.log("项目已保存:", path);
    } catch (e) {
      console.error("保存失败:", e);
      alert(`保存失败: ${String(e)}`);
    }
  }, [layers, importedVideos, importedImages, importedAudios]);

  const handleOpenProject = useCallback(async () => {
    try {
      const content = await invoke<string | null>("open_project_file");
      if (!content) return;
      const project = JSON.parse(content) as ProjectFile;
      if (!project.version || !Array.isArray(project.layers)) {
        alert("无效的项目文件");
        return;
      }
      setLayers(project.layers);
      setImportedVideos(
        (project.importedVideos || []).map((v) => ({
          ...v,
          src: convertFileSrc(v.path),
        }))
      );
      setImportedImages(
        (project.importedImages || []).map((i) => ({
          ...i,
          src: convertFileSrc(i.path),
        }))
      );
      setImportedAudios(
        (project.importedAudios || []).map((a) => ({
          ...a,
          src: convertFileSrc(a.path),
        }))
      );
      setCurrentTime(0);
      setSelectedLayerId(project.layers.length > 0 ? project.layers[0].id : null);
    } catch (e) {
      console.error("打开失败:", e);
      alert(`打开失败: ${String(e)}`);
    }
  }, []);

  const addImportedVideoToTimeline = useCallback((video: ImportedVideo, options?: { startTime?: number; x?: number; y?: number }) => {
    const startTime = options?.startTime ?? nextStartTime;
    const defaultDuration = 5;
    addLayer({ type: "video", src: video.src, path: video.path, x: options?.x ?? 80, y: options?.y ?? 60, width: 320, height: 180, duration: defaultDuration, startTime });
  }, [nextStartTime]);

  const addImportedImageToProject = useCallback((img: ImportedImage, options?: { startTime?: number; x?: number; y?: number }) => {
    const startTime = options?.startTime ?? nextStartTime;
    addLayer({
      type: "image",
      src: img.src,
      x: options?.x ?? 100,
      y: options?.y ?? 100,
      width: 320,
      height: 180,
      duration: 10,
      startTime,
    });
  }, [nextStartTime]);

  const addImportedAudioToTimeline = useCallback((audio: ImportedAudio, options?: { startTime?: number }) => {
    const startTime = options?.startTime ?? nextStartTime;
    addLayer({
      type: "audio",
      src: audio.src,
      path: audio.path,
      startTime,
      duration: 10,
      volume: 1,
    });
  }, [nextStartTime]);

  const onDropOnCanvas = useCallback(
    (data: DropPayload, point: { x: number; y: number }) => {
      if (data.type === "template") addTemplate(data.payload, point);
      else if (data.type === "background") addBackground(data.payload);
      else if (data.type === "font") addLayer({ type: "text", content: "文字", fontId: data.payload.id, x: point.x, y: point.y, fontSize: 32, fill: "#fff", duration: 5, startTime: nextStartTime });
      else if (data.type === "imported") addImportedVideoToTimeline(data.payload, { x: point.x, y: point.y });
      else if (data.type === "imported_image") addImportedImageToProject(data.payload, { x: point.x, y: point.y });
      else if (data.type === "imported_audio") addImportedAudioToTimeline(data.payload);
    },
    [nextStartTime, addImportedVideoToTimeline, addImportedImageToProject, addImportedAudioToTimeline, addBackground]
  );

  const onDropOnTimeline = useCallback(
    (data: DropPayload, time: number) => {
      const t = Math.max(0, time);
      if (data.type === "template") addLayer({ type: "video", src: data.payload.videoUrl, x: 80, y: 60, width: 320, height: 180, duration: 5, startTime: t });
      else if (data.type === "background") addBackground(data.payload);
      else if (data.type === "font") addLayer({ type: "text", content: "文字", fontId: data.payload.id, x: 100, y: 80, fontSize: 32, fill: "#fff", duration: 5, startTime: t });
      else if (data.type === "imported") addImportedVideoToTimeline(data.payload, { startTime: t });
      else if (data.type === "imported_image") addImportedImageToProject(data.payload, { startTime: t });
      else if (data.type === "imported_audio") addImportedAudioToTimeline(data.payload, { startTime: t });
    },
    [addImportedVideoToTimeline, addImportedImageToProject, addImportedAudioToTimeline, addBackground]
  );

  const handlePlayPause = useCallback(() => {
    setIsPlaying((prev) => {
      if (!prev) {
        // 开始播放
        const interval = setInterval(() => {
          setCurrentTime((t) => {
            const next = t + 1 / FPS;
            if (next >= totalDuration) {
              // 到结尾：停止播放并清理定时器
              if (playIntervalRef.current) {
                clearInterval(playIntervalRef.current);
                playIntervalRef.current = null;
              }
              setIsPlaying(false);
              return totalDuration;
            }
            return next;
          });
        }, 1000 / FPS);
        playIntervalRef.current = interval as unknown as number;
      } else {
        // 停止播放
        if (playIntervalRef.current) {
          clearInterval(playIntervalRef.current);
          playIntervalRef.current = null;
        }
      }
      return !prev;
    });
  }, [totalDuration]);

  const handleSplitDragStart = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingSplitRef.current = true;
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  }, []);

  const handleSplitDragMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSplitRef.current) return;
    const col = (e.currentTarget.parentElement as HTMLElement | null);
    if (!col) return;
    const rect = col.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const ratio = Math.max(0.4, Math.min(0.85, y / rect.height));
    setLeftSplitRatio(ratio);
  }, []);

  const handleSplitDragEnd = useCallback(() => {
    isDraggingSplitRef.current = false;
  }, []);

  useEffect(() => {
    return () => {
      if (playIntervalRef.current) {
        clearInterval(playIntervalRef.current);
      }
    };
  }, []);

  // 音轨预览：根据 currentTime / isPlaying 同步各 audio 层
  const audioLayers = useMemo(() => layers.filter((l): l is Layer & { type: "audio" } => l.type === "audio"), [layers]);
  useEffect(() => {
    audioLayers.forEach((layer) => {
      const el = audioRefsMap.current[layer.id];
      if (!el) return;
      const start = layer.startTime;
      const end = start + layer.duration;
      const inRange = currentTime >= start && currentTime < end;
      if (inRange) {
        const t = Math.max(0, currentTime - start);
        if (Math.abs(el.currentTime - t) > 0.15) el.currentTime = t;
        el.volume = layer.volume ?? 1;
        if (isPlaying) el.play().catch(() => {});
      } else {
        el.pause();
        el.currentTime = 0;
      }
    });
  }, [currentTime, isPlaying, audioLayers]);

  const trimToPlayhead = useCallback((id: string, keepLeft: boolean) => {
    setLayers((prev) => {
      const layer = prev.find((l) => l.id === id);
      if (!layer || !("startTime" in layer) || !("duration" in layer)) return prev;
      const start = layer.startTime;
      const end = start + layer.duration;
      if (currentTime <= start || currentTime >= end) return prev;
      pushHistory(prev);
      return prev.map((l) => {
        if (l.id !== id) return l;
        if (keepLeft) {
          return { ...l, duration: currentTime - start };
        }
        return { ...l, startTime: currentTime, duration: end - currentTime };
      });
    });
  }, [currentTime, pushHistory]);

  const splitLayer = useCallback((id: string, time: number) => {
    setLayers((prev) => {
      const layer = prev.find((l) => l.id === id);
      if (!layer || !("startTime" in layer) || !("duration" in layer)) return prev;
      const layerStart = layer.startTime;
      const layerEnd = layerStart + layer.duration;
      if (time <= layerStart || time >= layerEnd) return prev;

      const firstDuration = time - layerStart;
      const secondStart = time;
      const secondDuration = layerEnd - time;
      const trackId = "trackId" in layer ? layer.trackId : undefined;

      pushHistory(prev);
      const newLayers = prev.filter((l) => l.id !== id);
      const firstLayer = { ...layer, duration: firstDuration, trackId: trackId ?? layer.id };
      const secondLayer = { ...layer, id: `${id}-split-${Date.now()}`, startTime: secondStart, duration: secondDuration, trackId: trackId ?? layer.id };
      const insertIndex = prev.findIndex((l) => l.id === id);
      newLayers.splice(insertIndex, 0, firstLayer, secondLayer);
      return newLayers;
    });
  }, [pushHistory]);

  const handleUndo = useCallback(() => {
    if (historyPast.length === 0) return;
    const restored = historyPast[historyPast.length - 1];
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [layers, ...f]);
    setLayers(restored);
  }, [historyPast, layers]);

  const handleRedo = useCallback(() => {
    if (historyFuture.length === 0) return;
    const restored = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p, layers]);
    setLayers(restored);
  }, [historyFuture, layers]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT") return;
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedLayerId) {
          e.preventDefault();
          removeLayer(selectedLayerId);
        }
        return;
      }
      if (e.key === " ") {
        e.preventDefault();
        handlePlayPause();
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setCurrentTime((t) => Math.max(0, t - 1));
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setCurrentTime((t) => Math.min(rulerMaxSeconds, t + 1));
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "y") {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedLayerId, removeLayer, handlePlayPause, handleUndo, handleRedo, rulerMaxSeconds]);

  const canvasRef = useRef<CanvasHandle | null>(null);

  const handlePickColor = useCallback(
    (color: string) => {
      if (!pickColorForLayerId) return;
      const layer = layers.find((l) => l.id === pickColorForLayerId);
      if (layer?.type === "video") {
        updateLayer(pickColorForLayerId, {
          chromaKey: {
            enabled: layer.chromaKey?.enabled ?? true,
            color,
            threshold: layer.chromaKey?.threshold ?? 50,
          },
        });
      }
      setPickColorForLayerId(null);
    },
    [pickColorForLayerId, layers, updateLayer]
  );

  const handleExport = useCallback(async () => {
    const handle = canvasRef.current;
    const canvas = handle?.canvas;
    if (!handle?.drawFrame || !canvas) return;
    setIsExporting(true);
    try {
      const stream = canvas.captureStream(FPS);
      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2500000 });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = async () => {
          const dataUrl = reader.result as string;
          const b64 = dataUrl.split(",")[1];
          if (!b64) return;
          try {
            const path = await invoke<string | null>("export_video", { dataBase64: b64 });
            if (path) console.log("已导出视频:", path);
          } catch (e) {
            console.error("导出失败:", e);
          } finally {
            setIsExporting(false);
          }
        };
      };
      recorder.start(100);
      const frameDuration = 1 / FPS;
      for (let t = 0; t < totalDuration; t += frameDuration) {
        handle.drawFrame(t);
        await new Promise((r) => setTimeout(r, 1000 / FPS));
      }
      recorder.stop();
    } catch (e) {
      console.error("导出失败:", e);
      setIsExporting(false);
    }
  }, [totalDuration]);

  const buildExportLayers = useCallback(() => {
    return layers.map((l) => {
      if (l.type === "background") {
        return { type: "background" as const, fill: l.fill, duration: l.duration, start_time: l.startTime };
      }
      if (l.type === "video") {
        return {
          type: "video" as const,
          path: l.path ?? "",
          x: l.x,
          y: l.y,
          width: l.width,
          height: l.height,
          duration: l.duration,
          start_time: l.startTime,
          chroma_key: l.chromaKey ? {
            enabled: l.chromaKey.enabled,
            color: l.chromaKey.color,
            threshold: l.chromaKey.threshold,
          } : null,
        };
      }
      if (l.type === "text") {
        return {
          type: "text" as const,
          content: l.content,
          x: l.x,
          y: l.y,
          font_size: l.fontSize,
          fill: l.fill,
          duration: l.duration,
          start_time: l.startTime,
        };
      }
      if (l.type === "audio") {
        return {
          type: "audio" as const,
          path: l.path ?? "",
          start_time: l.startTime,
          duration: l.duration,
          volume: l.volume ?? 1,
        };
      }
      return null;
    }).filter(Boolean);
  }, [layers]);

  const handleExportFfmpeg = useCallback(async () => {
    setIsExporting(true);
    try {
      const payload = buildExportLayers();
      const path = await invoke<string | null>("export_mp4_builtin", { layers: payload });
      if (path) {
        console.log("已导出 MP4:", path);
        alert("导出成功！");
      }
    } catch (e) {
      console.error("导出失败:", e);
      alert(`导出失败: ${String(e)}`);
    } finally {
      setIsExporting(false);
    }
  }, [buildExportLayers]);

  return (
    <div className="app">
      {/* 隐藏的 audio 元素，用于音轨预览播放 */}
      <div style={{ position: "absolute", left: -9999, width: 0, height: 0, overflow: "hidden" }} aria-hidden>
        {audioLayers.map((l) => (
          <audio
            key={l.id}
            ref={(el) => {
              if (el) audioRefsMap.current[l.id] = el;
              else delete audioRefsMap.current[l.id];
            }}
            src={l.src}
            preload="metadata"
          />
        ))}
      </div>
      <Toolbar
        onExport={handleExport}
        onExportFfmpeg={handleExportFfmpeg}
        onImportVideo={handleImportVideo}
        onImportImage={handleImportImage}
        onImportAudio={handleImportAudio}
        onNew={handleNew}
        onSaveProject={handleSaveProject}
        onOpenProject={handleOpenProject}
        isExporting={isExporting}
      />
      <div className="main">
        <div className="left-column">
          <div style={{ flex: leftSplitRatio, minHeight: 0, display: "flex" }}>
          <ResourcePanel
            activeTab={activeResourceTab}
            onTabChange={setActiveResourceTab}
            onSelectTemplate={addTemplate}
            onSelectBackground={addBackground}
            onSelectFont={(f) => {
              const sel = layers.find((l) => l.id === selectedLayerId);
              if (sel?.type === "text") updateLayer(selectedLayerId!, { fontId: f.id });
              else addLayer({ type: "text", content: "文字", fontId: f.id, x: 100, y: 80, fontSize: 32, fill: "#fff", duration: 5, startTime: nextStartTime });
            }}
          />
          </div>
          <div
            className="left-splitter"
            onPointerDown={handleSplitDragStart}
            onPointerMove={handleSplitDragMove}
            onPointerUp={handleSplitDragEnd}
            onPointerCancel={handleSplitDragEnd}
          />
          <div style={{ flex: 1 - leftSplitRatio, minHeight: 0, display: "flex" }}>
          <ImportedPanel
            importedVideos={importedVideos}
            importedImages={importedImages}
            importedAudios={importedAudios}
            onAddImportedVideo={addImportedVideoToTimeline}
            onAddImportedImage={addImportedImageToProject}
            onAddImportedAudio={addImportedAudioToTimeline}
          />
          </div>
        </div>
        <div className="center">
          <div className="preview-topbar">
            <button type="button" className="play-btn" onClick={handlePlayPause}>
              {isPlaying ? "⏸ 暂停" : "▶ 播放"}
            </button>
          </div>
          <Canvas
            ref={canvasRef}
            layers={layers}
            currentTime={currentTime}
            selectedLayerId={selectedLayerId}
            onSelectLayer={setSelectedLayerId}
            onUpdateLayer={updateLayer}
            onDrop={onDropOnCanvas}
            pickColorMode={pickColorForLayerId !== null}
            onPickColor={handlePickColor}
          />
          <Timeline
            layers={layers}
            selectedLayerId={selectedLayerId}
            currentTime={currentTime}
            totalDuration={totalDuration}
            rulerMaxSeconds={rulerMaxSeconds}
            isPlaying={isPlaying}
            onSeek={setCurrentTime}
            onSelectLayer={setSelectedLayerId}
            onRemoveLayer={removeLayer}
            onUpdateLayer={updateLayer}
            onMoveLayer={moveLayer}
            onSplitLayer={splitLayer}
            onTrimToPlayhead={trimToPlayhead}
            onDrop={onDropOnTimeline}
          />
        </div>
        <PropertiesPanel
          layer={layers.find((l) => l.id === selectedLayerId) ?? null}
          onUpdateLayer={updateLayer}
          onStartPickColor={selectedLayerId ? () => setPickColorForLayerId(selectedLayerId) : undefined}
          pickColorMode={pickColorForLayerId !== null}
        />
      </div>
    </div>
  );
}
