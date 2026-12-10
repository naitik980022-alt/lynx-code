# Lynx Code installer for Windows (PowerShell 5.1+)
# Run from an extracted LynxCode-Windows.zip folder:
#   powershell -ExecutionPolicy Bypass -File .\Install-Lynx.ps1
$ErrorActionPreference = 'Stop'
$Src = $PSScriptRoot
$Dest = Join-Path $env:LOCALAPPDATA 'Programs\LynxCode'

Write-Host 'Installing Lynx Code to' $Dest
New-Item -ItemType Directory -Force $Dest | Out-Null
foreach ($item in @('web', 'lynx.ps1', 'lynx.cmd', 'templates.json', 'providers.json')) {
  $from = Join-Path $Src $item
  if (Test-Path $from) {
    Copy-Item -Recurse -Force $from (Join-Path $Dest $item)
  }
}

# Add to the per-user PATH so `lynx` works in any new terminal.
$userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
$parts = @()
if ($userPath) { $parts = $userPath -split ';' | Where-Object { $_ } }
if ($parts -notcontains $Dest) {
  $newPath = (($parts + $Dest) -join ';')
  [Environment]::SetEnvironmentVariable('Path', $newPath, 'User')
  Write-Host 'Added Lynx Code to your PATH (open a new terminal to use `lynx`).'
}

# Start Menu shortcut -> lynx.cmd serve --open
$programs = [Environment]::GetFolderPath('Programs')
$lnkPath = Join-Path $programs 'Lynx Code.lnk'
$shell = New-Object -ComObject WScript.Shell
$lnk = $shell.CreateShortcut($lnkPath)
$lnk.TargetPath = Join-Path $Dest 'lynx.cmd'
$lnk.Arguments = 'serve --open'
$lnk.WorkingDirectory = $Dest
$lnk.Description = 'Lynx Code Workspace'
$lnk.Save()
Write-Host 'Created Start Menu shortcut: Lynx Code'

Write-Host ''
Write-Host 'Done. Open a NEW terminal, then:'
Write-Host '  lynx serve --open'
Write-Host '  lynx run "Build a snake game" --dir .\game'
Write-Host 'Or launch "Lynx Code" from the Start Menu.'
