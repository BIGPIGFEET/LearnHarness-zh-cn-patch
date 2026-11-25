# LearnHarness 简体中文补丁

给 LearnHarness **0.7.0 Windows x64 官方安装版**使用的社区汉化补丁。运行一个 PowerShell 脚本即可应用，支持备份和还原。

[下载汉化补丁](https://github.com/BIGPIGFEET/LearnHarness-zh-cn-patch/releases/tag/v0.7.0) · [下载官方 0.7.0 安装包](https://github.com/amosblomqvist/learnharness/releases/tag/v0.7.0)

## 应用补丁

1. 安装官方发布页上的 `LearnHarness-0.7.0-x64-setup.exe`。如果 LearnHarness 正在运行，先退出。
2. 从补丁发布页的 **Assets** 下载 `LearnHarness-0.7.0-Windows-zh-CN.ps1`。
3. 在补丁所在文件夹打开 PowerShell，运行下面的命令，再从开始菜单打开 LearnHarness。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\LearnHarness-0.7.0-Windows-zh-CN.ps1" -Action Apply
```

补丁默认查找 `%LOCALAPPDATA%\Programs\learnharness`。自定义安装路径时，在命令末尾添加 `-InstallDir "D:\Apps\LearnHarness"`。

## 检查与还原

- **检查**。把命令里的 `-Action Apply` 改为 `-Action Check`，可查看匹配情况和已汉化文件数。
- **还原**。退出 LearnHarness，把 `-Action Apply` 改为 `-Action Restore`，再重新打开应用。脚本会恢复原始应用资源，并撤销由补丁创建的 Shiki 依赖路径修复。
- **升级**。官方更新会覆盖应用资源。请为更新后的版本使用对应补丁。

首次应用时，脚本会把原始资源备份到安装目录下的 `LearnHarness-zh-CN-0.7.0-backup/`。校验发现版本或文件不匹配时，脚本会停止。补丁操作范围是应用安装目录，聊天记录、账号和个人设置保存在独立的用户数据目录。

## 汉化范围

覆盖主页、侧边栏、新建会话、知识图谱、设置、Windows 菜单，以及编程题、绘图板、记忆卡片和富媒体代码块插件的常用文案。少量界面文字、第三方内容和模型名称仍使用原文。需要 AI 用中文讲解时，可以在会话开头指定简体中文。

补丁同时修复了测试机上 0.7.0 原版的 Shiki 依赖路径问题。这个问题会让主页返回 HTTP 500，补丁使用安装包自带的依赖进行修复，整个应用过程可离线完成。

已在 Windows 安装副本上验证应用、重复执行和还原，并在 Edge 中检查了主页、新建会话、设置和内置插件列表。Windows 原生菜单已做打包内容与菜单模板校验，桌面窗口启动待实测。

## 构建与许可

普通用户直接下载发布页的 PS1。维护补丁时，可以查看 [`source/`](source/) 中的翻译表、安装脚本模板和生成代码。在仓库目录使用 Node.js 26 和一份原版 0.7.0 Windows x64 安装重建。

```powershell
npm --prefix source ci
npm --prefix source run build -- "$env:LOCALAPPDATA\Programs\learnharness"
```

生成结果在 `dist/LearnHarness-0.7.0-Windows-zh-CN.ps1`，构建只读取作为输入的安装目录。

原项目为 [LearnHarness v0.7.0](https://github.com/amosblomqvist/learnharness/tree/v0.7.0)，对应上游提交 [`0292b85`](https://github.com/amosblomqvist/learnharness/commit/0292b85bcce080cc685f85d174a8cb2cc553a0ad)。仓库现有的 [MIT 许可证](LICENSE) 适用于本项目独立编写的工具和文档。生成补丁含上游代码，按 [AGPL-3.0-only](LICENSE-AGPL-3.0) 分发。
