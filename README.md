# UniOS · 个人成长工作台

UniOS 把个人项目、学习目标、技能证据和周复盘放在同一个本地工作区。你可以为项目设定里程碑，再把任务、笔记和 GitHub 提交关联到它，复盘时直接查看原始记录。

[下载 Windows x64 桌面版](https://github.com/czy-1219/UniOS-1.0.0-source/releases/download/v1.0.4/UniOS-1.0.4-desktop-windows-x64.zip) · [下载与校验](https://github.com/czy-1219/UniOS-1.0.0-source/releases/tag/v1.0.4) · [完整使用说明](UniOS-1.0.0/README.md)

1.0.4 桌面版与源码版新增工作台统计、16 周成长热力图、全局搜索和成果中心，支持勾选成果导出 Markdown。下图展示旧版 v1.0.3。

![UniOS v1.0.3 工作台](docs/dashboard.png)

## 快速启动

**Windows x64** 下载桌面版 ZIP，完整解压后双击 `UniOS.exe`。工作台在独立窗口打开。

**macOS / Linux 或源码开发** 安装 [Node.js 24](https://nodejs.org/en/download)，下载源码 ZIP 并解压，在解压目录运行 `npm run personal -- --open-browser`。首次启动需要联网安装依赖。如果使用 GitHub 的「Code → Download ZIP」，请先进入解压目录中的 `UniOS-1.0.0/`。

升级时先关闭旧版，把新 ZIP 解压到新目录，再启动新版。Windows 默认数据保存在 `%LOCALAPPDATA%\UniOS`，设置页可以查看实际路径。使用旧项目内 `storage/` 的用户可以按完整使用说明指定旧数据目录。

## 功能与数据

- 用项目文件夹管理任务、实验、文献 PDF 和成果附件。
- 给技能里程碑关联任务、笔记和 GitHub 提交，达成后纳入周复盘。
- 从大学生涯逐级查看学年、学期、月份和每日记录。新工作区从空白开始。
- 数据保存在本机的 SQLite 数据库和附件目录。可在设置页导出 ZIP 并恢复到独立工作区。

本项目按 [MIT 许可证](LICENSE) 授权。
