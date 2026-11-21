param(
  [string]$OutputDir = 'docs/competition'
)

$ErrorActionPreference = 'Stop'
$repoRoot = (git rev-parse --show-toplevel).Trim()
Set-Location $repoRoot
$outputPath = Join-Path $repoRoot (Join-Path $OutputDir 'development-record.md')
New-Item -ItemType Directory -Force -Path (Split-Path $outputPath) | Out-Null

$remote = (git remote get-url origin).Trim()
$branch = (git branch --show-current).Trim()
$head = (git rev-parse HEAD).Trim()
$headShort = (git rev-parse --short HEAD).Trim()
$generatedAt = Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz'
$commitLines = git log --reverse --date=iso-strict --pretty=format:'%H%x09%ad%x09%s' --all
$commits = foreach ($line in ($commitLines -split "`r?`n")) {
  if ([string]::IsNullOrWhiteSpace($line)) { continue }
  $parts = $line -split "`t", 3
  [pscustomobject]@{
    hash = $parts[0]
    short = $parts[0].Substring(0, 7)
    date = $parts[1]
    subject = $parts[2]
  }
}
$tags = @(git tag --points-at HEAD)

$rows = foreach ($commit in $commits) {
  "| ``$($commit.short)`` | $($commit.date) | $($commit.subject) |"
}

$tagLine = if ($tags.Count -gt 0) { $tags -join ', ' } else { '无（提交后可添加比赛检查点标签）' }

$document = @"
# Agent Team 开发与提交记录

> 本文件由 ``scripts/export-development-record.ps1`` 根据 Git 历史生成。提交历史是比赛可复现性的第一手证据，不应用整理后的截图替代。

## 仓库状态

- 仓库：$remote
- 分支：$branch
- 当前提交：``$head``
- 当前短提交：``$headShort``
- 当前标签：$tagLine
- 生成时间：$generatedAt

## 记录规则

1. 每个可验证的功能、文档和修复单独提交，避免把大量无关修改塞进一个提交。
2. 不重写已经公开的 ``main`` 历史，不使用强制推送覆盖提交记录。
3. 每个比赛阶段建立检查点标签，例如初赛提交、中国总决赛演示和全球总决赛演示。
4. 测试、构建、部署和答辩材料的验证结果保存在独立验收文档中。
5. Git 提交记录只证明开发过程，不能替代代码、部署地址、运行 trace 和现场演示。

## 提交历史

| 提交 | 时间 | 说明 |
|---|---|---|
$($rows -join "`n")

## 关联证据

- [比赛规则与执行总纲](COMPETITION_RULES.md)
- [执行路线](roadmap.md)
- [参赛材料清单](submission-checklist.md)
- [Demo 与效果评估](demo-and-evaluation.md)
- [AgentArts 技术架构](agentarts-architecture.md)
- [主策划案](../策划案.md)
"@

[IO.File]::WriteAllText($outputPath, $document.TrimEnd() + "`n", [Text.UTF8Encoding]::new($false))
Write-Output "development record written to $outputPath"
