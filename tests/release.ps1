# Run in a separate PowerShell process. Uses the published v6.0.0 files.
param([string]$Assets = "dist/release-check")
$ErrorActionPreference = "Stop"
$assetsDir = (Resolve-Path $Assets).Path
$expected = @{
    "BasinLoc-Windows-x64.zip" = "8033aec95e6e15e298728f2f24bd2ad1141fbb3d396e7f37df27f671efc8bd67"
    "BasinLoc.html" = "9a3df7e2c1c93c9cece2b63ffe76981890e36c0173b26ccdb4a536aa2b0a7bbb"
}
$manifest = Get-Content "$assetsDir/SHA256SUMS.txt"
foreach ($name in $expected.Keys) {
    $hash = (Get-FileHash -LiteralPath "$assetsDir/$name").Hash
    if ($hash -ne $expected[$name] -or "$hash  $name" -notin $manifest) {
        throw "Checksum mismatch for $name"
    }
}
$temp = Join-Path $assetsDir ("smoke-" + [guid]::NewGuid())
Expand-Archive "$assetsDir/BasinLoc-Windows-x64.zip" $temp
$dir = Join-Path $temp "BasinLoc"
foreach ($file in "START_EN.txt","START_FA.txt","MAP_LICENSE.txt","Notices/COMPONENTS.txt","samples/phone.csv","samples/sites.csv") {
    if (!(Get-Item -LiteralPath "$dir/$file").Length) { throw "Missing $file" }
}
$node = (Get-Command node.exe).Source
$env:PATH = "$env:SystemRoot\System32;$env:SystemRoot"
Get-ChildItem Env: | Where-Object Name -Match '^(PYTHON|CONDA|MKL|OMP_|OPENBLAS|VIRTUAL_ENV)' |
    ForEach-Object { Remove-Item -LiteralPath "Env:$($_.Name)" }
$marker = Join-Path $dir 'BasinLoc-test.txt'
$app = Start-Process -FilePath "$dir/BasinLoc.exe" -WorkingDirectory $dir -ArgumentList '--test-server' -PassThru -WindowStyle Hidden
try {
    $deadline = (Get-Date).AddSeconds(90)
    do {
        Start-Sleep -Milliseconds 250
        if ($app.HasExited -or (Get-Date) -gt $deadline) { throw 'Packaged server failed to start' }
        $lines = @(Get-Content -LiteralPath $marker -ErrorAction SilentlyContinue)
    } until ($lines.Count -ge 3)
    $env:LAB_URL, $child, $runtime = $lines
    if ($env:LAB_URL -notmatch '^http://127\.0\.0\.1:\d+/$') { throw 'Unexpected server address' }
    $modules = (Get-Process -Id $child).Modules
    foreach ($dll in 'python313.dll','ipopt-3.dll','dmumps.dll') {
        if ("$runtime\$dll" -notin $modules.FileName) { throw "Missing bundled $dll" }
    }
    $env:LAB_SAMPLES = Join-Path $dir 'samples'
    $env:LAB_HTML = Join-Path $assetsDir 'BasinLoc.html'
    & $node tests/ui.cjs
    if ($LASTEXITCODE) { throw 'Release browser tests failed' }
} finally {
    if (Test-Path -LiteralPath $marker) { Remove-Item -LiteralPath $marker }
    if (!$app.WaitForExit(30000) -or $app.ExitCode) { throw 'Packaged server did not exit cleanly' }
}
if (Test-Path -LiteralPath $runtime) { throw 'Temporary runtime was left behind' }
Write-Output "Release passed. Test files are in $temp"
