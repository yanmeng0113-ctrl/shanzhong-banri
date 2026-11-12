# 部署（Vercel 免费，不绑自定义域名）
1. python3 tools/build_sutras.py && python3 tools/verify_sutras.py && .venv/bin/python tools/build_quotes.py
2. python3 tools/bundle.py   # 生成 dist/index.html（单文件）+ dist/data/sources.md
3. Vercel MCP create_deployment：requestBody.name="yunqi-shanzhong", target="production", projectSettings 全 null，
   files=[{file:"index.html",data:"$file:/workspace/healing-temple/dist/index.html",encoding:"utf-8"},
          {file:"data/sources.md",data:"$file:/workspace/healing-temple/dist/data/sources.md",encoding:"utf-8"}]
   （首次需对 scope yanmeng0113-1576 / team_hpWoSvs7Thk3khk7L8MGaVK8 做 authorize_team_access 授权）
4. 线上验收：cd test && node run.js https://<部署域名>/   （PREFIX=live- 可给截图加前缀）
