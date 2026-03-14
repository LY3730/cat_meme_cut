import { useRef, useEffect, forwardRef, useImperativeHandle, useCallback, useState } from "react";
import type { Layer, DropPayload } from "../types";
import { fonts } from "../data/resources";
import { layerStartTime, layerEndTime, CANVAS_W, CANVAS_H } from "../types";

const W = CANVAS_W;
const H = CANVAS_H;

function isActiveAt(layer: Layer, time: number): boolean {
  const start = layerStartTime(layer);
  const end = layerEndTime(layer);
  return time >= start && time < end;
}

function applyChromaKey(
  imageData: ImageData,
  color: string,
  threshold: number
): ImageData {
  const data = imageData.data;
  const [r, g, b] = parseColor(color);
  const thresholdSq = threshold * threshold;

  for (let i = 0; i < data.length; i += 4) {
    const dr = data[i] - r;
    const dg = data[i + 1] - g;
    const db = data[i + 2] - b;
    const distSq = dr * dr + dg * dg + db * db;

    if (distSq < thresholdSq) {
      data[i + 3] = 0;
    }
  }

  return imageData;
}

function parseColor(color: string): [number, number, number] {
  const hex = color.trim().replace("#", "");
  if (hex.length === 3) {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    return [r, g, b];
  }
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return [r, g, b];
}

interface CanvasProps {
  layers: Layer[];
  currentTime: number;
  selectedLayerId: string | null;
  onSelectLayer: (id: string | null) => void;
  onUpdateLayer: (id: string, patch: Partial<Layer>) => void;
  onDrop?: (data: DropPayload, point: { x: number; y: number }) => void;
  /** 从画面取色模式：为 true 时点击画布会取色并调用 onPickColor */
  pickColorMode?: boolean;
  onPickColor?: (color: string) => void;
}

export interface CanvasHandle {
  canvas: HTMLCanvasElement | null;
  drawFrame: (time: number) => void;
}

