# Pobiera narzędzia dołączane do wersji Windows: smartctl (smartmontools) i DiskSpd (Microsoft).
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'desktop\vendor\win'
New-Item -ItemType Directory -Force $out | Out-Null

$bin = "$env:ProgramFiles\smartmontools\bin"
if (-not (Test-Path "$bin\smartctl.exe")) { choco install smartmontools --version=7.5 -y --no-progress }
Copy-Item "$bin\smartctl.exe" $out -Force
Copy-Item "$bin\drivedb.h" $out -Force

$tmp = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid())
New-Item -ItemType Directory $tmp | Out-Null
gh release download v2.2 -R microsoft/diskspd -p '*.ZIP' -D $tmp
$zip = Get-ChildItem $tmp -Filter *.ZIP | Select-Object -First 1
Expand-Archive $zip.FullName -DestinationPath "$tmp\x"
Copy-Item "$tmp\x\amd64\diskspd.exe" $out -Force
$lic = Get-ChildItem "$tmp\x" -Recurse -File | Where-Object { $_.Name -match 'LICENSE|EULA' } | Select-Object -First 1
if ($lic) { Copy-Item $lic.FullName "$out\DiskSpd-LICENSE.txt" -Force }
else { Invoke-WebRequest https://raw.githubusercontent.com/microsoft/diskspd/master/LICENSE -OutFile "$out\DiskSpd-LICENSE.txt" }
Get-FileHash "$out\*.exe" | Format-Table Hash, Path -AutoSize
