# ComfyUI 提示词管理器

Windows 桌面端提示词管理器。界面参考 Prompt Forge：顶栏搜索与操作、左侧分类、中间标签词库，右侧保留选中提示词预览图，并按 ComfyUI 规范拼接已选提示词。

## 功能

- 按参考页的分类词库组织提示词，支持中文对照、正向 / 负面、随机组合和逆向识别
- 顶栏提供 AI 选词、翻译、图片反推、角色库、预设、存档和生图
- 右侧输出区可切换 SD / WebUI、NovelAI、纯标签，并支持括号转义、语义排序、清空和生图
- 设置里可开关 NSFW 分类（默认关闭）、默认输出语法、随机组合数量、自动保存和自动翻译
- 成人分类默认隐藏；词库不收录未成年相关标签
- 新建、编辑、删除提示词，并为每条提示词附加预览图
- 左侧可创建新分类，分类会保存到本地
- 顶栏提供「添加提示词」入口
- 点击右侧预览区或标签上的图片入口，可以直接添加或更换图片
- 按分类浏览，按中文或英文搜索
- 单击卡片查看右侧预览
- 勾选多条提示词后，按 ComfyUI 习惯用 `, ` 拼接
- 自动去掉空白、丢弃空片段、折叠重复分隔符，并保留 `(token:1.2)` 权重写法
- 一键复制拼接结果
- 数据保存在本机用户目录，重启后仍在
- 首次启动会写入参考页提示词库；成人分类默认不显示
- 侧栏提供「清空」，会清掉已选、自定义标签与设置

拼接规则示例：

```text
masterpiece, best quality, 1girl, (blue eyes:1.2)
```

## 在本机开发运行

需要 Node.js 18 或更高版本。

```bash
npm install
npm test
npm start
```

在 Linux 开发机上如果 Electron 沙箱受限，可使用：

```bash
npm run start:linux
```

数据文件位置：

- Windows：`%APPDATA%\comfyui-prompt-manager\`
- 开发验证时的 Linux：`~/.config/comfyui-prompt-manager/`

其中包含 `prompts.json` 和 `images/` 预览图。

## 在 Windows 上打包安装程序

当前开发环境是 Ubuntu，无法在此直接生成正式的 Windows 安装包。请在 Windows 电脑上执行：

```bat
npm install
npm test
npm run dist:win
```

完成后，安装程序会出现在 `dist\ComfyUI-Prompt-Manager-Setup-1.0.0.exe`。

如果只需要免安装便携版：

```bat
npm run dist:win:portable
```

打包配置写在 `package.json` 的 `build` 字段中，使用 `electron-builder` 生成 NSIS 安装程序。

## 项目结构

```text
src/main/          Electron 主进程与本地存储
src/renderer/      中文桌面界面
src/shared/        ComfyUI 提示词拼接
src/seed/          首次启动示例数据与预览图
tests/             拼接规则测试
```