export const Canvas = forwardRef<CanvasHandle, CanvasProps>(function Canvas(
  { layers, currentTime, selectedLayerId, onSelectLayer, onUpdateLayer, onDrop, pickColorMode, onPickColor },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRefsMap = useRef<Record<string, HTMLVideoElement>>({});
  const imageCache = useRef<Record<string, HTMLImageElement>>({});
  const [draggingLayerId, setDraggingLayerId] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number; layerX: number; layerY: number } | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const setVideoRef = useCallback((id: string, el: HTMLVideoElement | null) => {
    if (el) videoRefsMap.current[id] = el;
    else delete videoRefsMap.current[id];
  }, []);

  useEffect(() => {
    layers.forEach((l) => {
      if (l.type === "image" && !imageCache.current[l.id]) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => { imageCache.current[l.id] = img; };
        img.src = (l as { src: string }).src;
      }
    });
  }, [layers]);

  const drawFrame = useCallback(
    (time: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      canvas.width = W;
      canvas.height = H;

      const bg = layers.find((l) => l.type === "background" && isActiveAt(l, time));
      if (bg && bg.type === "background") {
        ctx.fillStyle = bg.fill;
      } else {
        ctx.fillStyle = "#000000"; // 默认黑色背景
      }
      ctx.fillRect(0, 0, W, H);

      const ordered = layers.filter((l) => l.type !== "background" && l.type !== "audio" && isActiveAt(l, time));
      for (const layer of ordered) {
        if (layer.type === "image") {
          const img = imageCache.current[layer.id];
          if (img?.complete) ctx.drawImage(img, layer.x, layer.y, layer.width, layer.height);
        } else if (layer.type === "video") {
          const video = videoRefsMap.current[layer.id];
          if (video) {
            // 确保视频已加载
            if (video.readyState < 2) {
              video.load();
            }
            if (video.readyState >= 2) {
              const t = Math.max(0, Math.min(time - layer.startTime, layer.duration));
              // 只在时间变化时更新currentTime，避免频繁设置
              if (Math.abs(video.currentTime - t) > 0.1) {
                video.currentTime = t;
              }
              ctx.save();
              ctx.translate(layer.x, layer.y);
              if (layer.chromaKey?.enabled) {
                const tempCanvas = document.createElement("canvas");
                tempCanvas.width = layer.width;
                tempCanvas.height = layer.height;
                const tempCtx = tempCanvas.getContext("2d");
                if (tempCtx) {
                  tempCtx.drawImage(video, 0, 0, layer.width, layer.height);
                  const imageData = tempCtx.getImageData(0, 0, layer.width, layer.height);
                  const keyed = applyChromaKey(imageData, layer.chromaKey.color, layer.chromaKey.threshold);
                  tempCtx.putImageData(keyed, 0, 0);
                  ctx.drawImage(tempCanvas, 0, 0);
                }
              } else {
                ctx.drawImage(video, 0, 0, layer.width, layer.height);
              }
              ctx.restore();
            }
          }
        } else if (layer.type === "text") {
          const font = fonts.find((f) => f.id === layer.fontId) ?? fonts[0];
          ctx.font = `${layer.fontSize}px ${font.family}`;
          ctx.fillStyle = layer.fill;
          ctx.fillText(layer.content, layer.x, layer.y + layer.fontSize);
        }
      }

      // 选中图层时绘制编辑边框（文字/图片/视频）
      if (selectedLayerId) {
        const sel = layers.find((l) => l.id === selectedLayerId);
        if (sel && isActiveAt(sel, time)) {
          ctx.strokeStyle = "#0af";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          if (sel.type === "text") {
            const font = fonts.find((f) => f.id === sel.fontId) ?? fonts[0];
            ctx.font = `${sel.fontSize}px ${font.family}`;
            const w = Math.ceil(ctx.measureText(sel.content).width);
            ctx.strokeRect(sel.x, sel.y, w, sel.fontSize);
          } else if (sel.type === "image" || sel.type === "video") {
            ctx.strokeRect(sel.x, sel.y, sel.width, sel.height);
          }
          ctx.setLineDash([]);
        }
      }
    },
    [layers, selectedLayerId]
  );

  useEffect(() => {
    drawFrame(currentTime);
  }, [currentTime, drawFrame]);

  useImperativeHandle(
    ref,
    () => ({
      canvas: canvasRef.current,
      drawFrame,
    }),
    [drawFrame]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const scaleX = W / rect.width;
      const scaleY = H / rect.height;
      const px = Math.max(0, Math.min(W - 1, x * scaleX));
      const py = Math.max(0, Math.min(H - 1, y * scaleY));

      if (pickColorMode && onPickColor && canvasRef.current) {
        const ctx = canvasRef.current.getContext("2d");
        if (ctx) {
          const imageData = ctx.getImageData(Math.floor(px), Math.floor(py), 1, 1);
          const r = imageData.data[0];
          const g = imageData.data[1];
          const b = imageData.data[2];
          const hex = "#" + [r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("");
          onPickColor(hex);
        }
        return;
      }

      const hit = [...layers].reverse().find((l) => {
        if (l.type === "background") return false;
        if (!isActiveAt(l, currentTime)) return false;
        if (l.type === "image" || l.type === "video") {
          return px >= l.x && px <= l.x + l.width && py >= l.y && py <= l.y + l.height;
        }
        if (l.type === "text") {
          const padding = Math.max(20, l.fontSize * 0.5);
          const roughW = Math.min(l.content.length * l.fontSize * 0.6, W - l.x);
          return (
            px >= l.x - padding &&
            px <= l.x + roughW + padding &&
            py >= l.y - padding &&
            py <= l.y + l.fontSize + padding
          );
        }
        return false;
      });

      if (hit) {
        onSelectLayer(hit.id);
        if (hit.type === "video" || hit.type === "image") {
          setDraggingLayerId(hit.id);
          setDragStart({ x: e.clientX, y: e.clientY, layerX: hit.x, layerY: hit.y });
        } else if (hit.type === "text") {
          setDraggingLayerId(hit.id);
          setDragStart({ x: e.clientX, y: e.clientY, layerX: hit.x, layerY: hit.y });
        }
      } else {
        onSelectLayer(null);
      }
    },
    [layers, currentTime, onSelectLayer, pickColorMode, onPickColor]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!draggingLayerId || !dragStart) return;
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const scaleX = W / rect.width;
      const scaleY = H / rect.height;
      const deltaX = (e.clientX - dragStart.x) * scaleX;
      const deltaY = (e.clientY - dragStart.y) * scaleY;
      const layer = layers.find((l) => l.id === draggingLayerId);
      let maxX = W - 1;
      let maxY = H - 1;
      if (layer?.type === "text") {
        const font = fonts.find((f) => f.id === layer.fontId) ?? fonts[0];
        const ctx = canvasRef.current?.getContext("2d");
        if (ctx) {
          ctx.font = `${layer.fontSize}px ${font.family}`;
          const w = ctx.measureText(layer.content).width;
          maxX = Math.max(0, W - w);
          maxY = Math.max(0, H - layer.fontSize);
        }
      } else if (layer && (layer.type === "image" || layer.type === "video")) {
        maxX = Math.max(0, W - layer.width);
        maxY = Math.max(0, H - layer.height);
      }
      const newX = Math.max(0, Math.min(maxX, dragStart.layerX + deltaX));
      const newY = Math.max(0, Math.min(maxY, dragStart.layerY + deltaY));
      onUpdateLayer(draggingLayerId, { x: newX, y: newY });
    },
    [draggingLayerId, dragStart, layers, onUpdateLayer]
  );

  const handleMouseUp = useCallback(() => {
    setDraggingLayerId(null);
    setDragStart(null);
  }, []);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.types.includes("application/json") || e.dataTransfer.types.includes("text/plain")) {
      e.dataTransfer.dropEffect = "copy";
      setIsDragOver(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    if (!containerRef.current?.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      setIsDragOver(false);
      e.preventDefault();
      e.stopPropagation();
      const raw = e.dataTransfer.getData("application/json") || e.dataTransfer.getData("text/plain");
      if (!raw || !onDrop) return;
      try {
        const data = JSON.parse(raw) as DropPayload;
        if (!data?.type || !data?.payload) return;
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const scaleX = W / rect.width;
        const scaleY = H / rect.height;
        const px = Math.max(0, Math.min(W, x * scaleX));
        const py = Math.max(0, Math.min(H, y * scaleY));
        onDrop(data, { x: px, y: py });
      } catch {
        // ignore invalid json
      }
    },
    [onDrop]
  );

  const videoLayers = layers.filter((l): l is Layer & { type: "video" } => l.type === "video");

  return (
    <div className="canvas-wrap">
      <div
        ref={containerRef}
        className={`canvas-container ${pickColorMode ? "canvas-pick-color" : ""} ${isDragOver ? "canvas-drag-over" : ""}`}
        style={{ aspectRatio: `${W}/${H}`, maxWidth: "100%", maxHeight: "100%", cursor: pickColorMode ? "crosshair" : undefined }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {/* 应用内预览：使用隐藏的 <video> 逐帧绘制到 Canvas，无需系统播放器。
            障碍：浏览器/WebView 仅支持部分编码（如 H.264/MP4）；H.265 等可能黑屏。
            若需更多格式，可考虑后端 FFmpeg 解码后以帧或低码流喂给前端。 */}
        <div className="canvas-videos-hidden" aria-hidden>
          {videoLayers.map((l) => (
            <video
              key={l.id}
              ref={(el) => {
                setVideoRef(l.id, el);
                if (el) {
                  el.load();
                  el.addEventListener("loadeddata", () => {
                    // 视频加载完成后，设置初始时间
                    if (el.readyState >= 2) {
                      const t = Math.max(0, Math.min(currentTime - l.startTime, l.duration));
                      el.currentTime = t;
                    }
                  });
                }
              }}
              src={l.src}
              preload="auto"
              muted
              playsInline
              crossOrigin="anonymous"
            />
          ))}
        </div>
        <canvas ref={canvasRef} width={W} height={H} className="preview-canvas" />
        {isDragOver && (
          <div className="canvas-drop-hint">
            松手放置到此处（画中画）
          </div>
        )}
        {selectedLayerId && !isDragOver && (
          <div className="canvas-selection-hint">
            已选中，可拖拽调整位置
          </div>
        )}
      </div>
    </div>
  );
});
