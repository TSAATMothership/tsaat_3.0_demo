param([string]$GuideRoot = (Split-Path $PSScriptRoot -Parent), [string]$Topic = '*', [string]$CapturePath,
      [string]$OverviewCuesPath)
$ErrorActionPreference = 'Stop'
$voice = New-Object -ComObject SAPI.SpVoice
$token = New-Object -ComObject SAPI.SpObjectToken
$token.SetId('HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech_OneCore\CortanaVoices\Tokens\MSTTS_V110_enAU_MatildaM')
$voice.Voice = $token
$voice.Rate = -1
$voice.Volume = 95
$shorter = @{
    'Start in End Point Explorer with Aegis Mesh North on 5 December. Check the matching endpoint records.' = 'Check the Aegis Mesh North endpoints for the fifth of December.'
    'Set Date to 31 October 2026, a recorded weekly snapshot.' = 'Choose the October snapshot, the thirty-first.'
    'Check that the snapshot shows 31 October, then read the endpoint total for this service.' = 'Check the snapshot date and read the endpoint total for this service.'
    'Use the CI type, network, discovery source and observation-age charts to understand the inventory.' = 'Review the inventory by CI type, network, discovery source and age.'
    'Valid CVE codes link to an external record. Export Excel shares the filtered observations.' = 'Open a CVE link for details, or export the filtered rows to Excel.'
    'Read the resolved snapshot on the page. The latest weekly sample on or before this date is 31 October.' = 'Read the snapshot date: the thirty-first of October.'
    'The linked CMDB panel describes the observer. IP Scan records show N/A for the ARP owner.' = 'The CMDB panel shows the observer. IP scans have no ARP owner.'
    'Select matching values. Values within a field combine with OR; different fields combine with AND.' = 'Use or within one field, and across different fields.'
    'The report includes the full graph and evidence. Keep its scope, snapshot and starting point together.' = 'Keep the graph and evidence with their scope, snapshot and starting point.'
    'Read the observation, CVE, endpoint and critical/high totals as different measures.' = 'Compare observations, CVEs, endpoints, and high severity counts separately.'
    'Required discovery checks cover scoped CIs, including those with no vulnerability observations.' = 'Required checks include devices with no recorded vulnerabilities.'
    'Expand Relationship evidence to inspect each source, relationship, target and environment.' = 'Open Relationship evidence to see what connects these items.'
    'Select an outcome to open End Point Explorer in a new tab with the indicator and outcome filters applied.' = 'Select an outcome. The new tab shows its matching endpoints.'
    'One CI can require several checks; CIs without required mappings are outside the percentage.' = 'One device may need several checks. Only mapped devices count here.'
    'Use a tile to identify the findings, discovery gaps or Shadow IT evidence behind a count.' = 'Choose a tile to inspect the records behind its count.'
    'Export the matching IP nodes so the owner can compare address assignments and CMDB records.' = 'Export these nodes to compare their addresses with the recorded assignments.'
}
function Write-SpeechClip([string]$line, [string]$path, [switch]$Overview) {
    if ($Overview) {
        $line = $line -creplace 'OPORD/01-2019','operations order zero one, twenty nineteen'
        $line = $line -creplace '\bQ([1-4])\b','quarter $1' -creplace '\bv(\d+)\.(\d+)\b','version $1 point $2'
        $line = $line -creplace '\bND(\d+)\b','en dee $1' -creplace '\bD(\d+)\b','dee $1'
        $line = [regex]::Replace($line, '\b(?:\d{1,3}\.){3}\d{1,3}\b', {
            param($address)
            $address.Value.Split('.') -join ' dot '
        })
    } elseif ($shorter.ContainsKey($line)) { $line = $shorter[$line] }
    $line = $line -creplace '\bTSAAT\b','tee sat' -creplace '\bCIs\b','see eyes' -creplace '\bCI\b','see eye'
    $line = $line -creplace '\bSECRET\b','secret' -creplace '\bPROTECTED\b','protected'
    $line = [Security.SecurityElement]::Escape($line)
    $line = $line -creplace '\b(CMDB|CVE|PDF|KPI|SPI|ICT|DIIS|ATO|UTC|ID|IT|IP|CSV)\b','<spell>$1</spell>'
    if ($Overview) {
        $line = $line -creplace '\b(DPE|DSE|DSR|HICTO|OMWOW|DSOC|SW)\b','<spell>$1</spell>'
    }
    $spoken = '<pitch middle="-1">' + $line + '</pitch>'
    $stream = New-Object -ComObject SAPI.SpFileStream
    $stream.Open($path, 3)
    try {
        $voice.AudioOutputStream = $stream
        [void]$voice.Speak($spoken, 8)
    } finally { $stream.Close() }
}
if ($OverviewCuesPath) {
    $cues = Get-Content -LiteralPath $OverviewCuesPath -Raw -Encoding UTF8 | ConvertFrom-Json
    $folder = Split-Path -Parent $OverviewCuesPath
    for ($i = 0; $i -lt $cues.Count; $i++) {
        Write-SpeechClip $cues[$i] (Join-Path $folder ("$i.wav")) -Overview
    }
    return
}
$manifests = if ($CapturePath) { Get-Item -LiteralPath $CapturePath } else {
    Get-ChildItem -LiteralPath (Join-Path $GuideRoot 'assets') -Filter "$Topic-walkthrough.json"
}
$previews = Get-Content -LiteralPath (Join-Path $GuideRoot 'src/walkthrough-previews.json') -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($manifest in $manifests) {
    $capture = Get-Content -Raw -Encoding UTF8 -LiteralPath $manifest.FullName | ConvertFrom-Json
    $folder = Join-Path $GuideRoot ('build/narration/' + $capture.topic)
    [void][IO.Directory]::CreateDirectory($folder)
    $preview = $previews.PSObject.Properties[$capture.topic].Value
    if (-not $preview) { throw "Missing walkthrough preview for $($capture.topic)" }
    Write-SpeechClip $preview (Join-Path $folder 'preview.wav')
    $index = 0
    foreach ($scene in $capture.scenes) {
        foreach ($caption in $scene.captions) {
            Write-SpeechClip $caption (Join-Path $folder ("$index.wav"))
            $index++
        }
    }
}
