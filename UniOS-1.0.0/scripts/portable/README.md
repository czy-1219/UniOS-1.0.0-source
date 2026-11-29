# UniOS Windows x64 便携版

解压整个 ZIP，然后双击 `Start-UniOS.cmd`。浏览器会打开 [本机工作台](http://127.0.0.1:3000/)。启动时使用包内的 Node.js 和 SQLite。关闭服务可在启动窗口按 `Ctrl+C`。

## 数据与升级

- 默认使用 `%LOCALAPPDATA%\UniOS`。设置页会显示实际数据目录。
- 升级前从设置页导出备份，然后关掉旧版。把新版解压到新目录，再双击启动。新版会打开同一份默认数据。
- 如果原版使用项目内的 `storage/` 或自定义目录，请把包里的 `.env.example` 复制为 `.env.local`，将 `UNIOS_STORAGE_DIR` 设置为旧数据目录的绝对路径。
- GitHub 或 AI 配置可保存在数据目录里的 `.env.local`，新版可继续使用。自定义端口可在启动目录里的 `.env.local` 添加 `UNIOS_PORT=3002`，也可在 PowerShell 运行 `./Start-UniOS.cmd --port 3002`。

项目、笔记、附件和复盘可离线使用。GitHub 同步与外部 AI 服务需要联网。

[源码、使用说明与问题反馈](https://github.com/czy-1219/UniOS-1.0.0-source)
