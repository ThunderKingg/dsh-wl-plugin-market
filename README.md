# DSH 插件索引

这是 [ThunderKingg](https://github.com/ThunderKingg) 的个人精选 DeepSeek Harness 插件市场：收录自己开发、常用的插件，也收录经过确认的第三方插件。第三方插件只引用原作者发布源，不复制到本仓库。

## 添加索引

在 DeepSeek Harness 中打开 **插件 → 发现 → 添加索引源**，填入：

```text
https://thunderkingg.github.io/dsh-wl-plugin-market/index.json
```

索引为 DSH 插件市场 `format: 1` 格式。自研插件使用本仓库 Git 提交作为来源，第三方插件使用原作者发布的 npm 包。

## 仓库结构

```text
.
├── index.json                       # DSH 插件市场索引
├── upstreams.json                   # 需要持续关注的第三方上游
├── scripts/
│   └── check-upstreams.mjs          # 上游更新检查脚本
├── README.md
└── plugins/                         # 只放自己开发或维护的插件源码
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

## 收录的插件

### 自研：编程模式（`dsh-programming-preset`）

基于标准模式精简的编程专用 Agent 预设，专注软件设计、实现、调试、测试与维护。保留编码工具链、技能加载、项目指令、子代理与工作流，移除无关的日程、持久目标、文档/演示交付及 DSH 运行时和插件管理能力。

安装后，在新建会话的模式选择中选择 **编程模式**。

### 自研：会话删除（`dsh-wl-session-delete`）

在侧栏每个会话的更多操作菜单中，于「归档会话」下方新增「删除会话」。确认后会停止该会话仍在运行的工作、按需安全关闭活动中的 Agent，永久删除该会话自己的文件，并更新工作区、置顶和归档记录。

仅删除所选会话，不级联删除分叉、子会话或附件。运行要求：DeepSeek Harness `0.3.0-rc.4` 的 Web GUI 与默认 JSONL 会话持久化后端。

### 第三方：Our Free Model（`@ebony-vinyl/dsh-our-free-model`）

在 DSH 中使用免费模型、管理账号渠道并查看模型用量。

- 作者：[Ebony-Vinyl](https://github.com/Ebony-Vinyl)
- 上游仓库：<https://github.com/Ebony-Vinyl/dsh-our-free-model>
- 索引收录版本：`3.1.5`
- 安装来源：原作者发布的 npm 包 `@ebony-vinyl/dsh-our-free-model@3.1.5`（不是同名的无 scope 包）
- 上游许可证：MIT

第三方插件由原作者维护，其代码、服务条款、网络请求和数据处理以原作者说明为准。索引只负责记录收录的版本和安装来源。

## 更新自研插件

修改 `plugins/` 中的插件后：

1. 提高该插件 `package.json` 的 `version`。
2. 提交并推送插件文件，取得包含插件代码的完整 40 位提交哈希。
3. 在 `index.json` 对应插件的 `versions` 中新增版本，填入 `version`、实际的 `publishTimestamp`、`source.commit` 和 `engines.dsh`。
4. 提交并推送索引，等待 GitHub Pages 更新。

`source.path` 是相对仓库根目录的插件目录，例如 `plugins/dsh-wl-session-delete`。自研插件的 `engines.dsh` 也必须与插件自己的 `package.json` 保持一致。

## 跟踪第三方更新

`upstreams.json` 记录需要关注的第三方上游。当前收录的 OFM 通过 npm 官方 registry 发布，脚本先从 `index.json` 读取已收录的最高版本，再比较 npm 的 `latest` 标签：

```powershell
node scripts/check-upstreams.mjs
```

检查脚本不需要安装依赖，只需要 Node.js 和 Git。输出会显示索引已收录版本、npm 最新版本、上游仓库默认分支 HEAD 和是否有更新。仓库 HEAD 只作为参考，因为它可能包含尚未发版的文档或代码提交。

当输出 **发现新版本** 时：

1. 查看上游 Release、变更说明和许可证。
2. 确认新版本兼容当前 DSH 并实际测试。
3. 在 `index.json` 中为它增加新的 `versions` 条目，并把 `publishTimestamp` 设为 npm 的实际发布时间，`source` 保持 `{"type":"npm"}`。
4. 提交并推送更新后的索引。

其他参数：

```powershell
node scripts/check-upstreams.mjs --json              # 机器可读结果
node scripts/check-upstreams.mjs --fail-on-update    # 有更新时退出码为 2，适合定时任务
```

### 再添加一个第三方插件

1. 确认原作者、包名、许可证和实际发布来源。
2. 在 `index.json` 的 `plugins` 中增加该插件，保留原作者 `author`、`homepage`、`repository`，并标记 `metadata.labels: ["third-party"]`。
   - npm 包：`"source": {"type":"npm"}`。
   - 只有 Git 仓库：使用作者仓库地址、实际包含该插件的完整提交哈希和相对插件目录。
3. 在 `upstreams.json` 的 `plugins` 中增加同名条目、上游仓库和关注的分支。Git 源会直接比较上游分支 HEAD 与索引固定提交；npm 源会比较 npm `latest`。

## 索引校验

可使用 DSH 自带的 `@deepseek-ai/dsh-plugin-market-index` 的 `parseMarketIndex` 校验索引。改动后还应运行 `node scripts/check-upstreams.mjs`，确认所有被跟踪的第三方插件都能查询到。
