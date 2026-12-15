import html
import os
import sys

sys.stdout.reconfigure(encoding="utf-8")

OUT = r"F:\codex project\team\docs\competition\submission\screenshots\er-diagram.svg"
W, VIEW_H = 1600, 1080
H = 900

departments = [
    ("美化部", "BEAUTIFICATION", [
        ("UI 队", "页面视觉、栅格、色彩、字体、组件、设计系统"),
        ("UX 队", "信息架构、用户流程、原型、交互、响应式、无障碍"),
        ("视觉队", "品牌表达、图标、插画、动效和整体美化"),
    ]),
    ("开发部", "DEVELOPMENT", [
        ("前端队", "页面结构、组件、路由、状态、接口对接、交互实现"),
        ("后端队", "API、业务逻辑、鉴权、权限、输入校验、异步任务"),
        ("数据库队", "表结构、关系、索引、数据迁移和数据约束"),
    ]),
    ("质量部", "QUALITY", [
        ("测试队", "功能、边界、兼容性、自动化、接口和 E2E 测试"),
        ("优化队", "前端加载、包体积、后端查询、缓存、并发和指标"),
        ("安全队", "输入安全、鉴权、加密、限流、防注入和依赖漏洞"),
    ]),
    ("维护部", "MAINTENANCE", [
        ("部署队", "构建、环境、域名、HTTPS、CDN、备份和发布"),
        ("运维队", "日志、监控、告警、可用性和故障响应"),
        ("迭代队", "用户反馈、缺陷、版本节奏和后续迭代"),
    ]),
]

