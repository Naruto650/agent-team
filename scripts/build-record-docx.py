import os
import sys

sys.stdout.reconfigure(encoding="utf-8")

OUT = r"F:\codex project\team\docs\competition\submission\p0-8-reproduction-record.html"

html = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>P0-8 非开发成员复现记录</title>
<style>
@page { size: A4; margin: 1.8cm 1.9cm; }
body { font-family: "Microsoft YaHei", "Noto Sans SC", sans-serif; font-size: 10.5pt; color: #111; line-height: 1.55; }
h1 { font-size: 20pt; margin: 0 0 4px; letter-spacing: -0.02em; }
.sub { font-size: 10pt; color: #555; margin-bottom: 18px; }
.band { border-top: 3px solid #111; border-bottom: 1px solid #111; padding: 8px 0 10px; margin-bottom: 14px; }
table { width: 100%; border-collapse: collapse; margin: 8px 0 14px; }
td { border: 1px solid #999; padding: 6px 8px; vertical-align: top; }
td.k { width: 28%; background: #f2f2ef; font-weight: bold; }
h2 { font-size: 12pt; margin: 16px 0 6px; }
p { margin: 6px 0; }
pre { font-family: Consolas, "Courier New", monospace; font-size: 8.5pt; background: #f6f6f3; border: 1px solid #ccc; padding: 8px; white-space: pre-wrap; word-break: break-all; }
.ok { border: 2px solid #111; padding: 8px 10px; margin: 10px 0; font-weight: bold; }
.sig { margin-top: 30px; border-top: 1px solid #111; padding-top: 20px; }
.sigline { margin-top: 26px; display: flex; justify-content: space-between; }
.muted { color: #666; font-size: 9pt; }
.pagebreak { page-break-before: always; }
img { width: 100%; border: 1px solid #999; }
</style>
</head>
<body>
  <h1>P0-8 非开发成员复现记录</h1>
  <div class="sub">护廷十三队 · 本地确定性回归 Demo · 2026-12-12</div>
  <div class="band">本记录对应 <b>pnpm demo:competition</b>；它不是 AgentArts 生产运行证据。</div>

  <table>
    <tr><td class="k">复现人</td><td>李荣浩</td></tr>
    <tr><td class="k">是否参与本项目开发</td><td>否</td></tr>
    <tr><td class="k">日期</td><td>2026-12-12</td></tr>
    <tr><td class="k">机器 / Windows 版本</td><td>Windows / PowerShell 5.1</td></tr>
    <tr><td class="k">执行目录</td><td>F:\\codex project\\team</td></tr>
    <tr><td class="k">Node 版本</td><td>v24.20.0</td></tr>
    <tr><td class="k">pnpm 版本</td><td>11.25.0</td></tr>
    <tr><td class="k">代码提交</td><td>4ce880a</td></tr>
    <tr><td class="k">pnpm install</td><td>成功，Already up to date，Done in 430ms</td></tr>
    <tr><td class="k">pnpm demo:competition</td><td>成功，退出码 0，最后输出 done</td></tr>
    <tr><td class="k">是否出现报错</td><td>否</td></tr>
  </table>

  <h2 style="page-break-before: always;">关键输出</h2>
  <pre>Deterministic regression competition demo; not real AgentArts execution evidence.
...
workflow WF-0001 done
done
EXIT=0</pre>

  <div class="ok">结果：本地确定性 Demo 已按操作单跑通。</div>

  <h2>独立性声明（由复现人填写）</h2>
  <p>本人确认：</p>
  <p>1. 未参与本模块的开发；</p>
  <p>2. 未由开发人员代操作或口头指导；</p>
  <p>3. 以上命令和输出由本人独立执行；</p>
  <p>4. 已知该 Demo 是确定性回归，不是 AgentArts 生产 trace。</p>

  <div class="sig">
    <p>复现人签字：____________________________________</p>
    <p>日期：2026-12-12</p>
    <p class="muted">请本人手写签名；如使用电子签名，请键入“李荣浩（电子签名）”。</p>
  </div>

  <h2>附件</h2>
  <p class="muted">终端完整截图见：docs/competition/submission/reproduction/p0-8-reproduction-terminal.png</p>
</body>
</html>
"""

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as handle:
    handle.write(html)
print(OUT)
