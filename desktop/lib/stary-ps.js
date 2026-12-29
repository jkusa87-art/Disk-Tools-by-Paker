'use strict';
/* Starsze Windows: Windows 7 ma PowerShell 2.0, który nie zna Get-CimInstance, ConvertTo-Json ani [ordered].
   wrap(skrypt) dokłada na początku ich proste zamienniki; działają tylko tam, gdzie PowerShell jest starszy niż 3.0.
   W zwykłym wydaniu (Electron nowszy niż 22) skrypt zostaje bez zmian. */
const SHIM = String.raw`
if ($PSVersionTable.PSVersion.Major -lt 3) {
function Get-CimInstance { [CmdletBinding()] param([Parameter(Position=0)][string]$ClassName, [string]$Namespace = 'root/cimv2', [string]$Filter)
  $a = @{ Class = $ClassName; Namespace = $Namespace.Replace('/', '\'); ErrorAction = $ErrorActionPreference }
  if ($Filter) { $a.Filter = $Filter }
  $r = Get-WmiObject @a
  if ($ClassName -ne 'Win32_LogicalDiskToPartition') { return $r }
  foreach ($x in @($r)) { if ($x) {
    $q = @{}
    foreach ($k in 'Antecedent', 'Dependent') { $q[$k] = New-Object PSObject -Property @{ DeviceID = ([string]$x.$k -replace '^.*DeviceID="', '' -replace '"$', '') } }
    New-Object PSObject -Property $q
  } }
}
function PakerJson($v) {
  if ($null -eq $v) { return 'null' }
  if ($v -is [bool]) { if ($v) { return 'true' } else { return 'false' } }
  if ($v -is [datetime]) { $v = $v.ToString('s') }
  if ($v -is [string] -or $v -is [char] -or $v -is [guid]) {
    $b = New-Object System.Text.StringBuilder; [void]$b.Append('"')
    foreach ($c in ([string]$v).ToCharArray()) { $n = [int]$c; if ($n -lt 32 -or $n -gt 126 -or $n -eq 34 -or $n -eq 92) { [void]$b.Append('\u' + $n.ToString('x4')) } else { [void]$b.Append($c) } }
    [void]$b.Append('"'); return $b.ToString()
  }
  if ($v -is [enum]) { return ([int64]$v).ToString() }
  if ($v -is [ValueType]) { return $v.ToString([Globalization.CultureInfo]::InvariantCulture) }
  $p = @()
  if ($v -is [Collections.IDictionary]) { foreach ($k in @($v.Keys)) { $p += (PakerJson ([string]$k)) + ':' + (PakerJson $v[$k]) }; return '{' + ($p -join ',') + '}' }
  if ($v -is [Collections.IEnumerable]) { foreach ($x in $v) { $p += PakerJson $x }; return '[' + ($p -join ',') + ']' }
  foreach ($k in @($v.PSObject.Properties)) { $p += (PakerJson $k.Name) + ':' + (PakerJson $k.Value) }
  return '{' + ($p -join ',') + '}'
}
function ConvertTo-Json { [CmdletBinding()] param([Parameter(ValueFromPipeline=$true)]$InputObject, [int]$Depth, [switch]$Compress) process { PakerJson $InputObject } }
}
`;
/* Do Windows 8.1 nie ma też Get-PnpDeviceProperty; tu tylko odczyt urządzenia nadrzędnego (po nim poznajemy USB i PCI). */
const PARENT = String.raw`
if (-not (Get-Command Get-PnpDeviceProperty -ErrorAction SilentlyContinue)) {
Add-Type -TypeDefinition @'
using System.Runtime.InteropServices;
using System.Text;
public static class PakerParent {
  [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)] static extern int CM_Locate_DevNodeW(out uint n, string id, uint f);
  [DllImport("cfgmgr32.dll")] static extern int CM_Get_Parent(out uint p, uint n, uint f);
  [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)] static extern int CM_Get_Device_IDW(uint n, StringBuilder b, int len, uint f);
  public static string Of(string id) {
    uint n, p; StringBuilder b = new StringBuilder(400);
    if (CM_Locate_DevNodeW(out n, id, 0) != 0 || CM_Get_Parent(out p, n, 0) != 0 || CM_Get_Device_IDW(p, b, 400, 0) != 0) return null;
    return b.ToString();
  }
}
'@
function Get-PnpDeviceProperty { [CmdletBinding()] param([string]$InstanceId, [string]$KeyName) New-Object PSObject -Property @{ Data = [PakerParent]::Of($InstanceId) } }
}
`;
const old = parseInt(process.versions.electron, 10) === 22;
const plain = (s) => s.replace(/\[ordered\]@/g, '@');
const force = (s, o = {}) => (o.version ? SHIM.replace('-lt 3)', `-lt ${o.version})`) : SHIM) + (o.parent ? PARENT : '') + plain(s);
// PowerShell 2.0 łamie długi wynik co szerokość okna; w JSON-ie znaki nowego wiersza są zapisane inaczej, więc te można usunąć
const clean = (out) => String(out).replace(/[\r\n]+/g, '').trim();
module.exports = { wrap: (s, o) => (old ? force(s, o) : s), force, clean, SHIM, PARENT };
