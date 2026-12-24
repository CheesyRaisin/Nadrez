param([Parameter(Mandatory=$true)][string]$Archive,[Parameter(Mandatory=$true)][string]$Destination)
$ErrorActionPreference='Stop'
$zip=(Resolve-Path -LiteralPath $Archive).Path
if (Test-Path -LiteralPath $Destination) { throw 'Choose a new extraction directory.' }
$null=New-Item -ItemType Directory -Path $Destination
$dir=(Resolve-Path -LiteralPath $Destination).Path
Add-Type -AssemblyName System.IO.Compression.FileSystem
$package=[IO.Compression.ZipFile]::OpenRead($zip)
try {
    $expected=@($package.Entries | Where-Object Name | ForEach-Object FullName)
} finally { $package.Dispose() }
$shell=New-Object -ComObject Shell.Application
$source=$shell.NameSpace($zip)
$out=$shell.NameSpace($dir)
if (!$source -or !$out) { throw 'Windows Compressed Folders did not open the path.' }
$out.CopyHere($source.Items(),1556)
$limit=(Get-Date).AddSeconds(15)
do {
    $actual=@(Get-ChildItem -LiteralPath $dir -File -Recurse)
    if ($actual.Count -eq $expected.Count) { break }
    Start-Sleep -Milliseconds 150
} while ((Get-Date) -lt $limit)
if ($actual.Count -ne $expected.Count) { throw "Windows Shell extracted $($actual.Count) of $($expected.Count) files" }
foreach ($relative in $expected) {
    $path=Join-Path $dir $relative
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing $relative" }
}
"PASS Windows Compressed Folders opened $($expected.Count) entries and extracted them with unchanged paths."
