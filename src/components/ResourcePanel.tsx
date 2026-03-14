import { useState, useCallback } from "react";
import { templates, backgrounds, fonts } from "../data/resources";
import type { Template, Background, FontItem, DropPayload } from "../types";

type Tab = "templates" | "backgrounds" | "fonts";

interface ResourcePanelProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  onSelectTemplate: (t: Template) => void;
  onSelectBackground: (b: Background) => void;
  onSelectFont: (f: FontItem) => void;
}

export function ResourcePanel({
  activeTab,
  onTabChange,
  onSelectTemplate,
  onSelectBackground,
  onSelectFont,
}: ResourcePanelProps) {
  const [search, setSearch] = useState("");

  const handleDragStart = useCallback((e: React.DragEvent, data: DropPayload) => {
    const json = JSON.stringify(data);
    e.dataTransfer.setData("application/json", json);
    e.dataTransfer.setData("text/plain", json);
    e.dataTransfer.effectAllowed = "copy";
  }, []);

  return (
    <aside className="resource-panel">
      <div className="resource-tabs">
        <button
          type="button"
          className={activeTab === "templates" ? "active" : ""}
          onClick={() => onTabChange("templates")}
        >
          模板库
        </button>
        <button
          type="button"
          className={activeTab === "backgrounds" ? "active" : ""}
          onClick={() => onTabChange("backgrounds")}
        >
          背景板
        </button>
        <button
          type="button"
          className={activeTab === "fonts" ? "active" : ""}
          onClick={() => onTabChange("fonts")}
        >
          字体库
        </button>
      </div>
      <div className="resource-search">
        <input
          type="text"
          placeholder="搜索..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="resource-list">
        {activeTab === "templates" &&
          templates
            .filter((t) => !search || t.name.includes(search))
            .map((t) => (
              <div
                key={t.id}
                className="resource-item template-item"
                draggable
                onClick={() => onSelectTemplate(t)}
                onKeyDown={(e) => e.key === "Enter" && onSelectTemplate(t)}
                onDragStart={(e) => handleDragStart(e, { type: "template", payload: t })}
                role="button"
                tabIndex={0}
              >
                <div className="thumb" style={{ backgroundImage: `url(${t.thumb})` }} />
                <span className="name">{t.name}</span>
              </div>
            ))}
        {activeTab === "backgrounds" &&
          backgrounds
            .filter((b) => !search || b.name.includes(search))
            .map((b) => (
              <div
                key={b.id}
                className="resource-item bg-item"
                draggable
                onClick={() => onSelectBackground(b)}
                onKeyDown={(e) => e.key === "Enter" && onSelectBackground(b)}
                onDragStart={(e) => handleDragStart(e, { type: "background", payload: b })}
                role="button"
                tabIndex={0}
              >
                <div
                  className="thumb"
                  style={{ backgroundColor: b.fill ?? "#333", backgroundImage: b.thumb ? `url(${b.thumb})` : undefined }}
                />
                <span className="name">{b.name}</span>
              </div>
            ))}
        {activeTab === "fonts" &&
          fonts
            .filter((f) => !search || f.name.includes(search))
            .map((f) => (
              <div
                key={f.id}
                className="resource-item font-item"
                draggable
                onClick={() => onSelectFont(f)}
                onKeyDown={(e) => e.key === "Enter" && onSelectFont(f)}
                onDragStart={(e) => handleDragStart(e, { type: "font", payload: f })}
                role="button"
                tabIndex={0}
                style={{ fontFamily: f.family }}
              >
                {f.name}
              </div>
            ))}
      </div>
    </aside>
  );
}
