# Prompt Forge · 动漫提示词生成器

把原网页 `提示词生成器.html` 做成的 Windows 桌面软件。标签勾选和提示词生成与原页面一致。

## 在 Windows 上直接用

1. 安装 [Node.js 18+](https://nodejs.org/)（若只运行已打包的 exe，可跳过）。
2. 若仓库里已有 `dist/PromptForge-1.1.0-setup.exe` 或 `dist/PromptForge-1.1.0-portable.exe`：
   - 安装版：双击 `setup.exe`，按向导安装，开始菜单会出现 **Prompt Forge**。
   - 便携版：双击 `portable.exe` 即可运行，不必安装。
3. 若还没有 exe，在本目录打开 PowerShell 或命令提示符：

```bat
npm install
npm start
```

或双击 / 运行：

```bat
scripts\build-windows.bat
```

打包完成后，安装包和便携版会出现在 `dist` 目录。

## 开发与打包

```bash
npm install
npm start
npm run dist:win
```

`npm run dist:win` 会生成：

- `dist/PromptForge-1.1.0-setup.exe` — NSIS 安装程序
- `dist/PromptForge-1.1.0-portable.exe` — 免安装便携版

在 Linux 上交叉编译 Windows 包时，需要 Wine（含 32 位支持）。推送到 GitHub 后，也可以在 Actions 的 `windows-build` 任务里下载 Windows 安装包和便携版。

## 功能

标签库按更细的中文分类浏览，正向/负面提示词、语义排序、复制、预设、角色库、存档、逆向识别、图片反推、翻译、本机 ComfyUI 生图。首次打开会显示 NSFW 分类。

本机数据保存在 Electron 的用户目录（Windows 上一般是 `%APPDATA%\Prompt Forge`）。

ComfyUI 生图：先启动本机 ComfyUI（默认 `http://127.0.0.1:8188`）。桌面版会尝试在 `127.0.0.1:8199` 提供与原页面兼容的 CORS 代理。
