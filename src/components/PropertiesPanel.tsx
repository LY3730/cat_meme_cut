import type { Layer, PipPreset } from "../types";
import { pipPresetToRect } from "../types";

const PIP_PRESETS: { value: PipPreset; label: string }[] = [
  { value: "full", label: "全屏" },
  { value: "pip-br", label: "右下角" },
  { value: "pip-bl", label: "左下角" },
  { value: "pip-tr", label: "右上角" },
  { value: "pip-tl", label: "左上角" },
];

interface PropertiesPanelProps {
  layer: Layer | null;
  onUpdateLayer: (id: string, patch: Partial<Layer>) => void;
  /** 开始从画面取色（用于扣绿幕颜色），点击画布后回填颜色 */
  onStartPickColor?: () => void;
  /** 是否正处于取色模式 */
  pickColorMode?: boolean;
}

export function PropertiesPanel({ layer, onUpdateLayer, onStartPickColor, pickColorMode }: PropertiesPanelProps) {
  if (!layer) {
    return (
      <aside className="properties-panel">
        <div className="properties-empty">未选中画面</div>
      </aside>
    );
  }

  return (
    <aside className="properties-panel">
      <div className="properties-header">画面属性</div>
      <div className="properties-content">
        {layer.type === "video" && (
          <>
            <div className="property-group">
              <label>画中画预设</label>
              <select
                value=""
                onChange={(e) => {
                  const v = e.target.value as PipPreset;
                  if (!v) return;
                  const rect = pipPresetToRect(v);
                  onUpdateLayer(layer.id, { x: rect.x, y: rect.y, width: rect.width, height: rect.height });
                }}
              >
                <option value="">选择布局…</option>
                {PIP_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
            <div className="property-group">
              <label>位置</label>
              <div className="property-row">
                <label>
                  X
                  <input
                    type="number"
                    value={Math.round(layer.x)}
                    onChange={(e) => onUpdateLayer(layer.id, { x: Number(e.target.value) })}
                  />
                </label>
                <label>
                  Y
                  <input
                    type="number"
                    value={Math.round(layer.y)}
                    onChange={(e) => onUpdateLayer(layer.id, { y: Number(e.target.value) })}
                  />
                </label>
              </div>
            </div>
            <div className="property-group">
              <label>尺寸</label>
              <div className="property-row">
                <label>
                  宽
                  <input
                    type="number"
                    value={Math.round(layer.width)}
                    onChange={(e) => onUpdateLayer(layer.id, { width: Number(e.target.value) })}
                  />
                </label>
                <label>
                  高
                  <input
                    type="number"
                    value={Math.round(layer.height)}
                    onChange={(e) => onUpdateLayer(layer.id, { height: Number(e.target.value) })}
                  />
                </label>
              </div>
            </div>
            <div className="property-group">
              <label>扣绿幕</label>
              <div className="property-chromakey">
                <label>
                  <input
                    type="checkbox"
                    checked={layer.chromaKey?.enabled ?? false}
                    onChange={(e) =>
                      onUpdateLayer(layer.id, {
                        chromaKey: {
                          enabled: e.target.checked,
                          color: layer.chromaKey?.color ?? "#00ff00",
                          threshold: layer.chromaKey?.threshold ?? 50,
                        },
                      })
                    }
                  />
                  启用
                </label>
                {layer.chromaKey?.enabled && (
                  <>
                    <div className="property-row" style={{ flexWrap: "wrap", gap: "6px" }}>
                      <button
                        type="button"
                        className="property-btn-preset"
                        onClick={() =>
                          onUpdateLayer(layer.id, {
                            chromaKey: { ...layer.chromaKey!, color: "#00ff00" },
                          })
                        }
                      >
                        绿幕
                      </button>
                      <button
                        type="button"
                        className="property-btn-preset"
                        onClick={() =>
                          onUpdateLayer(layer.id, {
                            chromaKey: { ...layer.chromaKey!, color: "#0000ff" },
                          })
                        }
                      >
                        蓝幕
                      </button>
                      {onStartPickColor && (
                        <button
                          type="button"
                          className="property-btn-preset"
                          onClick={onStartPickColor}
                          title="点击后在画布上点击要抠除的颜色"
                        >
                          {pickColorMode ? "请在画布上点击取色…" : "从画面取色"}
                        </button>
                      )}
                    </div>
                    <label>
                      颜色
                      <input
                        type="color"
                        value={layer.chromaKey.color}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, {
                            chromaKey: { ...layer.chromaKey!, color: e.target.value },
                          })
                        }
                      />
                    </label>
                    <label>
                      阈值
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={layer.chromaKey.threshold}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, {
                            chromaKey: { ...layer.chromaKey!, threshold: Number(e.target.value) },
                          })
                        }
                      />
                      <span>{layer.chromaKey.threshold}</span>
                    </label>
                  </>
                )}
              </div>
            </div>
          </>
        )}
        {layer.type === "text" && (
          <>
            <div className="property-group">
              <label>文字内容</label>
              <textarea
                value={layer.content}
                onChange={(e) => onUpdateLayer(layer.id, { content: e.target.value })}
                rows={3}
              />
            </div>
            <div className="property-group">
              <label>位置</label>
              <div className="property-row">
                <label>
                  X
                  <input
                    type="number"
                    value={Math.round(layer.x)}
                    onChange={(e) => onUpdateLayer(layer.id, { x: Number(e.target.value) })}
                  />
                </label>
                <label>
                  Y
                  <input
                    type="number"
                    value={Math.round(layer.y)}
                    onChange={(e) => onUpdateLayer(layer.id, { y: Number(e.target.value) })}
                  />
                </label>
              </div>
            </div>
            <div className="property-group">
              <label>字体大小</label>
              <input
                type="number"
                min={12}
                max={200}
                value={layer.fontSize}
                onChange={(e) => onUpdateLayer(layer.id, { fontSize: Number(e.target.value) })}
              />
            </div>
            <div className="property-group">
              <label>颜色</label>
              <input
                type="color"
                value={layer.fill}
                onChange={(e) => onUpdateLayer(layer.id, { fill: e.target.value })}
              />
            </div>
          </>
        )}
        {layer.type === "audio" && (
          <>
            <div className="property-group">
              <label>音量</label>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round((layer.volume ?? 1) * 100)}
                onChange={(e) => onUpdateLayer(layer.id, { volume: Number(e.target.value) / 100 })}
              />
              <span>{Math.round((layer.volume ?? 1) * 100)}%</span>
            </div>
          </>
        )}
        {layer.type === "image" && (
          <>
            <div className="property-group">
              <label>位置</label>
              <div className="property-row">
                <label>
                  X
                  <input
                    type="number"
                    value={Math.round(layer.x)}
                    onChange={(e) => onUpdateLayer(layer.id, { x: Number(e.target.value) })}
                  />
                </label>
                <label>
                  Y
                  <input
                    type="number"
                    value={Math.round(layer.y)}
                    onChange={(e) => onUpdateLayer(layer.id, { y: Number(e.target.value) })}
                  />
                </label>
              </div>
            </div>
            <div className="property-group">
              <label>尺寸</label>
              <div className="property-row">
                <label>
                  宽
                  <input
                    type="number"
                    value={Math.round(layer.width)}
                    onChange={(e) => onUpdateLayer(layer.id, { width: Number(e.target.value) })}
                  />
                </label>
                <label>
                  高
                  <input
                    type="number"
                    value={Math.round(layer.height)}
                    onChange={(e) => onUpdateLayer(layer.id, { height: Number(e.target.value) })}
                  />
                </label>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
