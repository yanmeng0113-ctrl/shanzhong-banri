# 林下小径 Implementation Plan

> 老板已批准方案与首版范围。本会话直接按计划实现，不另开 Page、不部署、不 push。

**Goal:** 在现有 checkout 上做出可玩的可选打怪首版，并用纯逻辑测试覆盖战斗、暂停、退出清理和首胜幂等。

**Architecture:** 纯逻辑 `Trail` 与 Phaser `TrailScene` 同放 `v2/js/trail.js`。入口改山脚 `down` 热点。奖励只追加 Store 新键与小屋一项。

**Tech Stack:** Phaser 3.90、现有 Store/Sfx/Game.ui、node:test（不驱动浏览器）。

## Global Constraints
- 只在 `/workspace/shanzhong-wip-1112-wrapup-20261118` 继续；分支 `feat-trail-combat-20261121`（基线 3818fe1 / 817a88e）。
- 保护未提交的 `PROGRESS.md` 与 `review/accept-fix-2026-11-19.md`。
- 不升级 Phaser，不清老档，不改现网/DNS/main，不花钱，不外发，不用 Codex。
- 保留免责声明与大悲咒等原音乐；寺观主区无遇敌。

## Tasks
1. 纯逻辑测试（先红后绿）：状态、攻击冷却与自动朝向、闪避窗口、三种敌人预警/伤害、死亡、暂停、退出清理、首胜幂等、旧档迁移。
2. 实现 `Trail` / `TrailScene`，程序绘制地图与怪物，右键按钮与桌面 J/K/Shift。
3. 接入 maps/main/hut/index/css/audio/山中记，开图暂停与换活动清理复用现有接口。
4. 实现轻量装备与干粮（仅后山），补纯逻辑测试。
5. 跑 `node --test v2/test/test_trail_combat.js` 与 `node --test v2/test/test_*.js`，启动本地 HTTP，写验收清单。不跑 Playwright 截图。
