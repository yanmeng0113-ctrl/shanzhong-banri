# 回归测试

先在仓库根目录运行 `python v2/test/serve.py --port 18940`，再顺序运行以下脚本。这个本地服务器限制在回环地址、增大请求队列并关闭访问日志，以免无人读取的日志阻塞测试；它不是生产服务器。Playwright 按仓库的 `test/node_modules` 查找；也可以通过 `NODE_PATH` 指向已有的 Playwright 安装目录。

```text
node v2/test/run_fix1112.js http://127.0.0.1:18940/
node v2/test/run_fix1112_p1.js http://127.0.0.1:18940/
node v2/test/run_slip_stamp.js http://127.0.0.1:18940/
```

截图和本次运行的 JSON 报告写入仓库根目录 `shots/`。可用 `PREFIX` 环境变量区分批次；每次运行自动附加时间戳，并在开始时打印 `REPORT` 路径。浏览器流程中异常退出会写失败报告；依赖加载等启动错误以终端输出和退出码为准。`v2/test/` 中已有的 JSON 是历史报告，不随运行覆盖；请以本次打印的报告路径和退出码为准。

排查 P0 某个尺寸时可设置 `VIEWPORT=desktop`、`VIEWPORT=short375x667` 或 `VIEWPORT=mobile`。完整验收应不设置该变量，依次覆盖三个尺寸。
