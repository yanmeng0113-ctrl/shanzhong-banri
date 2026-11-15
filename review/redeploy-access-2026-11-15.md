# 662238b 重新部署：匿名访问仍被阻止

本文件保留 15:10 的访问失败及授权前记录。老板随后同意精确域名例外；15:21 执行、三尺寸匿名入场通过，当前状态见 [单预览域名访问恢复](preview-exception-2026-11-15.md)。

北京时间 2026-11-15。老板最新反馈“打不开，不要让我试了，重新部署”，随后再次说明“都打不开”。本批只重新部署冻结产品，不重复音乐修复，不要求老板继续试受保护链接。

## 已执行

- 从 `662238b5eb50ec3c88af0fb3a26da3d1ef70db9e` 独立导出并构建：125 文件、26,281,185 字节，HTML SHA-256 `eed075137ba891546a2837eb186046a0b17e2c28f2123e44eff2765b3c6700a0`，与修复版一致。没有使用原 dirty manifest。
- 指定项目 `yunqi-shanzhong-v2` 新建独立 Preview `dpl_X7Umss8oEAH7Cswq6HMQVk4yVaMm`，状态 READY；内部记录 URL 为 `https://yunqi-shanzhong-v2-21p3052fz-yanmeng0113-1576.vercel.app/`。此 URL **不是已验证可用的匿名试玩入口**。
- API 元数据指向准确项目和产品提交；授权 CLI 读回 HTML 包含冻结构建全文，另有 Vercel 163 字节 feedback 注入。授权读取不证明老板能访问。
- 全新匿名浏览器（初始 cookie 数 0），390×844，实际导航链：预览根路径 302 → `vercel.com/sso-api` 307 → `vercel.com/login` 200，标题 `Login – Vercel`。页面没有游戏入口，`usableGame=false`。最终登录页的 HTTP 200 不能算游戏可用。
- 证据：`shots/redeploy-access-20261115/anonymous-access.json`、`anonymous-login-390.png`、`version-check.json` 及同批检查脚本。
- 正式别名重新核对仍为 READY 的 `dpl_8wTex9TshwrqeKiP1JtB4K5Bdyxp`。未提升生产、未合 main，未改访问保护、域名或套餐，未分享任何绕过凭据。原 manifest 哈希和三份未跟踪音频探针保留，真实/异常/18961 持久档未用。

## 只读核查与阻塞

项目当前 Vercel Authentication 为 `all_except_custom_domains`（Standard Protection），Hobby 套餐，无自定义环境。已配置域名仅有现有正式域名 `yunqi-shanzhong-v2.vercel.app`。在“只用此项目、保持正式站和保护配置不变”的边界内，没有发现现成可承载该修复版的匿名测试入口；重复 Preview 部署仍继承同一登录门槛。

未创建别名、公开站点、隧道、分享令牌或其他替代发布，也未使用付费功能。其它托管或域名的创建、路由变更不属于当前只读替代核查范围。

最小可审核方案：仅将新 Preview 的域名 `yunqi-shanzhong-v2-21p3052fz-yanmeng0113-1576.vercel.app` 加入 **Deployment Protection Exceptions**。官方文档说明此功能适用于所有套餐，可让指定预览域名公开访问；不需要向老板提供任何绕过密钥。此动作本身会改变该域名的访问保护，因此与本轮“保护设置不变”的要求冲突，**未执行，等待单独授权**。仓库保持私有，正式域名的版本和指向保持当前状态。

官方资料（2026-11-15 只读获取）：

- [Vercel Authentication：项目级保护及 Standard Protection](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication)
- [Deployment Protection：保护范围](https://vercel.com/docs/deployment-protection)
- [Deployment Protection Exceptions：所有套餐、按预览域名公开与恢复保护](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/deployment-protection-exceptions)

先解决访问门槛，再讨论 iOS 声音。当前不能把打不开解释为静音、自动播放或音轨错误，也不能把 READY 或授权 CLI 成功当作可交付入口。

Notion 交接页已追加匿名访问失败与待授权例外方案。上述检查证据已备份为私有 Drive 的 `2026-11-15-redeploy-access-evidence.zip`（31,746 字节），[备份文件](https://drive.google.com/file/d/11Fjl43_nE3VyiRtQHuazWiBo2S6nseVq/view?usp=drivesdk)；回读大小、交接父目录和仅所有者权限匹配，未设置公开分享。
