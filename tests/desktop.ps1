param([string]$Folder = "dist")
$ErrorActionPreference='Stop'
$dir=(Resolve-Path $Folder).Path
New-Item -ItemType Directory -Force dist/qa | Out-Null
$node=(Get-Command node.exe).Source
$env:PATH="$env:SystemRoot\System32;$env:SystemRoot"
$existing=@(Get-Process msedge,chrome,BasinLoc -ErrorAction SilentlyContinue | ForEach-Object Id)
$proc=Start-Process -FilePath "$dir\BasinLoc.exe" -WorkingDirectory $dir -WindowStyle Hidden -PassThru
$until=(Get-Date).AddSeconds(50)
do{
    Start-Sleep -Milliseconds 400
    $ui=Get-Process -Name msedge,chrome -ErrorAction SilentlyContinue | Where-Object {($_.Id -notin $existing) -and $_.MainWindowTitle -eq 'BasinLoc · 6.0.1'} | Select-Object -First 1
}until($ui -or $proc.HasExited -or (Get-Date) -gt $until)
if(!$ui){throw 'No app window'}
$ids=@(Get-Process BasinLoc | Where-Object {$_.Id -notin $existing -and $_.Path -eq "$dir\BasinLoc.exe"} | ForEach-Object Id)
$listener=@(Get-NetTCPConnection -LocalAddress 127.0.0.1 -State Listen | Where-Object OwningProcess -in $ids)
if($listener.Count -ne 1){throw 'Expected a single BasinLoc server'}
$url='http://127.0.0.1:'+$listener[0].LocalPort+'/'
"Desktop title $($ui.MainWindowTitle) at $url"
$flag=Join-Path $dir 'window-ready.flag'
if(Test-Path $flag){throw 'stale test flag'}
$test=Start-Process -FilePath $node -WindowStyle Hidden -ArgumentList @('tests/handoff.cjs',$url,('"' + $flag + '"')) -PassThru -RedirectStandardOutput dist/qa/handoff.log -RedirectStandardError dist/qa/handoff-errors.log
$until=(Get-Date).AddSeconds(35)
while(!(Test-Path $flag) -and !$test.HasExited -and (Get-Date) -lt $until){Start-Sleep -Milliseconds 200}
if(!(Test-Path $flag)){throw 'Second window unavailable'}
if(!$ui.CloseMainWindow()){throw 'Failed to close test window'}
Remove-Item -LiteralPath $flag
if(!$test.WaitForExit(180000) -or $test.ExitCode){Get-Content dist/qa/handoff-errors.log;throw 'Window handoff failed'}
if(!$proc.WaitForExit(25000) -or $proc.ExitCode){throw 'App failed to exit cleanly'}
Get-Content dist/qa/handoff.log
