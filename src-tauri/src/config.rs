//! 保存在配置目录 config.json 里的设置：全局快捷键和剪贴板历史。
//! 界面外观（主题、语言）由前端存在 localStorage 里，不在这里。

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::RwLock;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Config {
    /// 打开工具搜索的全局快捷键，空表示不用
    pub launcher_shortcut: String,
    /// 打开剪贴板历史面板的全局快捷键
    pub clip_shortcut: String,
    /// 截图的全局快捷键
    pub shot_shortcut: String,
    pub clip_enabled: bool,
    /// 最多保留多少条（置顶的不算）
    pub clip_max: i64,
    /// 保留多少天，0 表示不限
    pub clip_days: i64,
    /// 在面板里选中后直接粘贴到之前的应用
    pub auto_paste: bool,
    /// 不记录这些应用里复制的内容（按应用名，不区分大小写）
    pub ignore_apps: Vec<String>,
    pub translate: TranslateConfig,
}

/// 翻译用哪家，以及各家的密钥
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct TranslateConfig {
    /// free（Google，不通时用 MyMemory）、tencent、aliyun、deepl
    pub provider: String,
    pub tencent_id: String,
    pub tencent_key: String,
    pub aliyun_id: String,
    pub aliyun_secret: String,
    pub deepl_key: String,
}

/// 每次只写界面实际改动的字段，不能用页面打开时的配置覆盖托盘上的新选择。
#[derive(Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Patch {
    launcher_shortcut: Option<String>,
    clip_shortcut: Option<String>,
    shot_shortcut: Option<String>,
    clip_enabled: Option<bool>,
    clip_max: Option<i64>,
    clip_days: Option<i64>,
    auto_paste: Option<bool>,
    ignore_apps: Option<Vec<String>>,
    #[serde(default)]
    translate: TranslatePatch,
}

#[derive(Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct TranslatePatch {
    provider: Option<String>,
    tencent_id: Option<String>,
    tencent_key: Option<String>,
    aliyun_id: Option<String>,
    aliyun_secret: Option<String>,
    deepl_key: Option<String>,
}

impl Patch {
    pub fn apply(self, c: &mut Config) {
        if let Some(v) = self.launcher_shortcut { c.launcher_shortcut = v; }
        if let Some(v) = self.clip_shortcut { c.clip_shortcut = v; }
        if let Some(v) = self.shot_shortcut { c.shot_shortcut = v; }
        if let Some(v) = self.clip_enabled { c.clip_enabled = v; }
        if let Some(v) = self.clip_max { c.clip_max = v; }
        if let Some(v) = self.clip_days { c.clip_days = v; }
        if let Some(v) = self.auto_paste { c.auto_paste = v; }
        if let Some(v) = self.ignore_apps { c.ignore_apps = v; }
        let t = &mut c.translate;
        if let Some(v) = self.translate.provider { t.provider = v; }
        if let Some(v) = self.translate.tencent_id { t.tencent_id = v; }
        if let Some(v) = self.translate.tencent_key { t.tencent_key = v; }
        if let Some(v) = self.translate.aliyun_id { t.aliyun_id = v; }
        if let Some(v) = self.translate.aliyun_secret { t.aliyun_secret = v; }
        if let Some(v) = self.translate.deepl_key { t.deepl_key = v; }
    }
}

pub struct Changes {
    pub shortcuts: bool,
    pub retention: bool,
    pub recording: bool,
}

/// 托盘和所有窗口共用写锁，文件保存成功后才替换当前配置。
pub fn update(dir: &Path, config: &RwLock<Config>, edit: impl FnOnce(&mut Config)) -> Result<Changes, String> {
    let mut old = config.write().unwrap();
    let mut next = old.clone();
    edit(&mut next);
    let changes = Changes {
        shortcuts: old.launcher_shortcut != next.launcher_shortcut || old.clip_shortcut != next.clip_shortcut || old.shot_shortcut != next.shot_shortcut,
        retention: old.clip_max != next.clip_max || old.clip_days != next.clip_days,
        recording: old.clip_enabled != next.clip_enabled,
    };
    save(dir, &next)?;
    *old = next;
    Ok(changes)
}

impl Default for Config {
    fn default() -> Self {
        Config {
            // Windows 上 Alt+Space 是窗口的系统菜单，换成 Ctrl+Alt+Space
            launcher_shortcut: if cfg!(target_os = "macos") { "Alt+Space" } else { "Control+Alt+Space" }.into(),
            clip_shortcut: "CommandOrControl+Shift+V".into(),
            // macOS 的 ⌘⇧3/4/5 是系统截图，⌘⇧1 没被占用；其他系统和 Snipaste 一样用 F1
            shot_shortcut: if cfg!(target_os = "macos") { "Command+Shift+1" } else { "F1" }.into(),
            clip_enabled: true,
            clip_max: 1000,
            clip_days: 30,
            auto_paste: true,
            // 密码管理器：它们大多会标记“隐藏内容”，本来就不会记录，这里再保险一下
            ignore_apps: vec!["1Password".into(), "Bitwarden".into(), "KeePassXC".into(), "Keychain Access".into(), "钥匙串访问".into()],
            translate: TranslateConfig::default(),
        }
    }
}

pub fn path(dir: &Path) -> PathBuf {
    dir.join("config.json")
}

pub fn load(dir: &Path) -> Config {
    fs::read_to_string(path(dir))
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn save(dir: &Path, c: &Config) -> Result<(), String> {
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let s = serde_json::to_string_pretty(c).map_err(|e| e.to_string())?;
    // 先写临时文件再改名，写到一半退出也不会把配置弄坏
    let tmp = dir.join("config.json.tmp");
    fs::write(&tmp, s).map_err(|e| e.to_string())?;
    fs::rename(tmp, path(dir)).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn switching_provider_preserves_recording_setting_and_keys_on_disk() {
        let dir = std::env::temp_dir().join(format!("tooltree-config-{}", std::process::id()));
        let config = RwLock::new(Config::default());
        let paused = update(&dir, &config, |c| {
            c.clip_enabled = false;
            c.translate.deepl_key = "demo".into();
        }).unwrap();
        assert!(paused.recording);
        let change: Patch = serde_json::from_str(r#"{"translate":{"provider":"deepl"}}"#).unwrap();
        let changes = update(&dir, &config, |c| change.apply(c)).unwrap();
        assert!(!changes.recording && !changes.retention && !changes.shortcuts);
        let saved = load(&dir);
        assert!(!saved.clip_enabled);
        assert_eq!(saved.translate.deepl_key, "demo");
        assert_eq!(saved.translate.provider, "deepl");
        let change: Patch = serde_json::from_str(r#"{"clipDays":0,"launcherShortcut":""}"#).unwrap();
        let changes = update(&dir, &config, |c| change.apply(c)).unwrap();
        assert!(changes.shortcuts && changes.retention && !changes.recording);
        assert_eq!(load(&dir).clip_days, 0);
        assert!(load(&dir).launcher_shortcut.is_empty());
        assert!(!load(&dir).clip_enabled);
        fs::remove_file(path(&dir)).unwrap();
        fs::remove_dir(dir).unwrap();
    }

    #[test]
    fn failed_save_keeps_active_config() {
        let file = std::env::temp_dir().join(format!("tooltree-config-file-{}", std::process::id()));
        fs::write(&file, b"").unwrap();
        let config = RwLock::new(Config::default());
        assert!(update(&file, &config, |c| c.clip_enabled = false).is_err());
        assert!(config.read().unwrap().clip_enabled);
        fs::remove_file(file).unwrap();
    }
}
