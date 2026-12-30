<div align="center">

# ToolTree

**免费、开源的开发者工具箱：常用开发工具 + 剪贴板历史 + 截图，支持 macOS、Windows 和 Linux。**

基于 Rust 和 Tauri 构建，常驻托盘，全局快捷键随时唤起。剪贴板历史、JSON 对比和二维码生成都在本地处理。在线翻译会将原文发送给所选服务商，检查更新时会访问 GitHub。

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
![Platforms](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey)

[English](README.md) · 简体中文

[**下载**](https://github.com/ADroidCoder/ToolTree/releases/latest) · [功能](#功能) · [从源码构建](#从源码构建)

</div>

## 下载

在 [**Releases 页面**](https://github.com/ADroidCoder/ToolTree/releases/latest) 下载最新安装包。

| 平台 | 文件 |
|---|---|
| macOS（Apple 芯片） | `ToolTree_<版本>_aarch64.dmg` |
| macOS（Intel） | `ToolTree_<版本>_x64.dmg` |
| Windows 10 / 11（x64） | `ToolTree_<版本>_x64-setup.exe` 或 `ToolTree_<版本>_x64_en-US.msi` |
| Linux（x64） | `ToolTree_<版本>_amd64.deb`（Ubuntu、Debian）、`ToolTree-<版本>-1.x86_64.rpm`（Fedora、openSUSE）或 `ToolTree_<版本>_amd64.AppImage`（其他发行版，加上执行权限直接运行） |

> [!NOTE]
> 安装包暂时没有代码签名。
> - **macOS**：如果提示“已损坏”或“无法打开”，在终端运行一次 `xattr -cr /Applications/ToolTree.app`，或者右键点应用选择“打开”。
> - **Windows**：如果出现 SmartScreen 提示，点“更多信息 → 仍要运行”。

## 功能

### 启动器

按 `⌥Space`（Windows / Linux：`Ctrl+Alt+Space`）在屏幕上方弹出搜索框，一个框搞定：

- **打开应用**：显示应用图标，支持拼音和首字母（`wx` 找到微信、`vsc` 找到 Visual Studio Code），常用的排在前面
- **查找文件**：按文件名搜用户目录；以 `f ` 开头只搜文件。macOS 用 Spotlight 索引，Windows 装了 [Everything](https://www.voidtools.com/) 时用它（需要把 `es.exe` 放进 PATH），Linux 用 `plocate` / `locate`，都没有时在用户目录里直接找
- **文件与目录**　粘贴绝对路径、`~/` 路径或 `file://` 地址，可打开文件、定位到所在文件夹或复制绝对路径。HTML 文件还可以用默认浏览器预览，保留文件网址中的查询参数和锚点。
- **网址**　输入 `github.com` 或 `localhost:3000`，可以用浏览器打开、查看参数或生成手机扫码预览。手机访问电脑上的服务时，请使用可访问的局域网地址。
- **计算器**：输入 `12*8+3`、`2^10`、`sqrt(2)`、`200*15%` 直接出结果，回车复制；全角符号和 × ÷ 也认
- **工具和命令**：搜到的开发工具直接打开；粘贴 JSON、时间戳等内容会推荐对应的工具；还能截图、打开剪贴板历史
- **选择与执行**　按 ↑ ↓ 或单击选项查看详情。按回车、双击选项或点右下角按钮执行。文件可用 `⌘↵` 在访达中定位。启动器中按 `Esc` 先清空，再关闭。

首页的智能识别框、`⌘K` 命令面板和剪贴板详情也提供相同的文件和网址操作。启动器把 `main.cc` 这类输入识别成网址时，可选“按文件名搜索”，也可以输入 `f main.cc`。

> 应用图标目前只在 macOS 上显示，Windows 和 Linux 上用通用图标。

### 开发工具

| 分类 | 工具 |
|---|---|
| 格式与转换 | JSON（格式化、压缩、转义、排序、转 YAML、生成 TypeScript 类型）、进制转换（BigInt）、颜色转换（HEX / RGB / HSL / HSV、对比度检查） |
| 编码解码 | Base64（文本、文件、图片预览）、URL 编解码（拆解网址和参数）、JWT 解析（过期时间、HMAC 签名校验） |
| 生成与加密 | UUID v4 / v7、ULID、NanoID（含时间解析），哈希（MD5、SHA 系列、文件哈希、HMAC），二维码生成（自定义颜色、尺寸和容错级别，复制或导出 PNG / SVG） |
| 文本 | 文本对比（行内差异高亮）、正则测试（常用正则库、替换预览）、命名转换和字数统计、翻译（默认免费，也可以填腾讯云 / 阿里云 / DeepL 的密钥） |
| 时间 | 时间戳转换（秒、毫秒、微秒、纳秒，多时区） |

JSON 格式化、压缩和排序会保留长整数及小数的原始写法。翻译页用“联网翻译”或 `⌘/Ctrl+Enter` 发送原文。“输入时自动翻译”默认关闭，开启后仅在新输入时触发。恢复草稿和切换服务都不会发送原文。

### 剪贴板历史

- 自动记录复制的文本、图片和文件，相同内容只保留一条
- 搜索、按类型筛选、置顶；按条数和天数自动清理
- **自动识别内容**：复制的是 JSON、时间戳、JWT、Base64、网址、颜色……会标出类型，一键用对应工具打开
- **剪贴板对比**　从首页或剪贴板历史进入，可跨搜索结果勾选两条文本记录。JSON 按字段和数组下标对齐，默认忽略 `requestId` 和 `timestamp`，可取消勾选查看全部。普通文本按行对比。支持只看差异、交换左右和复制原文。
- 快捷面板按回车会复制选中项。macOS 和 Windows 开启自动粘贴后，会在确认目标应用和剪贴板仍匹配时发送粘贴快捷键。Linux 仅复制。
- macOS 会跳过标记为隐藏的内容，并支持按应用名忽略记录。

### 截图

- 悬停自动识别窗口，单击选中整个窗口；拖动自由框选，拖动边角调整大小，方向键微调
- 标注：矩形、椭圆、箭头、画笔、文字、马赛克、序号，可选颜色和粗细，`⌘Z` 撤销
- 放大镜显示坐标和颜色，没选区域时按 `C` 复制鼠标位置的颜色
- 回车或双击复制，`⌘S` 保存，`F3` 钉在桌面上（贴图可以拖动、滚轮缩放、双击关闭）
- 多显示器、Retina 屏按原始分辨率导出；框选时画面是静止的，视频和动画不会影响结果

> macOS 上截图需要在 系统设置 → 隐私与安全性 → 屏幕录制 里允许 ToolTree。从 0.1.3 或更早的版本升级上来后，需要在那里把 ToolTree 删掉（点“−”）再重新授权一次，“辅助功能”也一样；之后的更新不用再授权。

### 快捷键

| 快捷键 | 作用 |
|---|---|
| `⌥Space`（Windows / Linux：`Ctrl+Alt+Space`） | 打开启动器：搜索应用、文件和工具，也能算数 |
| `⌘⇧V`（Windows / Linux：`Ctrl+Shift+V`） | 弹出剪贴板历史面板 |
| `⌘⇧1`（Windows / Linux：`F1`） | 截图 |
| `⌘K` | 在主窗口里搜索工具，粘贴内容可以自动识别 |

全局快捷键可以在设置里修改。工具搜索支持拼音和首字母，比如 `zz` 找到正则测试、`sjc` 找到时间戳。

> macOS 上“选中后直接粘贴”需要在 系统设置 → 隐私与安全性 → 辅助功能 里允许 ToolTree。

### 应用

- **深色 / 浅色 / 跟随系统**三种外观，**中英文界面**（默认跟随系统语言，可以在设置里切换）。
- 开机启动，启动后只在菜单栏（托盘）里待命。
- **自动更新**：后台检查 GitHub Release，有新版本时在侧边栏底部提示，一键安装并重启；也可以在 设置 → 通用 里手动检查。更新包带签名，安装前会校验。

## 从源码构建

**环境要求**

- [Rust](https://rustup.rs/) 1.85 或更新
- [Node.js](https://nodejs.org/) 22 或更新
- 仅 Linux：`libwebkit2gtk-4.1-dev`、`libgtk-3-dev`、`librsvg2-dev`、`libayatana-appindicator3-dev`、`libxdo-dev`，以及截图要的 `libxcb1-dev`、`libxrandr-dev`、`libpipewire-0.3-dev`、`libwayland-dev`、`libegl-dev`、`libgbm-dev`、`libclang-dev`（Ubuntu / Debian 的包名；需要 PipeWire 1.0 以上，Ubuntu 24.04 或更新）
- 仅 Windows：[WebView2](https://developer.microsoft.com/microsoft-edge/webview2/)（Windows 10/11 一般自带）和 Visual Studio C++ 生成工具

```bash
git clone https://github.com/ADroidCoder/ToolTree.git
cd ToolTree
npm install

npm run tauri dev      # 开发模式运行
npm run tauri build    # 打包安装包
```

**测试**

```bash
cargo test -p tooltree-core   # 剪贴板存储、哈希
npm test                      # 内容识别、各工具的转换逻辑、截图标注
npm run check                 # 类型检查
```

**发布新版本**由 [GitHub Actions](.github/workflows/build.yml) 完成：

1. 把 `src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml`、`package.json` 里的版本号改成新版本（三处必须一致，CI 会检查）。
2. 提交后推送标签：`git tag v0.2.0 && git push origin v0.2.0`。
3. CI 打出 Windows、两种 Mac 和 Linux 的安装包，发布 Release，并附上 `latest.json`，已安装的用户会收到更新提示。

第一次发版前，在仓库 Settings → Secrets and variables → Actions 里添加自动更新的签名私钥：`TAURI_SIGNING_PRIVATE_KEY`（私钥文件的内容）和 `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`（私钥密码）。私钥一旦丢失，已经安装的版本就再也收不到更新，请务必备份。

平时推送代码只跑测试；在 Actions 页面手动运行可以只打包不发布，安装包在这次运行的 Artifacts 里下载。

## 新增一个工具

在 `src/tools/` 下建一个目录，放 `index.ts`（名字、分类、图标、搜索关键词）和 `Tool.svelte`，会自动出现在侧边栏和搜索里，不需要改其他地方。参考 `src/tools/radix/`。

如果这个工具能识别某种剪贴板内容，在 `src/lib/detect.ts` 里加一条规则。

## 项目结构

```
crates/tooltree-core/   剪贴板历史存储（SQLite + PNG）、哈希，和界面无关，可以单独测试
src-tauri/              托盘、全局快捷键、剪贴板监听、截屏、启动器（应用列表、文件搜索）、窗口
src/tools/              每个工具一个目录，自动注册
src/components/         主窗口界面
src/windows/            启动器、剪贴板弹出面板、截图编辑、贴图
src/lib/shot/           截图标注的形状和绘制（显示和导出共用）
tests/                  前端测试
```

**技术栈：** Rust · [Tauri 2](https://tauri.app/) · [Svelte 5](https://svelte.dev/) · [xcap](https://github.com/nashaofu/xcap) · [arboard](https://github.com/1Password/arboard) · SQLite · TypeScript

## 参与贡献

欢迎提 Issue 和 Pull Request。提交 PR 前请确认 `cargo test -p tooltree-core`、`npm test` 和 `npm run check` 都能通过。

## 开源协议

本项目基于 [Apache License 2.0](LICENSE) 开源：可以免费用于个人和商业用途，可以修改和再发布；再发布时需要保留版权和协议声明，并注明修改过的地方。
