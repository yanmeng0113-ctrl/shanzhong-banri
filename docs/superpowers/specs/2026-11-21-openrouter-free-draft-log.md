# OpenRouter 免费路由草稿记录

时间：2026-11-21 14:36–14:38（Asia/Shanghai）
供应商：OpenRouter
请求模型：openrouter/free
返回模型：recursive/flint-v1.0:free
用途：起草 v2/js/trail.js（战斗闭环 + 装备干粮），非空跑
约束：官方 GET /api/v1/models 确认 openrouter/free 与全部 :free 条目 pricing.prompt=0、pricing.completion=0；目录未提供 request 字段。endpoints 核对各 :free 端点定价均为 0。请求未带 tools / plugins / models 付费回退。provider.max_price 按官方 MaxPrice 字段设 prompt/completion/request/image/audio 为 "0"。
HTTP：200
耗时：90.651 秒
finish_reason：length
用量：prompt_tokens=1527，completion_tokens=6000，total_tokens=7527，reasoning_tokens=6027，cost=0，upstream_inference_cost=0，upstream_inference_prompt_cost=0，upstream_inference_completions_cost=0，is_byok=false
采纳范围：content 为空（额度用在 reasoning，未输出可运行源码）。未采纳任何生成代码。实现按已有测试契约与 t73u/t76u 范围由执行侧编写并审核。
密钥：未写入本文件。
