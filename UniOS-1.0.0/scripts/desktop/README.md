# UniOS Windows 桌面版 1.0.4

新版新增工作台统计、16 周活动热力图、全局搜索和成果中心。选中成果后可导出 Markdown。

完整解压后双击 UniOS.exe。关闭主窗口会退出本次启动的本地服务。网页链接和需要单独打开的附件由默认浏览器打开。

桌面窗口使用 Microsoft Edge WebView2 Runtime。如果电脑缺少运行环境，请从微软的 WebView2 下载页安装 Evergreen x64 运行时。桌面包自带 Node.js 和 SQLite。

默认工作区是当前用户本机的 UniOS 数据目录。原先使用自定义工作区的用户可以继续设置 UNIOS_STORAGE_DIR。从源码版升级时可以运行 UniOS.exe --workspace "原源码目录"，沿用该项目的数据和配置。
