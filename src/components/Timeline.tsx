import { useState, useRef, useCallback, useEffect } from "react";
import type { Layer, DropPayload } from "../types";
import { fonts } from "../data/resources";
import { layerStartTime, layerEndTime, CANVAS_W } from "../types";

const PIXELS_PER_SECOND = 60;

interface TimelineProps {
  layers: Layer[];
  selectedLayerId: string | null;
  currentTime: number;
  totalDuration: number;
  /** 刻度轴最大时长（秒），拨动可超出素材结尾 */
  rulerMaxSeconds: number;
  /** 是否正在播放，用于播放时时间轴跟随指针滚动 */
  isPlaying?: boolean;
  onSeek: (t: number) => void;
  onSelectLayer: (id: string | null) => void;
  onRemoveLayer: (id: string) => void;
  onUpdateLayer: (id: string, patch: Partial<Layer>) => void;
  onMoveLayer: (id: string, direction: "up" | "down") => void;
  onSplitLayer?: (id: string, time: number) => void;
  onTrimToPlayhead?: (id: string, keepLeft: boolean) => void;
  onDrop?: (data: DropPayload, time: number) => void;
}

const TRACK_HEIGHT = 48;

function layerLabel(layer: Layer): string {
  if (layer.type === "text") return layer.content.slice(0, 8) + (layer.content.length > 8 ? "…" : "");
  if (layer.type === "image") return "图片";
  if (layer.type === "video") return "视频";
  if (layer.type === "audio") return "音频";
  if (layer.type === "background") return "背景";
  return "画面";
}

function trackLabel(segments: Layer[], layerLabelFn: (l: Layer) => string): string {
  if (segments.length === 0) return "轨道";
  const typeLabel = layerLabelFn(segments[0]);
  const base = typeLabel.replace(/…$/, "").trim() || "画面";
  if (segments.length > 1) return `${base} ×${segments.length}`;
  return typeLabel;
}

function getLayerColor(layer: Layer): string {
  if (layer.type === "text") return "#f59e0b";
  if (layer.type === "video") return "#3b82f6";
  if (layer.type === "image") return "#10b981";
  if (layer.type === "audio") return "#8b5cf6";
  return "#6b7280";
}

