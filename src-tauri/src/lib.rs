#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use base64::Engine;
use serde::Deserialize;
use std::io::{Read, Write};
use std::process::Command;
use tauri::Manager;

/// 查找 ffmpeg 可执行文件（优先使用随应用打包的资源文件）
fn find_ffmpeg(app: &tauri::AppHandle) -> Result<String, String> {
    // 资源目录（bundle.resources）里会包含 bin/ffmpeg.exe
    let res_dir = app
        .path()
        .resource_dir()
        .map_err(|e| format!("获取资源目录失败: {}", e))?;
    let bundled = res_dir.join("bin").join("ffmpeg.exe");
    if bundled.exists() {
        return Ok(bundled.to_string_lossy().into_owned());
    }

    // 回退：系统 PATH（仅开发期兜底）
    let test = Command::new("ffmpeg").arg("-version").output();
    if test.is_ok() && test.unwrap().status.success() {
        return Ok("ffmpeg".to_string());
    }

    Err("未找到 ffmpeg。请将 ffmpeg.exe 放到 src-tauri/bin/ 并重新构建（内置），或在开发环境安装到 PATH。".to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            export_canvas_image,
            export_video,
            open_video_dialog,
            open_image_dialog,
            open_audio_dialog,
            export_with_ffmpeg,
            export_mp4_builtin,
            save_project_file,
            open_project_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

/// 打开保存对话框并将画布图片（base64 PNG）写入用户选择的路径
#[tauri::command]
fn export_canvas_image(data_url: String) -> Result<Option<String>, String> {
    let prefix = "data:image/png;base64,";
    let b64 = data_url
        .strip_prefix(prefix)
        .ok_or_else(|| "无效的 data URL".to_string())?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(b64)
        .map_err(|e| e.to_string())?;

    let path = rfd::FileDialog::new()
        .add_filter("PNG 图片", &["png"])
        .set_file_name("meme-export.png")
        .save_file();

    let path = match path {
        Some(p) => p,
        None => return Ok(None),
    };

    let mut f = std::fs::File::create(&path).map_err(|e| e.to_string())?;
    f.write_all(&bytes).map_err(|e| e.to_string())?;
    f.sync_all().map_err(|e| e.to_string())?;

    Ok(Some(path.to_string_lossy().into_owned()))
}

/// 打开保存对话框并将视频（base64 WebM）写入用户选择的路径
#[tauri::command]
fn export_video(data_base64: String) -> Result<Option<String>, String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(&data_base64)
        .map_err(|e| e.to_string())?;

    let path = rfd::FileDialog::new()
        .add_filter("WebM 视频", &["webm"])
        .set_file_name("meme-export.webm")
        .save_file();

    let path = match path {
        Some(p) => p,
        None => return Ok(None),
    };

    let mut f = std::fs::File::create(&path).map_err(|e| e.to_string())?;
    f.write_all(&bytes).map_err(|e| e.to_string())?;
    f.sync_all().map_err(|e| e.to_string())?;

    Ok(Some(path.to_string_lossy().into_owned()))
}

/// 打开选择视频文件对话框，返回选中文件的路径（可选多个）
#[tauri::command]
fn open_video_dialog() -> Result<Vec<String>, String> {
    let paths = rfd::FileDialog::new()
        .add_filter("视频", &["mp4", "webm", "mov", "avi", "mkv"])
        .pick_files();

    Ok(paths
        .unwrap_or_default()
        .into_iter()
        .map(|p| p.to_string_lossy().into_owned())
        .collect())
}

/// 打开选择图片文件对话框
#[tauri::command]
fn open_image_dialog() -> Result<Vec<String>, String> {
    let paths = rfd::FileDialog::new()
        .add_filter("图片", &["png", "jpg", "jpeg", "gif", "webp", "bmp"])
        .pick_files();

    Ok(paths
        .unwrap_or_default()
        .into_iter()
        .map(|p| p.to_string_lossy().into_owned())
        .collect())
}

/// 打开选择音频文件对话框
#[tauri::command]
fn open_audio_dialog() -> Result<Vec<String>, String> {
    let paths = rfd::FileDialog::new()
        .add_filter("音频", &["mp3", "wav", "ogg", "m4a", "aac", "flac"])
        .pick_files();

    Ok(paths
        .unwrap_or_default()
        .into_iter()
        .map(|p| p.to_string_lossy().into_owned())
        .collect())
}

/// 保存项目文件：弹出保存对话框，将 project_json 写入用户选择的路径
#[tauri::command]
fn save_project_file(project_json: String) -> Result<Option<String>, String> {
    let path = rfd::FileDialog::new()
        .add_filter("项目文件", &["json"])
        .set_file_name("meme-project.json")
        .save_file();

    let path = match path {
        Some(p) => p,
        None => return Ok(None),
    };

    let mut f = std::fs::File::create(&path).map_err(|e| e.to_string())?;
    f.write_all(project_json.as_bytes()).map_err(|e| e.to_string())?;
    f.sync_all().map_err(|e| e.to_string())?;

    Ok(Some(path.to_string_lossy().into_owned()))
}

/// 打开项目文件：弹出打开对话框，读取并返回文件内容
#[tauri::command]
fn open_project_file() -> Result<Option<String>, String> {
    let path = rfd::FileDialog::new()
        .add_filter("项目文件", &["json"])
        .pick_file();

    let path = match path {
        Some(p) => p,
        None => return Ok(None),
    };

    let mut f = std::fs::File::open(&path).map_err(|e| e.to_string())?;
    let mut content = String::new();
    f.read_to_string(&mut content).map_err(|e| e.to_string())?;

    Ok(Some(content))
}

#[derive(Debug, Deserialize)]
struct ChromaKey {
    enabled: bool,
    color: String,
    threshold: f64,
}

#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
enum ExportLayer {
    Background { fill: String, duration: f64, start_time: f64 },
    Video {
        path: String,
        x: f64,
        y: f64,
        width: f64,
        height: f64,
        duration: f64,
        start_time: f64,
        chroma_key: Option<ChromaKey>,
    },
    Text {
        content: String,
        x: f64,
        y: f64,
        font_size: f64,
        fill: String,
        duration: f64,
        start_time: f64,
    },
    Audio {
        path: String,
        start_time: f64,
        duration: f64,
        volume: f64,
    },
}

/// 使用 ffmpeg 合成并导出视频。需系统已安装 ffmpeg 且已在 PATH 中。
#[tauri::command]
fn export_with_ffmpeg(app: tauri::AppHandle, layers: Vec<ExportLayer>) -> Result<Option<String>, String> {
    let total_duration = layers
        .iter()
        .map(|l| {
            let (start, dur) = match l {
                ExportLayer::Background { start_time, duration, .. } => (*start_time, *duration),
                ExportLayer::Video { start_time, duration, .. } => (*start_time, *duration),
                ExportLayer::Text { start_time, duration, .. } => (*start_time, *duration),
                ExportLayer::Audio { start_time, duration, .. } => (*start_time, *duration),
            };
            start + dur
        })
        .fold(0.0_f64, f64::max);
    let total_duration = if total_duration < 0.1 { 1.0 } else { total_duration };

    let out_path = rfd::FileDialog::new()
        .add_filter("MP4 视频", &["mp4"])
        .set_file_name("meme-export.mp4")
        .save_file();
    let out_path = match out_path {
        Some(p) => p,
        None => return Ok(None),
    };
    let out_str = out_path.to_string_lossy();

    // 查找 ffmpeg：先尝试应用资源目录，再尝试系统 PATH
    let ffmpeg_path = find_ffmpeg(&app)?;

    let w = 1280i64;
    let h = 720i64; // 必须是偶数，libx264 要求
    let bg_color = layers
        .iter()
        .find_map(|l| {
            if let ExportLayer::Background { fill, .. } = l {
                Some(fill.as_str())
            } else {
                None
            }
        })
        .unwrap_or("0x000000");
    let bg_hex = bg_color.trim_start_matches('#');
    let color_arg = format!("color=c=0x{}:s={}x{}:d={}:r=30", bg_hex, w, h, total_duration);

    let mut inputs: Vec<String> = vec![];
    let mut filter_parts: Vec<String> = vec![];

    // 输入 0: 背景色
    inputs.push("-f".into());
    inputs.push("lavfi".into());
    inputs.push("-i".into());
    inputs.push(color_arg);
    let mut prev_label = "0:v".to_string();
    let mut video_index = 1u32;
    let mut text_index = 0u32;

    for layer in &layers {
        match layer {
            ExportLayer::Background { .. } => {}
            ExportLayer::Audio { .. } => {} // 音频在下方单独处理
            ExportLayer::Video {
                path,
                x,
                y,
                width,
                height,
                duration,
                start_time,
                chroma_key,
            } => {
                if path.is_empty() || !std::path::Path::new(path).exists() {
                    continue;
                }
                inputs.push("-i".into());
                inputs.push(path.clone());
                let vi = video_index;
                video_index += 1;
                let end = start_time + duration;
                let mut video_filter = format!(
                    "[{}:v]trim=start={}:end={},setpts=PTS-STARTPTS,scale={}:{}:force_original_aspect_ratio=decrease,pad={}:{}:(ow-iw)/2:(oh-ih)/2",
                    vi, start_time, end, *width as i64, *height as i64, *width as i64, *height as i64
                );
                if let Some(ck) = chroma_key.as_ref() {
                    if ck.enabled {
                        let color = ck.color.trim_start_matches('#');
                        let similarity = (ck.threshold / 100.0 * 0.3).max(0.01).min(1.0);
                        let blend = (ck.threshold / 100.0 * 0.1).max(0.0).min(1.0);
                        video_filter = format!("{},chromakey=color=0x{}:similarity={}:blend={}", video_filter, color, similarity, blend);
                    }
                }
                video_filter = format!("{}[v{}]", video_filter, vi);
                filter_parts.push(video_filter);
                let ov = format!("[{}][v{}]overlay={}:{}:enable='between(t,{},{})'[o{}]", prev_label, vi, *x as i64, *y as i64, start_time, end, vi);
                filter_parts.push(ov);
                prev_label = format!("o{}", vi);
            }
            ExportLayer::Text {
                content,
                x,
                y,
                font_size,
                fill,
                duration,
                start_time,
            } => {
                text_index += 1;
                let end = start_time + duration;
                let escaped = content.replace('\\', "\\\\").replace('\'', "'\\''");
                let fontcolor = fill.trim_start_matches('#');
                let fontcolor = if fontcolor.len() == 3 {
                    format!(
                        "{}{}{}",
                        fontcolor.get(0..1).unwrap_or("f").repeat(2),
                        fontcolor.get(1..2).unwrap_or("f").repeat(2),
                        fontcolor.get(2..3).unwrap_or("f").repeat(2)
                    )
                } else {
                    fontcolor.to_string()
                };
                let out_label = format!("ot{}", text_index);
                // 显式指定支持中文的字体（依赖系统已安装 Microsoft YaHei）
                let dt = format!(
                    "[{}]drawtext=text='{}':font='Microsoft YaHei':x={}:y={}:fontsize={}:fontcolor=0x{}@1.0:enable='between(t,{},{})'[{}]",
                    prev_label, escaped, *x as i64, *y as i64, *font_size as i64, fontcolor, start_time, end, out_label
                );
                filter_parts.push(dt);
                prev_label = out_label;
            }
        }
    }

    // 音频轨道：收集所有 Audio 层，添加输入并构建 amix
    let audio_layers: Vec<_> = layers
        .iter()
        .filter_map(|l| {
            if let ExportLayer::Audio { path, start_time, duration, volume } = l {
                Some((path.clone(), *start_time, *duration, *volume))
            } else {
                None
            }
        })
        .collect();

    let mut audio_stream_indices: Vec<u32> = vec![];
    let mut audio_filter_parts: Vec<String> = vec![];
    for (path, start_time, duration, volume) in &audio_layers {
        if path.is_empty() || !std::path::Path::new(path).exists() {
            continue;
        }
        inputs.push("-i".into());
        inputs.push(path.clone());
        let ai = video_index + audio_stream_indices.len() as u32;
        audio_stream_indices.push(ai);
        let vol = (*volume).max(0.0).min(2.0);
        let part = format!(
            "[{}:a]atrim=start=0:end={},adelay={:.0}|{:.0},volume={}[a{}]",
            ai, duration, start_time * 1000.0, start_time * 1000.0, vol, ai
        );
        audio_filter_parts.push(part);
    }
    let has_audio = !audio_filter_parts.is_empty();
    if has_audio {
        let amix_inputs: String = audio_stream_indices.iter().map(|&i| format!("[a{}]", i)).collect();
        let amix = format!("{}amix=inputs={}:duration=longest[aout]", amix_inputs, audio_stream_indices.len());
        audio_filter_parts.push(amix);
    }

    let mut args = vec!["-y".to_string()];
    // 抑制 fontconfig 警告（放在前面）
    args.push("-loglevel".to_string());
    args.push("error".to_string());
    args.append(&mut inputs);

    if filter_parts.is_empty() && !has_audio {
        args.push("-map".to_string());
        args.push("0:v".to_string());
    } else {
        let mut all_filters = filter_parts.clone();
        if has_audio {
            all_filters.extend(audio_filter_parts);
        }
        let filter_complex = all_filters.join(";");
        args.push("-filter_complex".to_string());
        args.push(filter_complex);
        if filter_parts.is_empty() {
            args.push("-map".to_string());
            args.push("0:v".to_string());
        } else {
            args.push("-map".to_string());
            args.push(format!("[{}]", prev_label));
        }
        if has_audio {
            args.push("-map".to_string());
            args.push("[aout]".to_string());
        }
    }

    args.push("-c:v".to_string());
    args.push("libx264".to_string());
    args.push("-pix_fmt".to_string());
    args.push("yuv420p".to_string());
    args.push("-r".to_string());
    args.push("30".to_string());
    if has_audio {
        args.push("-c:a".to_string());
        args.push("aac".to_string());
    }
    args.push(out_str.to_string());

    let out = Command::new(&ffmpeg_path)
        .args(&args)
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        let stderr = String::from_utf8_lossy(&out.stderr);
        return Err(format!("ffmpeg 执行失败: {}", stderr));
    }
    Ok(Some(out_str.to_string()))
}

/// 内置 MP4 导出（使用打包的 ffmpeg 或系统 ffmpeg）
#[tauri::command]
fn export_mp4_builtin(app: tauri::AppHandle, layers: Vec<ExportLayer>) -> Result<Option<String>, String> {
    export_with_ffmpeg(app, layers)
}
