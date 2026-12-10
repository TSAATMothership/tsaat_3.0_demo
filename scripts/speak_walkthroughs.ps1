param([string]$GuideRoot = (Split-Path $PSScriptRoot -Parent), [string]$Topic = '*', [string]$CapturePath,
      [string]$OverviewCuesPath)
$ErrorActionPreference = 'Stop'
$arguments = @((Join-Path $PSScriptRoot 'guide_voice.py'), '--root', $GuideRoot, '--topic', $Topic)
if ($CapturePath) { $arguments += @('--capture', $CapturePath) }
if ($OverviewCuesPath) { $arguments += @('--overview', $OverviewCuesPath) }
& python @arguments
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
