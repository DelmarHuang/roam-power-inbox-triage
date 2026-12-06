# Roam Power Inbox Triage 收件箱分拣

**Roam 的收件箱清零工具：把 #inbox 标签、收件箱页里捕获的内容一条条处理掉，每条只需按一个键。**


▶ **[在 YouTube 看演示](https://youtu.be/Grpj0nhj6vs)** · [50 秒看完 10 个 Roam Power 插件](https://youtu.be/i9vgICCSAX0)

[English](README.md)

## 为什么用它

- **捕获容易，处理难。** Desk、Sidecar、Quick Capture 让记录毫不费力；Inbox Triage 让“这条放哪”只需几秒。
- **一次只看一条。** 用 Roam 原生渲染（可直接编辑）显示当前条目，附页面、面包屑和捕获时间。
- **单键决策。** `M` 移到页面、`S` 安排日期、`T` 转待办（已经是 TODO 时不显示）、`K` 保留、`X` 删除、`J`/`L` 跳过/上一条、`O` 侧栏打开、`U` 撤销。
- **安全。** 删除被别处引用的块会先确认；每一步都能以原 uid、原位置、原子块撤销。
- **保护原文结构。** 只允许删除没有母块、也没有子块的独立块；遇到嵌套块或带子块的块时，会跳到母块并选中目标块供检查。
- **懂你的记录习惯。** 只写 `#inbox` 的父块，其子块逐条进入队列，清空后父块自动移除。

## 安装

1. 在 Roam 中打开 **Settings → Roam Depot**，启用 **Developer mode**。
2. 选择 **Load Developer Extensions from URL**，粘贴：
   `https://raw.githubusercontent.com/DelmarHuang/roam-power-inbox-triage/main/`
3. 在 **Settings → Roam Power Inbox Triage** 中调整设置。

## 使用

1. 给任意块加 `#inbox`（或在设置里指定收件箱页）。
2. 点顶栏的收件箱按钮（角标显示待处理数量），或运行 **Inbox Triage: Open**。
3. 每条按一个键处理。按 `?` 查看快捷键，`Esc` 退出。


## 命令

- Inbox Triage: Open
- Inbox Triage: Undo last action
- Inbox Triage: Add focused block to inbox
- Block menu → Extensions → Inbox Triage: Add to inbox

## 设置

- 收件箱标签（默认 `inbox`，可自行填写页面名）
- 全图纳入长期未编辑的 TODO（默认 30 天、最多 50 条；数量设为 0 纳入全部，天数设为 0 关闭）
- 收件箱页（可选）
- 顺序：从旧到新 / 从新到旧
- 只看我创建的块（多人 graph）
- 安排日期：添加日期链接，或移到当天日记页
- 移动到页面：放在底部 / 顶部
- 顶栏按钮
- 主页面悬浮按钮
- 界面语言：自动 / English / 简体中文

## 隐私与数据

不联网。可选的 AI 工具 `list_inbox`（通过 `extensionAPI.ai`）允许连接到你 graph 的 agent 读取收件箱条目。

## 已知限制

- 拦截单字母按键的浏览器插件（Vimium、Surfingkeys）可能吞掉快捷键——请在其中排除 roamresearch.com，或直接点按钮。Roam 桌面版不受影响。
- 撤销记录在 Roam 刷新后清空。
- 长期未编辑筛选只检查 TODO 块；默认阈值为 30 天，默认最多纳入 50 条。数量设为 0 会纳入全部符合条件的 TODO，队列可能很长。点击“保留”会记住该 TODO 当前的编辑版本；再次编辑且重新达到期限后才会出现。

## 质量

使用 Roam 自带的 React 与 Blueprint（不打包 UI 框架），提供 English 与简体中文界面，适配明暗主题。禁用后它添加的一切都会被移除。经过单元测试与真实 Roam graph 中的端到端测试。

## 许可

MIT © 2026 Michael Zhang (dragonforce2010)
