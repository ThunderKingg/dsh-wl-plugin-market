# dsh-wl-session-delete

在侧栏的会话「更多操作」菜单里，于「归档会话」下方新增一个红色「删除会话」操作。

## 使用方法

1. 在侧栏找到要删除的会话，点击该会话的 `···` 按钮（或右键会话）。
2. 选择「更多操作」菜单底部的「删除会话」。
3. 在确认框中选择「永久删除」。只取消时不会改动任何文件。

确认后，插件会按顺序：

- 停止该会话仍在运行的工作（回合、子智能体、后台任务和定时提醒）。
- 如果该会话仍在内存中打开，通过 DSH 自己的 Agent 生命周期优雅地关闭它并释放会话写入句柄。
- 删除该会话专属目录中的会话文件（默认 JSONL 后端的 `session*.jsonl.zstd` 等文件）。
- 从工作区登记、置顶集合和归档集合中移除该会话，并刷新侧栏。
- 如果删除的是当前会话，自动打开一个新会话。

## 范围与安全

- 这是不可恢复的操作；确认框会先说明影响范围。
- 只允许 DSH 的本机所有者通过界面调用。插件不会注册可供模型调用的删除工具。
- 只删除被选中的会话。它的分叉、子智能体会话、附件、工作区目录以及其他会话不会级联删除。
- 如果会话使用 SQLite 等非 JSONL 存储，或者会话文件路径不满足会话专属目录校验，插件会拒绝删除并显示原因。
- 如果无法安全关闭仍活动的会话，删除会在触碰文件之前中止，并提示重启 DeepSeek Harness 后重试。
- 运行要求：DeepSeek Harness `0.3.0-rc.4` 的 Web GUI 与默认 JSONL 会话持久化后端。

## English

**Session delete** adds a red **Delete session** action below **Archive session** in each Session's more menu (the sidebar `···` menu or right-click menu). After confirmation it stops any running work, gracefully closes a live Agent when present, removes the Session's own files, detaches it from Workspaces and the pin/archive sets, and navigates to a new Session if the deleted one was selected. It never deletes forked or child Sessions, attachments, Workspace directories, or other Sessions. Only the local owner can call it, and it registers no model-facing tool.
