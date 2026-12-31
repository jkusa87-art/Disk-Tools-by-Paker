# Aktualizacja otwartego programu na Windows: instalator prosi go o zapis pracy, program sam się zamyka; gdy odmówi, instalator niczego nie zabija.
param([string]$Setup, [string]$Exe, [string]$InstallArgs = '/S')
$ErrorActionPreference = 'Stop'
$name = [IO.Path]::GetFileNameWithoutExtension($Exe); $dir = Join-Path $env:ProgramData 'Paker\aktualizacja'; $ready = Join-Path $dir "$name.gotowy"
$Setup = (Resolve-Path $Setup).Path
function Install { $p = Start-Process $Setup -ArgumentList $InstallArgs -PassThru; $null = $p.Handle; if (-not $p.WaitForExit(240000)) { throw 'instalator nie skończył' }; $p.ExitCode }
function Alive { @(Get-Process $name -ErrorAction SilentlyContinue).Count }
if (-not (Test-Path $Exe)) { $c = Install; if ($c -ne 0 -or -not (Test-Path $Exe)) { throw "instalacja: kod $c" } }
Get-Process $name -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 1; Remove-Item $ready -ErrorAction SilentlyContinue
Start-Process $Exe
for ($i = 0; $i -lt 120 -and -not (Test-Path $ready); $i++) { Start-Sleep -Milliseconds 500 }
if (-not (Test-Path $ready)) { throw 'program nie zgłosił gotowości' }
Start-Sleep 8
$c = Install
for ($i = 0; $i -lt 4 -and $c -eq 5; $i++) { Write-Host 'program jeszcze pracuje, ponawiam'; Start-Sleep 10; $c = Install }
if ($c -ne 0) { throw "aktualizacja otwartego programu: kod $c" }
if (Test-Path $ready) { throw 'program nie zamknął się sam' } # zabity zostawia znak gotowości
Get-Process $name -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 1
# odmowa: w miejscu programu działa zastępca, a prośba zostaje skasowana
$fake = Join-Path $env:TEMP "$name.exe"; Copy-Item "$env:SystemRoot\System32\PING.EXE" $fake -Force
$p = Start-Process $fake -ArgumentList '-n 200 127.0.0.1' -PassThru -WindowStyle Hidden; New-Item -ItemType Directory -Force $dir | Out-Null; Set-Content $ready '1'
$job = Start-Job { param($d, $n) for ($i = 0; $i -lt 600; $i++) { $f = Get-ChildItem -LiteralPath $d -Filter "$n-*.zamknij"; if ($f) { $f | Remove-Item -Force; return }; Start-Sleep -Milliseconds 100 } } -ArgumentList $dir, $name
$c = Install
$left = Alive; Remove-Job $job -Force; Get-Process $name -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 1; Remove-Item $ready, $fake -Force -ErrorAction SilentlyContinue
if ($c -ne 5 -or $left -lt 1) { throw "odmowa nieuszanowana: kod $c, działa $left" }
Write-Host 'PASS: aktualizacja otwartego programu i odmowa'
