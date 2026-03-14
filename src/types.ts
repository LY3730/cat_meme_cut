/** 同一轨道上的多段共用一个 trackId，切分后两段同 trackId，可在同一行左右拖动 */
export type Layer =
  | { id: string; trackId?: string; type: "text"; content: string; fontId: string; x: number; y: number; fontSize: number; fill: string; duration: number; startTime: number }
  | { id: string; trackId?: string; type: "image"; src: string; x: number; y: number; width: number; height: number; duration: number; startTime: number }
  | { id: string; trackId?: string; type: "video"; src: string; path?: string; x: number; y: number; width: number; height: number; duration: number; startTime: number; chromaKey?: { enabled: boolean; color: string; threshold: number } }
  | { id: string; trackId?: string; type: "audio"; src: string; path?: string; startTime: number; duration: number; volume?: number }
  | { id: string; trackId?: string; type: "background"; src?: string; fill: string; duration: number; startTime: number };

export interface Template {
  id: string;
  name: string;
  thumb: string;
  videoUrl: string;
  category: string;
}

export interface Background {
  id: string;
  name: string;
  thumb: string;
  fill?: string;
}

export interface FontItem {
  id: string;
  name: string;
  family: string;
}

export interface ImportedVideo {
  id: string;
  path: string;
  src: string;
  name: string;
}

export interface ImportedImage {
  id: string;
  path: string;
  src: string;
  name: string;
}

export interface ImportedAudio {
  id: string;
  path: string;
  src: string;
  name: string;
}

/** 从资源面板/已导入拖入时携带的数据 */
export type DropPayload =
  | { type: "template"; payload: Template }
  | { type: "background"; payload: Background }
  | { type: "font"; payload: FontItem }
  | { type: "imported"; payload: ImportedVideo }
  | { type: "imported_image"; payload: ImportedImage }
  | { type: "imported_audio"; payload: ImportedAudio };

/** 画中画预设 */
export type PipPreset = "full" | "pip-br" | "pip-bl" | "pip-tr" | "pip-tl";

export const CANVAS_W = 1280; // 导出/预览逻辑分辨率：1280x720（接近 PR 默认 720p）
export const CANVAS_H = 720; // 必须是偶数，libx264 要求

export function layerStartTime(l: Layer): number {
  return "startTime" in l ? l.startTime : 0;
}

export function layerEndTime(l: Layer): number {
  const start = layerStartTime(l);
  const dur = "duration" in l ? l.duration : 0;
  return start + dur;
}

/** 项目文件持久化结构（不含 src，加载时用 convertFileSrc(path) 生成） */
export interface ProjectFile {
  version: number;
  layers: Layer[];
  importedVideos: { id: string; path: string; name: string }[];
  importedImages: { id: string; path: string; name: string }[];
  importedAudios: { id: string; path: string; name: string }[];
}

export function pipPresetToRect(preset: PipPreset): { x: number; y: number; width: number; height: number } {
  const pad = 16;
  const w = 240;
  const h = 135;
  switch (preset) {
    case "full":
      return { x: 0, y: 0, width: CANVAS_W, height: CANVAS_H };
    case "pip-br":
      return { x: CANVAS_W - w - pad, y: CANVAS_H - h - pad, width: w, height: h };
    case "pip-bl":
      return { x: pad, y: CANVAS_H - h - pad, width: w, height: h };
    case "pip-tr":
      return { x: CANVAS_W - w - pad, y: pad, width: w, height: h };
    case "pip-tl":
      return { x: pad, y: pad, width: w, height: h };
    default:
      return { x: pad, y: CANVAS_H - h - pad, width: w, height: h };
  }
}
