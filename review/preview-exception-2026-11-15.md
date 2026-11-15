# 单预览域名访问恢复

北京时间 2026-11-15 15:21，依据老板对精确域名公开例外的“同意”，只为 `yunqi-shanzhong-v2-21p3052fz-yanmeng0113-1576.vercel.app` 创建 Deployment Protection Exception。该域名对应 `dpl_X7Umss8oEAH7Cswq6HMQVk4yVaMm`，产品为冻结的 `662238b5eb50ec3c88af0fb3a26da3d1ef70db9e`。本批没有重新部署或提升生产。

## 配置范围与证据

- 一次 PATCH `/aliases/dpl_X7Umss8oEAH7Cswq6HMQVk4yVaMm/protection-bypass`，请求体仅包含 `override.scope=alias-protection-override`、`override.action=create`；返回同一 scope。没有生成分享密钥或自动化绕过凭据。
- 项目保护配置指纹变更前后均为 `E8B902E99C661ED051370370FFCBF34B4FA064315221CDB4C00BDEBE4865D6D3`；SSO 模式仍为 `all_except_custom_domains`。
- 正式部署仍为 `dpl_8wTex9TshwrqeKiP1JtB4K5Bdyxp`。目标部署 aliases 列表仍为空；未增分支别名、域名、环境、付费功能或其它公开例外。
- 部署 GET 接口不返回 `protectionBypass` 字段。初次检查误把缺失字段当作例外未读回，保留 `after-deployment-get-incomplete.json`；没有重复 PATCH。配置变更依据为 PATCH 确认和独立匿名访问，不能声称通过 GET 读回 scope。

## 匿名检查

证据位于 `shots/preview-exception-20261115/`。请求不带 cookie、授权头或绕过参数；Playwright 每例创建全新、非持久上下文，串行执行。

- HTTP 根路径 200，直接返回游戏，不再经过 Vercel 登录。页面包含冻结构建的全部原始 HTML，另有 163 字节 Vercel feedback 注入；原构建 SHA-256 为 `eed075137ba891546a2837eb186046a0b17e2c28f2123e44eff2765b3c6700a0`。
- 1280×800、375×667、1024×572 均以实际鼠标或模拟触摸填写昵称、选角并进入山脚岔路口 `foot`；各例初始 cookie 为 0，console error、pageerror、失败请求均为 0。截图已查看手机山脚画面。
- 《心经》《空山归》及雨声均匿名返回 200/audio-mpeg，SHA-256 与冻结构建一致，详见 `anonymous-access.json`。
- `g2nkzdu25` 和 `43m9t5pa7` 两个旧预览仍匿名 302 到 Vercel SSO。
- 首次浏览器脚本误用旧出生点 `outer` 作断言，实际已经成功进入 `foot`。保留失败报告和脚本；按现有源码的山脚出生规则改正测试断言后，三尺寸通过，没有修改产品来迎合测试。

这证明访问与文件交付恢复，不证明真实 iOS 扬声器、其它网络或全部音频通过。老板随后反馈“到佛堂时，心经的 bgm 前奏太长了”，仅记录为该次已能听见佛堂音乐；后续将单独处理佛堂起点。

## 后续预览边界

当前授权仅覆盖上述一个域名。该域名是部署专属 URL，并非可移动的分支别名；GET aliases 列表为空。[Vercel 官方生成地址说明](https://vercel.com/docs/deployments/generated-urls) 将 Unique deployment URL 定义为指向特定部署，新部署另生成 URL。不能把新部署自动继承了当前公开例外作为假设。若前奏修补需要另一个域名，只能准备具体候选并报告限制，不能擅自公开其它预览或改变项目级保护。
