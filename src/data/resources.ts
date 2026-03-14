import type { Template, Background, FontItem } from "../types";

const placeholderThumb = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Crect fill='%23333' width='120' height='120'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%23666' font-size='12'%3E视频%3C/text%3E%3C/svg%3E";

// 猫 meme 视频模板：videoUrl 为视频地址，可替换为本地路径或网络链接
// 占位使用公开的短视频样例（可替换为你自己的素材路径）
const sampleVideo = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4";

export const templates: Template[] = [
  { id: "t1", name: "震惊猫", thumb: placeholderThumb, videoUrl: sampleVideo, category: "表情" },
  { id: "t2", name: "流泪猫猫头", thumb: placeholderThumb, videoUrl: sampleVideo, category: "表情" },
  { id: "t3", name: "问号猫", thumb: placeholderThumb, videoUrl: sampleVideo, category: "表情" },
  { id: "t4", name: "捂脸猫", thumb: placeholderThumb, videoUrl: sampleVideo, category: "表情" },
  { id: "t5", name: "竖大拇指猫", thumb: placeholderThumb, videoUrl: sampleVideo, category: "表情" },
  { id: "t6", name: "无语猫", thumb: placeholderThumb, videoUrl: sampleVideo, category: "表情" },
];

export const backgrounds: Background[] = [
  { id: "b1", name: "深色纯色", thumb: "", fill: "#1a1a2e" },
  { id: "b2", name: "黑色", thumb: "", fill: "#0d0d0d" },
  { id: "b3", name: "深紫", thumb: "", fill: "#2d1b4e" },
  { id: "b4", name: "深蓝紫", thumb: "", fill: "#16213e" },
  { id: "b5", name: "暖黄", thumb: "", fill: "#f5e6d3" },
  { id: "b6", name: "浅灰", thumb: "", fill: "#e8e8e8" },
];

export const fonts: FontItem[] = [
  { id: "default", name: "系统默认", family: "system-ui, sans-serif" },
  { id: "f1", name: "思源黑体", family: '"Noto Sans SC", "Microsoft YaHei", sans-serif' },
  { id: "f2", name: "思源宋体", family: '"Noto Serif SC", "SimSun", serif' },
  { id: "f3", name: "圆体", family: '"Microsoft YaHei UI", sans-serif' },
  { id: "f4", name: "黑体", family: '"SimHei", "Microsoft YaHei", sans-serif' },
  { id: "f5", name: "楷体", family: '"KaiTi", "STKaiti", serif' },
];
