# UniOS · 个人成长工作台

UniOS 把个人项目、学习目标、技能证据和周复盘放在同一个本地工作区。你可以为项目设定里程碑，再把任务、笔记和 GitHub 提交关联到它，复盘时直接查看原始记录。

[下载 UniOS 1.0.0](https://github.com/czy-1219/UniOS-1.0.0-source/releases/tag/v1.0.0) · [完整使用说明](UniOS-1.0.0/README.md)

![UniOS 成长工作台，显示示例项目、技能与待办](docs/dashboard.png)

## 快速启动

1. 安装 [Node.js 24](https://nodejs.org/en/download)。
2. 从 Release 下载并解压 `UniOS-1.0.0-source.zip`。
3. Windows 双击 `Start-UniOS.cmd`。macOS 或 Linux 在解压后的目录运行 `npm run personal -- --open-browser`。
4. 首次启动会联网安装依赖并构建。完成后访问 [本机工作台](http://127.0.0.1:3000/)。

使用 GitHub 的「Code → Download ZIP」下载时，请先进入解压目录中的 `UniOS-1.0.0/`。本版本已在 Windows 与 Node.js 24 上验收。

## 功能与数据

- 用项目文件夹管理任务、实验、文献 PDF 和成果附件。
- 给技能里程碑关联任务、笔记和 GitHub 提交，达成后纳入周复盘。
- 用分类知识库和月历回看学习记录。
- 数据保存在本机的 SQLite 数据库和附件目录。可在设置页导出 ZIP 并恢复到独立工作区。

本项目按 [MIT 许可证](LICENSE) 授权。
