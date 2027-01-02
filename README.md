# 提示词整理

Windows 桌面提示词软件，按 [Danbooru 标签超市](https://tags.novelai.dev/) 的分类、配图和提示词整理而成。安装后可离线使用。

界面模仿 Apple iOS，并使用液态玻璃：半透明面板、背景模糊、高光描边，以及顶部五个模式开关。首次打开默认是：

- 亮色模式（灯泡，关闭）
- 显示配图（开启）
- 指数步进 `aˣ`（关闭线性步进）
- WebUI 强调符号 `()`（开启）
- 显示 NSFW / 限制级（红色盾牌，开启）

源站中涉及未成年人的标签、角色、模型和配图已排除。成人向 NSFW 内容会显示。

## 在 Windows 上运行

推荐直接下载 GitHub Releases 里的便携版或安装包，无需安装 Node.js。

从源码运行时，需要先安装 [Node.js](https://nodejs.org/) 18 或更高版本。

```bat
start.bat
```

或：

```bat
npm install
npm start
```

打包便携版 / 安装包：

```bat
npm install
npm run dist:win
```

生成文件在 `dist/`。

## 数据来源

分类、中文名、预设和配图来自开源项目 [danbooru-diffusion-prompt-builder](https://github.com/wfjsw/danbooru-diffusion-prompt-builder)，遵循 AGPL-3.0。详见 `LICENSE` 与 `NOTICE`。
