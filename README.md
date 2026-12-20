# DSH 插件索引

这是 [ThunderKingg](https://github.com/ThunderKingg) 的 DeepSeek Harness 插件仓库，同时提供可直接添加到 DSH 的插件市场索引。

## 添加索引

在 DeepSeek Harness 中打开 **插件 → 发现 → 添加索引源**，填入：

```text
https://thunderkingg.github.io/dsh-wl-plugin-market/index.json
```

索引为 DSH 插件市场 `format: 1` 格式，插件通过本仓库的 Git 提交安装。

## 仓库结构

```text
.
├── index.json
├── README.md
└── plugins/
    ├── dsh-programming-preset/
    │   ├── package.json
    │   └── cordis.patch.yml
    └── dsh-wl-session-delete/
        ├── package.json
        ├── cordis.patch.yml
        ├── index.js
        ├── client.js
        ├── session-delete.js
        ├── icon.svg
        ├── README.md
        └── locale/
```

## 插件

### 编程模式（`dsh-programming-preset`）

基于标准模式精简的编程专用 Agent 预设，专注软件设计、实现、调试、测试与维护。保留编码工具链、技能加载、项目指令、子代理与工作流，移除无关的日程、持久目标、文档/演示交付及 DSH 运行时和插件管理能力。

安装后，在新建会话的模式选择中选择 **编程模式**。

### 会话删除（`dsh-wl-session-delete`）

在侧栏每个会话的更多操作菜单中，于「归档会话」下方新增「删除会话」。确认后会停止该会话仍在运行的工作、按需安全关闭活动中的 Agent，永久删除该会话自己的文件，并更新工作区、置顶和归档记录。

仅删除所选会话，不级联删除分叉、子会话或附件。运行要求：DeepSeek Harness `0.3.0-rc.4` 的 Web GUI 与默认 JSONL 会话持久化后端。

## 更新索引

修改 `plugins/` 中的插件后，先提交并推送插件文件，再把 `index.json` 中对应版本的 `source.commit` 更新为该提交的完整哈希并再次提交。`source.path` 是相对仓库根目录的插件目录，例如 `plugins/dsh-wl-session-delete`。

可使用 DSH 自带的 `@deepseek-ai/dsh-plugin-market-index` 的 `parseMarketIndex` 校验索引。