parts = []
parts.append(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {VIEW_H}">')
parts.append('<rect width="100%" height="100%" fill="#ffffff"/>')
parts.append('<style>text{font-family:"Microsoft YaHei","Noto Sans CJK SC",sans-serif;fill:#172033}</style>')
parts.append(f'<text x="60" y="62" font-size="30" font-weight="700">图8 部门—队—职责 ER 图</text>')
parts.append(f'<text x="60" y="94" font-size="15" fill="#52607a">部门 1:N 队 · 队 1:N 职责 · 队 1:N 印章 · 审查部签发印章</text>')

TEAM_X, TEAM_W, TEAM_H = 390, 470, 58
GROUP_START = 120
GROUP_STEP = 210
TEAM_STEP = 64

dept_boxes = []
team_boxes = []

for group_index, (dept_name, dept_code, teams) in enumerate(departments):
    group_top = GROUP_START + group_index * GROUP_STEP
    dept_center = group_top + (TEAM_H * 3 + TEAM_STEP * 2) / 2
    dept_y = dept_center - 32
    dept_boxes.append((60, dept_y, 220, 64, dept_name, dept_code))
    for team_index, (team_name, duty) in enumerate(teams):
        team_y = group_top + team_index * TEAM_STEP
        team_boxes.append((TEAM_X, team_y, TEAM_W, TEAM_H, team_name, duty, group_index, team_index))

for x, y, w, h, name, code in dept_boxes:
    parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="#e8f1ff" stroke="#2f6feb" stroke-width="2"/>')
    parts.append(f'<text x="{x + 16}" y="{y + 26}" font-size="18" font-weight="700">{html.escape(name)}</text>')
    parts.append(f'<text x="{x + 16}" y="{y + 46}" font-size="10" fill="#52607a">{html.escape(code)}</text>')

for x, y, w, h, team_name, duty, group_index, team_index in team_boxes:
    parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="#f7f8fb" stroke="#8994a8" stroke-width="1.5"/>')
    parts.append(f'<text x="{x + 14}" y="{y + 20}" font-size="15" font-weight="700">{html.escape(team_name)}</text>')
    if len(duty) <= 28:
        parts.append(f'<text x="{x + 14}" y="{y + 40}" font-size="10" fill="#52607a">{html.escape(duty)}</text>')
    else:
        split = duty.rfind("、", 0, 28)
        if split < 12:
            split = 28
        first, second = duty[:split + 1], duty[split + 1:]
        parts.append(f'<text x="{x + 14}" y="{y + 37}" font-size="10" fill="#52607a">{html.escape(first)}</text>')
        parts.append(f'<text x="{x + 14}" y="{y + 50}" font-size="10" fill="#52607a">{html.escape(second)}</text>')

for group_index, (dept_name, dept_code, teams) in enumerate(departments):
    dx, dy, dw, dh, _, _ = dept_boxes[group_index]
    for team_index in range(3):
        tx, ty, tw, th, *_ = team_boxes[group_index * 3 + team_index]
        sy = dy + dh / 2
        ey = ty + th / 2
        mid = (dx + dw + tx) / 2
        parts.append(
            f'<path d="M {dx + dw} {sy} C {mid} {sy}, {mid} {ey}, {tx} {ey}" '
            f'fill="none" stroke="#6b7a90" stroke-width="1.4"/>'
        )
        parts.append(f'<text x="{dx + dw + 8}" y="{sy - 6}" font-size="11" fill="#52607a">1</text>')
        parts.append(f'<text x="{tx - 20}" y="{ey - 6}" font-size="11" fill="#52607a">N</text>')

RIGHT_X, RIGHT_W = 980, 330

parts.append(f'<rect x="{RIGHT_X}" y="150" width="{RIGHT_W}" height="190" rx="10" fill="#eaf8f0" stroke="#2f9e63" stroke-width="2"/>')
parts.append(f'<text x="{RIGHT_X + 16}" y="184" font-size="18" font-weight="700">职责 Responsibility</text>')
for index, line in enumerate([
    "responsibility_id  PK",
    "team_id            FK",
    "description",
    "acceptance_criteria",
]):
    parts.append(f'<text x="{RIGHT_X + 16}" y="{214 + index * 26}" font-size="12" fill="#334155">{html.escape(line)}</text>')

parts.append(f'<rect x="{RIGHT_X}" y="390" width="{RIGHT_W}" height="230" rx="10" fill="#fff4e5" stroke="#d97706" stroke-width="2"/>')
parts.append(f'<text x="{RIGHT_X + 16}" y="424" font-size="18" font-weight="700">印章 Stamp</text>')
for index, line in enumerate([
    "stamp_id           PK",
    "team_id            FK",
    "type               Plan / Artifact / Integration",
    "content_hash",
    "reviewer_id        FK",
    "attempt",
    "status             valid / revoked",
]):
    parts.append(f'<text x="{RIGHT_X + 16}" y="{454 + index * 23}" font-size="11" fill="#334155">{html.escape(line)}</text>')

parts.append(f'<rect x="{RIGHT_X}" y="660" width="{RIGHT_W}" height="120" rx="10" fill="#f3e8ff" stroke="#7c3aed" stroke-width="2"/>')
parts.append(f'<text x="{RIGHT_X + 16}" y="694" font-size="18" font-weight="700">审查部 Reviewer</text>')
parts.append(f'<text x="{RIGHT_X + 16}" y="724" font-size="12" fill="#334155">reviewer_id  PK</text>')
parts.append(f'<text x="{RIGHT_X + 16}" y="750" font-size="12" fill="#334155">scope  plan / artifact / integration</text>')

middle_team_right = TEAM_X + TEAM_W
duty_y = 240
stamp_y = 500
review_y = 700

for group_index in range(4):
    tx, ty, tw, th, *_ = team_boxes[group_index * 3 + 1]
    sy = ty + th / 2
    parts.append(
        f'<path d="M {middle_team_right} {sy} C 890 {sy}, 890 {duty_y}, {RIGHT_X} {duty_y}" '
        f'fill="none" stroke="#2f9e63" stroke-width="1.6" stroke-dasharray="5 4"/>'
    )
    parts.append(f'<text x="{middle_team_right + 8}" y="{sy - 6}" font-size="11" fill="#2f9e63">N</text>')

parts.append(
    f'<path d="M {middle_team_right} {stamp_y} C 900 {stamp_y}, 900 {stamp_y}, {RIGHT_X} {stamp_y}" '
    f'fill="none" stroke="#d97706" stroke-width="1.8"/>'
)
parts.append(f'<text x="{middle_team_right + 8}" y="{stamp_y - 8}" font-size="11" fill="#d97706">N</text>')

parts.append(
    f'<path d="M {RIGHT_X + RIGHT_W / 2} {660} L {RIGHT_X + RIGHT_W / 2} {620}" '
    f'fill="none" stroke="#7c3aed" stroke-width="1.8" marker-end=""/>'
)
parts.append(f'<text x="{RIGHT_X + RIGHT_W / 2 + 10}" y="710" font-size="11" fill="#7c3aed">1:N 签发</text>')

parts.append('<rect x="60" y="960" width="1330" height="100" rx="8" fill="#fafbfc" stroke="#d7dce5"/>')
parts.append('<text x="80" y="988" font-size="14" font-weight="700">图例</text>')
parts.append('<text x="80" y="1014" font-size="12" fill="#52607a">矩形 = 实体；PK = 主键；FK = 外键；1:N = 一个部门对应多个队，一个队对应多条职责和多个印章。</text>')
parts.append('<text x="80" y="1038" font-size="12" fill="#52607a">每个队至少产生 1 个 PlanStamp 和 1 个 ArtifactStamp；每个部门产生 1 个 IntegrationStamp；审查部负责签发。</text>')

parts.append("</svg>")

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as handle:
    handle.write("\n".join(parts))

print(OUT)
