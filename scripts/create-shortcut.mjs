// Creates standalone Windows Desktop and Start Menu shortcuts for Daylight Planner (no browser needed!)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT_DIR = path.resolve(process.cwd());
const ELECTRON_EXE = path.join(ROOT_DIR, 'node_modules', 'electron', 'dist', 'electron.exe');
const ICON_ICO = path.join(ROOT_DIR, 'assets', 'daylight.ico');

if (process.platform !== 'win32') {
  console.log('Desktop shortcut creation is Windows-only.');
  process.exit(0);
}

if (!fs.existsSync(ELECTRON_EXE)) {
  console.error('Electron binary not found at:', ELECTRON_EXE);
  process.exit(1);
}

const psScript = `
$WshShell = New-Object -ComObject WScript.Shell
$Desktop = [Environment]::GetFolderPath('Desktop')
if ([string]::IsNullOrWhiteSpace($Desktop) -and $env:USERPROFILE) {
  $Desktop = Join-Path $env:USERPROFILE 'Desktop'
}
$StartMenu = [Environment]::GetFolderPath('Programs')
if ([string]::IsNullOrWhiteSpace($StartMenu) -and $env:APPDATA) {
  $StartMenu = Join-Path $env:APPDATA 'Microsoft\\Windows\\Start Menu\\Programs'
}
$Targets = @()
if (-not [string]::IsNullOrWhiteSpace($Desktop) -and (Test-Path $Desktop)) {
  $Targets += (Join-Path $Desktop 'Daylight Planner.lnk')
}
if (-not [string]::IsNullOrWhiteSpace($StartMenu) -and (Test-Path $StartMenu)) {
  $Targets += (Join-Path $StartMenu 'Daylight Planner.lnk')
}
if ($Targets.Count -eq 0) {
  Write-Error 'Could not locate writable Desktop or Start Menu directory.'
  exit 1
}
foreach ($lnkPath in $Targets) {
  $Shortcut = $WshShell.CreateShortcut($lnkPath)
  $Shortcut.TargetPath = '${ELECTRON_EXE.replace(/'/g, "''")}'
  $Shortcut.Arguments = '"${ROOT_DIR.replace(/'/g, "''")}"'
  $Shortcut.WorkingDirectory = '${ROOT_DIR.replace(/'/g, "''")}'
  $Shortcut.Description = 'Daylight Personal Planner'
  if (Test-Path '${ICON_ICO.replace(/'/g, "''")}') {
    $Shortcut.IconLocation = '${ICON_ICO.replace(/'/g, "''")}'
  }
  $Shortcut.Save()
  Write-Output "Created: $lnkPath"
}
`;

const output = execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psScript], {
  encoding: 'utf8',
});
console.log(output.trim());