export function Timeline({
  layers,
  selectedLayerId,
  currentTime,
  totalDuration,
  rulerMaxSeconds,
  isPlaying,
  onSeek,
  onSelectLayer,
  onRemoveLayer,
  onUpdateLayer,
  onMoveLayer,
  onSplitLayer,
  onTrimToPlayhead,
  onDrop,
}: TimelineProps) {
  const [draggingLayerId, setDraggingLayerId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; layerId: string } | null>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  const handleSegmentDrag = useCallback(
    (e: React.MouseEvent) => {
      if (!draggingLayerId) return;
      const rect = timelineRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = e.clientX - rect.left - 120;
      const newStart = Math.max(0, (x - dragOffset) / PIXELS_PER_SECOND);
      const layer = layers.find((l) => l.id === draggingLayerId);
      if (layer && "startTime" in layer) {
        onUpdateLayer(draggingLayerId, { startTime: newStart });
      }
    },
    [draggingLayerId, dragOffset, layers, onUpdateLayer]
  );

  const handleTimelineClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest(".timeline-v2-segment")) return;
      const rect = timelineRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = e.clientX - rect.left - 120;
      const time = Math.max(0, Math.min(rulerMaxSeconds, x / PIXELS_PER_SECOND));
      onSeek(time);
    },
    [rulerMaxSeconds, onSeek]
  );

  const handleTimelineMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest(".timeline-v2-segment")) return;
      if (e.buttons === 1 && !draggingLayerId) {
        const rect = timelineRef.current?.getBoundingClientRect();
        if (!rect) return;
        const x = e.clientX - rect.left - 120;
        const time = Math.max(0, Math.min(rulerMaxSeconds, x / PIXELS_PER_SECOND));
        onSeek(time);
      } else if (draggingLayerId) {
        handleSegmentDrag(e);
      }
    },
    [rulerMaxSeconds, onSeek, draggingLayerId, handleSegmentDrag]
  );

  const handleSegmentDragStart = useCallback(
    (e: React.MouseEvent, layerId: string) => {
      e.stopPropagation();
      setDraggingLayerId(layerId);
      const layer = layers.find((l) => l.id === layerId);
      if (!layer || !("startTime" in layer)) return;
      const rect = timelineRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = e.clientX - rect.left - 120;
      const currentStart = (layer.startTime * PIXELS_PER_SECOND);
      setDragOffset(x - currentStart);
    },
    [layers]
  );

  const handleSegmentDragEnd = useCallback(() => {
    setDraggingLayerId(null);
    setDragOffset(0);
  }, []);

  useEffect(() => {
    if (!draggingLayerId) return;
    const onUp = () => {
      setDraggingLayerId(null);
      setDragOffset(0);
    };
    document.addEventListener("mouseup", onUp);
    return () => document.removeEventListener("mouseup", onUp);
  }, [draggingLayerId]);

  useEffect(() => {
    if (!isPlaying || !timelineRef.current) return;
    const el = timelineRef.current;
    const playheadLeft = 120 + currentTime * PIXELS_PER_SECOND;
    const clientW = el.clientWidth;
    const scrollW = el.scrollWidth;
    const margin = clientW * 0.25;
    let targetScroll = el.scrollLeft;
    if (playheadLeft < el.scrollLeft + margin) {
      targetScroll = Math.max(0, playheadLeft - margin);
    } else if (playheadLeft > el.scrollLeft + clientW - margin) {
      targetScroll = Math.min(scrollW - clientW, playheadLeft - clientW + margin);
    }
    if (targetScroll !== el.scrollLeft) {
      el.scrollLeft = targetScroll;
    }
  }, [currentTime, isPlaying]);

  const handleSegmentResize = useCallback(
    (e: React.MouseEvent, layerId: string, side: "left" | "right") => {
      e.stopPropagation();
      const layer = layers.find((l) => l.id === layerId);
      if (!layer || !("startTime" in layer) || !("duration" in layer)) return;
      const rect = timelineRef.current?.getBoundingClientRect();
      if (!rect) return;
      const startX = e.clientX;
      const initialStart = layer.startTime;
      const initialDuration = layer.duration;

      const handleMove = (moveE: MouseEvent) => {
        const deltaX = (moveE.clientX - startX) / PIXELS_PER_SECOND;
        if (side === "left") {
          const newStart = Math.max(0, initialStart + deltaX);
          const newDuration = Math.max(0.1, initialDuration - deltaX);
          onUpdateLayer(layerId, { startTime: newStart, duration: newDuration });
        } else {
          const newDuration = Math.max(0.1, initialDuration + deltaX);
          onUpdateLayer(layerId, { duration: newDuration });
        }
      };

      const handleUp = () => {
        document.removeEventListener("mousemove", handleMove);
        document.removeEventListener("mouseup", handleUp);
      };

      document.addEventListener("mousemove", handleMove);
      document.addEventListener("mouseup", handleUp);
    },
    [layers, onUpdateLayer]
  );

  const timelineWidth = Math.max(CANVAS_W, rulerMaxSeconds * PIXELS_PER_SECOND + 240);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.types.includes("application/json") || e.dataTransfer.types.includes("text/plain")) {
      e.dataTransfer.dropEffect = "copy";
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const raw = e.dataTransfer.getData("application/json") || e.dataTransfer.getData("text/plain");
      if (!raw || !onDrop) return;
      try {
        const data = JSON.parse(raw) as DropPayload;
        if (!data?.type || !data?.payload) return;
        const rect = timelineRef.current?.getBoundingClientRect();
        if (!rect) return;
        const x = e.clientX - rect.left - 120;
        const time = Math.max(0, Math.min(rulerMaxSeconds, x / PIXELS_PER_SECOND));
        onDrop(data, time);
      } catch {
        // ignore invalid json
      }
    },
    [onDrop, rulerMaxSeconds]
  );

  const handleSegmentContextMenu = useCallback(
    (e: React.MouseEvent, layerId: string) => {
      e.preventDefault();
      e.stopPropagation();
      onSelectLayer(layerId);
      setContextMenu({ x: e.clientX, y: e.clientY, layerId });
    },
    [onSelectLayer]
  );

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  useEffect(() => {
    if (!contextMenu) return;
    const onMouseDown = () => closeContextMenu();
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [contextMenu, closeContextMenu]);

  return (
    <div className="timeline-v2">
      <div className="timeline-v2-header">
        <div className="timeline-v2-time">
          {currentTime.toFixed(1)}s / {totalDuration.toFixed(1)}s
        </div>
        <div className="timeline-v2-controls">
          <button type="button" onClick={() => onSeek(Math.max(0, currentTime - 1))}>-1s</button>
          <button type="button" onClick={() => onSeek(Math.min(rulerMaxSeconds, currentTime + 1))}>+1s</button>
          {onSplitLayer && selectedLayerId && (
            <button
              type="button"
              className="timeline-v2-split-btn"
              onClick={() => {
                const layer = layers.find((l) => l.id === selectedLayerId);
                if (layer && "startTime" in layer && "duration" in layer) {
                  const layerStart = layer.startTime;
                  const layerEnd = layerStart + layer.duration;
                  if (currentTime > layerStart && currentTime < layerEnd) {
                    onSplitLayer(selectedLayerId, currentTime);
                  }
                }
              }}
              title="在当前位置切割选中图层"
            >
              ✂️ 切割
            </button>
          )}
        </div>
      </div>
      <div className="timeline-v2-content" ref={timelineRef} onClick={handleTimelineClick} onMouseMove={handleTimelineMouseMove} onMouseUp={handleSegmentDragEnd} onMouseLeave={handleSegmentDragEnd} onDragEnter={handleDragEnter} onDragOver={handleDragOver} onDrop={handleDrop}>
        <div className="timeline-v2-ruler" style={{ width: `${timelineWidth}px` }}>
          {/* 小刻度：每 0.2s */}
          {Array.from({ length: rulerMaxSeconds * 5 + 1 }).map((_, i) => {
            const t = i * 0.2;
            const left = 120 + t * PIXELS_PER_SECOND;
            const isMajor = Math.abs(t - Math.round(t)) < 0.01;
            return (
              <div
                key={`tick-${i}`}
                className={`timeline-v2-ruler-tick ${isMajor ? "major" : "minor"}`}
                style={{ left: `${left}px` }}
              />
            );
          })}
          {/* 数字在轴下方，仅大刻度 */}
          {Array.from({ length: rulerMaxSeconds + 1 }).map((_, i) => (
            <div key={`num-${i}`} className="timeline-v2-ruler-num" style={{ left: `${120 + i * PIXELS_PER_SECOND}px` }}>
              <span>{i}</span>
            </div>
          ))}
          <div
            className="timeline-v2-playhead"
            style={{ left: `${120 + currentTime * PIXELS_PER_SECOND}px` }}
          />
        </div>
        <div className="timeline-v2-tracks" style={{ width: `${timelineWidth}px` }}>
          {(() => {
            const withTime = layers.filter((l): l is Layer & { startTime: number; duration: number } => "startTime" in l && "duration" in l);
            const trackIdMap = new Map<string, Layer[]>();
            for (const layer of withTime) {
              const tid = layer.trackId ?? layer.id;
              if (!trackIdMap.has(tid)) trackIdMap.set(tid, []);
              trackIdMap.get(tid)!.push(layer);
            }
            trackIdMap.forEach((segments) => segments.sort((a, b) => a.startTime - b.startTime));

            const isBackgroundTrack = (segs: Layer[]) => segs.length > 0 && segs.every((l) => l.type === "background");
            const isAudioTrack = (segs: Layer[]) => segs.length > 0 && segs.every((l) => l.type === "audio");
            const entries = Array.from(trackIdMap.entries());
            const sorted = [...entries].sort((a, b) => {
              if (isBackgroundTrack(a[1])) return 1;
              if (isBackgroundTrack(b[1])) return -1;
              if (isAudioTrack(a[1]) && !isAudioTrack(b[1])) return 1;
              if (!isAudioTrack(a[1]) && isAudioTrack(b[1])) return -1;
              return 0;
            });

            return sorted.map(([trackId, segments]) => (
              <div key={trackId} className={`timeline-v2-track ${isBackgroundTrack(segments) ? "is-background" : ""} ${isAudioTrack(segments) ? "is-audio" : ""}`} style={{ height: `${TRACK_HEIGHT}px` }}>
                <div className="timeline-v2-track-label" style={{ width: "120px" }}>
                  <span>{trackLabel(segments, layerLabel)}</span>
                </div>
                <div className="timeline-v2-track-segments" style={{ width: `${timelineWidth - 120}px` }}>
                  {segments.map((layer) => {
                    const start = layer.startTime;
                    const left = start * PIXELS_PER_SECOND;
                    const width = layer.duration * PIXELS_PER_SECOND;
                    const color = getLayerColor(layer);
                    const isSelected = selectedLayerId === layer.id;
                    return (
                      <div
                        key={layer.id}
                        className={`timeline-v2-segment ${isSelected ? "selected" : ""}`}
                        style={{
                          left: `${left}px`,
                          width: `${width}px`,
                          backgroundColor: color,
                        }}
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          onSelectLayer(layer.id);
                          handleSegmentDragStart(e, layer.id);
                        }}
                        onContextMenu={(e) => handleSegmentContextMenu(e, layer.id)}
                      >
                        <div
                          className="timeline-v2-segment-resize timeline-v2-segment-resize-left"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            handleSegmentResize(e, layer.id, "left");
                          }}
                        />
                        <span className="timeline-v2-segment-label">{layerLabel(layer)}</span>
                        <div
                          className="timeline-v2-segment-resize timeline-v2-segment-resize-right"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            handleSegmentResize(e, layer.id, "right");
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            ));
          })()}
        </div>
      </div>
      {contextMenu && (
        <div
          className="timeline-context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          {onTrimToPlayhead && (() => {
            const layer = layers.find((l) => l.id === contextMenu.layerId);
            const inRange = layer && "startTime" in layer && "duration" in layer &&
              currentTime > layer.startTime && currentTime < layer.startTime + layer.duration;
            if (!inRange) return null;
            return (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTrimToPlayhead(contextMenu.layerId, true);
                    setContextMenu(null);
                  }}
                >
                  裁剪到播放头（保留左侧）
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTrimToPlayhead(contextMenu.layerId, false);
                    setContextMenu(null);
                  }}
                >
                  裁剪到播放头（保留右侧）
                </button>
              </>
            );
          })()}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemoveLayer(contextMenu.layerId);
              setContextMenu(null);
            }}
          >
            删除
          </button>
        </div>
      )}
    </div>
  );
}
