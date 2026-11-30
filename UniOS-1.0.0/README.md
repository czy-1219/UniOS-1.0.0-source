# UniOS

UniOS 是本地运行的个人成长工作台，用来记录学习项目、技能里程碑、科研实验、知识笔记和每周复盘。每台电脑使用自己的 SQLite 数据库和附件目录，网页只监听本机的 `127.0.0.1`。

## 下载后启动

Windows x64 推荐从 [GitHub Releases](https://github.com/czy-1219/UniOS-1.0.0-source/releases) 下载 `UniOS-1.0.2-windows-x64.zip`。解压后双击 `Start-UniOS.cmd`，即可启动内置的 Node.js 和 SQLite。升级时关闭旧版，把新版解压到新目录，继续使用同一个本机数据目录。

### 源码版

1. 安装 [Node.js](https://nodejs.org/en/download)（推荐 24，最低 22.2）。安装包包含 npm。
2. 解压 UniOS 源码 ZIP。Windows 双击 `Start-UniOS.cmd`。macOS 或 Linux 在解压后的项目目录运行 `npm run personal -- --open-browser`。
3. 第一次启动会联网安装依赖、构建并自动建库。随后浏览器会打开 [工作台](http://127.0.0.1:3000)。停止服务可在启动窗口按 `Ctrl+C`。

首次使用是空白工作区，可以直接新建项目。首次安装后，记录项目、笔记和周复盘可离线使用。GitHub 同步和外部 AI 服务需要联网。端口被占用时，可以运行 `npm run personal -- --port 3002 --open-browser`（PowerShell 用 `npm.cmd`）。

### 数据存在哪里

| 系统 | 新安装的默认目录 |
| --- | --- |
| Windows | `%LOCALAPPDATA%\UniOS` |
| macOS | `~/Library/Application Support/UniOS` |
| Linux | `$XDG_DATA_HOME/unios`，未设置时使用 `~/.local/share/unios` |

设置页会显示实际使用的路径。数据目录包含 `unios.db`、`artifacts/` 和已恢复的副本。已有项目内的 `storage/unios.db` 会继续在原目录使用。也可在 `.env.local` 里使用绝对路径指定 `UNIOS_STORAGE_DIR`。个人启动入口默认使用电脑时区，可用 `UNIOS_TIME_ZONE` 指定。

升级时，先从设置页导出 ZIP，再解压新版并启动。使用默认个人数据目录时，新版会打开同一份数据。原来使用项目内 `storage/` 的用户可把旧存储目录的绝对路径填入新版的 `.env.local`。若使用了自定义设置，请一并保留自己的 `.env.local`。

## 开发启动与源码打包

在 Windows PowerShell 中可用 `npm.cmd` 代替 `npm`。

```powershell
npm ci
npm run dev
```

开发模式默认使用项目里的 `storage/`，数据目录也可通过 `UNIOS_STORAGE_DIR` 指定。常规生产命令为 `npm run build` 和 `npm start`。

运行 `npm test` 可验证 GitHub 分页与备份恢复。运行 `npm run package:source` 可生成源码 ZIP 和 SHA-256 校验文件。在 Windows x64 和 Node.js 24 上运行 `npm run package:windows` 可生成带运行环境的便携包，首次打包需下载并校验官方 Node.js 压缩包。源码按 [MIT 许可证](LICENSE) 授权。

## GitHub 与模型

复制 [.env.example](.env.example) 为 `.env.local`，修改后重启。

- 公开仓库可直接同步。私有仓库需要配置有读取权限的 `GITHUB_TOKEN`。绑定后可手动同步，进入项目时会对超过 30 分钟未同步的仓库发起同步。同步会翻完本轮提交分页再更新同步时间。旧版漏记的提交可用「补查历史提交」找回。
- `LLM_API_KEY` 和 `LLM_MODEL` 启用 AI 功能。兼容服务可填写 `LLM_BASE_URL`（通常以 `/v1` 结尾）。点击 AI 操作时，相应的速记或项目记录将发送给该服务。
- `Cmd/Ctrl+K` 随时打开速记。设置页可下载完整 ZIP，其中包含 JSON、Markdown 和归档附件。

## 文献、日历和复盘

- 新建项目时可以选择论文组会、课程作业或个人开发模板，填写交付目标、学习目标和第一个里程碑的达成标准。学期、角色等选项在「更多设置」中。
- 在项目页快速记录，收件箱会预选当前项目。转成任务后，首行作为标题，其余文字保存在任务说明中，点击「查看任务」即可继续编辑。
- 本周新增或编辑过的笔记和文献会进入周报。选择记录，填写结论，点击「写入周报」可保留原文链接。已关联项目的笔记也会更新项目活动时间。

- 项目的「技能里程碑」用于记录要练习的能力、达成标准和任务、笔记或提交证据。标记达成后会进入成长首页和当周复盘，关联的技能也可从证据库查看。

- 科研项目的「文献卡片」可选择已有的项目 PDF，或在保存卡片后上传 PDF。关联的文件可在卡片上预览或下载。
- 「日历」显示项目截止、未完成任务到期和活动记录。可从「大学生涯」逐级打开学年、学期、月份和当天明细。生涯默认从当前学年 9 月起算四年，可设置入学年月及 1 至 8 年学制；每学年按两个连续六个月的学期划分。设置保存在本机工作区，并随备份导出和恢复。
- 「周复盘」按工作区时区的周一至周日归档，同一周再次保存会更新原周报。早期按滚动日期归档的周报仍可查看。

## 恢复备份

在设置页选择 UniOS 导出的 ZIP，先预览项目、笔记和附件数量，再点「恢复到独立工作区」。页面会提供启动命令，在另一个本地端口打开恢复后的副本。导出和恢复均使用 256 MB 的 ZIP 上限和 768 MB 的解压总量上限。附件缺失、无法读取或超限时，设置页会提示具体原因。

## 数据库

`npm run db:generate` 从 Drizzle Schema 生成迁移。`npm run db:push` 应用已生成的迁移和 FTS5 初始化。可用 `UNIOS_STORAGE_DIR` 指向独立的数据目录。

项目绑定 ID 和 GitHub SHA 共同组成提交记录的主键。同一提交可以出现在多个项目中，界面和导出保留原始 GitHub SHA。

