# LearnHarness 简体中文补丁

给 LearnHarness **0.8.0 Windows x64 官方安装版**使用的社区汉化补丁。运行一个 PowerShell 脚本即可应用，支持备份和还原。

[下载汉化补丁](https://github.com/BIGPIGFEET/LearnHarness-zh-cn-patch/releases/tag/v0.8.0) · [下载官方 0.8.0 安装包](https://github.com/amosblomqvist/learnharness/releases/tag/v0.8.0)

## 应用补丁

1. 安装官方发布页上的 `LearnHarness-0.8.0-x64-setup.exe`。如果 LearnHarness 正在运行，先退出。
2. 从补丁发布页的 **Assets** 下载 `LearnHarness-0.8.0-Windows-zh-CN.ps1`。
3. 在补丁所在文件夹打开 PowerShell，运行下面的命令，再从开始菜单打开 LearnHarness。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\LearnHarness-0.8.0-Windows-zh-CN.ps1" -Action Apply
```

补丁默认查找 `%LOCALAPPDATA%\Programs\learnharness`。自定义安装路径时，在命令末尾添加 `-InstallDir "D:\Apps\LearnHarness"`。

## 检查与还原

- **检查**。把命令里的 `-Action Apply` 改为 `-Action Check`，可查看匹配情况和已汉化文件数。
- **还原**。退出 LearnHarness，把 `-Action Apply` 改为 `-Action Restore`，再重新打开应用。脚本会恢复原始应用资源。
- **升级**。官方更新会覆盖应用资源。升级到 0.8.0 后，请重新应用本页的补丁。仍在使用 0.7.0 的用户请下载 [0.7.0 补丁](https://github.com/BIGPIGFEET/LearnHarness-zh-cn-patch/releases/tag/v0.7.0)。

首次应用时，脚本会把原始资源备份到安装目录下的 `LearnHarness-zh-CN-0.8.0-backup/`。校验发现版本或文件不匹配时，脚本会停止。补丁操作范围是应用安装目录，聊天记录、账号和个人设置保存在独立的用户数据目录。

## 汉化范围

覆盖主页、侧边栏、新建会话、知识图谱、设置、Windows 菜单，以及编程题、绘图板、记忆卡片和富媒体代码块插件的常用文案。少量界面文字、第三方内容和模型名称仍使用原文。需要 AI 用中文讲解时，可以在会话开头指定简体中文。

0.8.0 新增社区插件目录、受限模式和外观中的“默认展开”选项，并补充了语音输入、密钥管理和知识提取的提示。官方安装包已修复 Shiki 依赖路径，本版补丁无需创建目录链接。

已在官方 Windows x64 安装包的解压副本上验证检查、应用、重复应用和还原。用 Edge 检查了主页、服务商、外观、内置插件列表、社区插件目录和详情页。Windows 菜单已通过打包内容和菜单模板校验，未实测 Electron 桌面窗口。

## 构建与许可

普通用户直接下载发布页的 PS1。维护补丁时，可以查看 [`source/`](source/) 中的翻译表、安装脚本模板和生成代码。在仓库目录使用 Node.js 26 和一份原版 0.8.0 Windows x64 安装重建。

```powershell
npm --prefix source ci
npm --prefix source run build -- "$env:LOCALAPPDATA\Programs\learnharness"
```

生成结果在 `dist/LearnHarness-0.8.0-Windows-zh-CN.ps1`，构建只读取作为输入的安装目录。

原项目为 [LearnHarness v0.8.0](https://github.com/amosblomqvist/learnharness/tree/v0.8.0)，对应上游提交 [`0aecb36`](https://github.com/amosblomqvist/learnharness/commit/0aecb368fd47d4ad679949664c581cff74f9cce2)。仓库现有的 [MIT 许可证](LICENSE) 适用于本项目独立编写的工具和文档。生成补丁含上游代码，按 [AGPL-3.0-only](LICENSE-AGPL-3.0) 分发。
