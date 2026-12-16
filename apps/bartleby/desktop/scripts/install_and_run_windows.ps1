param(
  [string]$SourcePath,
  [string]$InstallPath = "$env:LOCALAPPDATA\ReadingPlanOptimizer",
  [switch]$Hot
)

$ErrorActionPreference = 'Stop'
if (-not $SourcePath) { throw "Pass -SourcePath (Windows path to project root)." }
if (-not (Test-Path $SourcePath)) { throw "Source path not found: $SourcePath" }

function Write-Step {
  param(
    [string]$Message
  )
  $timestamp = Get-Date -Format 'HH:mm:ss.fff'
  Write-Host "[$timestamp] $Message"
}

function Format-Duration {
  param(
    [timespan]$Duration
  )
  return '{0:mm\:ss\.fff}' -f $Duration
}

function Invoke-TimedStep {
  param(
    [string]$Name,
    [scriptblock]$Action
  )
  Write-Step "$Name started."
  $startedAt = Get-Date
  try {
    & $Action
  } finally {
    $elapsed = Format-Duration ((Get-Date) - $startedAt)
    Write-Step "$Name finished after $elapsed."
  }
}

function Sync-SourceTree {
  param(
    [string]$From,
    [string]$To,
    [array]$ExcludedDirs
  )
  $excludeArgs = $ExcludedDirs | ForEach-Object { @('/XD', "$_") }
  Write-Step "robocopy from $From"
  Write-Step "robocopy to $To"
  Write-Step "robocopy excluded dirs: $($ExcludedDirs -join ', ')"
  & robocopy $From $To /MIR /MT:16 /BYTES /ETA /R:2 /W:2 @excludeArgs
  $robocopyExitCode = $LASTEXITCODE
  Write-Step "robocopy exit code $robocopyExitCode."
  if ($robocopyExitCode -ge 8) {
    throw "robocopy failed with exit code $robocopyExitCode"
  }
}

function Get-WorkspacePnpmVersion {
  param(
    [string]$Root
  )
  $manifestPath = Join-Path $Root 'package.json'
  $manifest = Get-Content -Raw -Path $manifestPath | ConvertFrom-Json
  $versionMatch = [regex]::Match(
    $manifest.packageManager,
    '^pnpm@(?<version>\d+\.\d+\.\d+)(?:\+.+)?$'
  )
  if (-not $versionMatch.Success) {
    throw "package.json must contain a valid pnpm packageManager field."
  }
  return $versionMatch.Groups['version'].Value
}

function Invoke-Pnpm {
  param(
    [string[]]$Arguments
  )

  $pnpmVersion = Get-WorkspacePnpmVersion -Root (Get-Location).Path

  $corepackCmd = Get-Command corepack.cmd -ErrorAction SilentlyContinue
  if ($null -ne $corepackCmd) {
    Write-Step "Running corepack.cmd pnpm $($Arguments -join ' ')"
    & $corepackCmd.Source pnpm @Arguments
    if ($LASTEXITCODE -ne 0) {
      throw "corepack pnpm failed with exit code $LASTEXITCODE"
    }
    return
  }

  $corepack = Get-Command corepack -ErrorAction SilentlyContinue
  if ($null -ne $corepack) {
    Write-Step "Running corepack pnpm $($Arguments -join ' ')"
    & $corepack.Source pnpm @Arguments
    if ($LASTEXITCODE -ne 0) {
      throw "corepack pnpm failed with exit code $LASTEXITCODE"
    }
    return
  }

  $npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
  if ($null -ne $npmCmd) {
    Write-Step "Running npm.cmd exec pnpm@$pnpmVersion $($Arguments -join ' ')"
    & $npmCmd.Source exec --yes "pnpm@$pnpmVersion" -- @Arguments
    if ($LASTEXITCODE -ne 0) {
      throw "npm exec pnpm failed with exit code $LASTEXITCODE"
    }
    return
  }

  $npm = Get-Command npm -ErrorAction SilentlyContinue
  if ($null -ne $npm) {
    Write-Step "Running npm exec pnpm@$pnpmVersion $($Arguments -join ' ')"
    & $npm.Source exec --yes "pnpm@$pnpmVersion" -- @Arguments
    if ($LASTEXITCODE -ne 0) {
      throw "npm exec pnpm failed with exit code $LASTEXITCODE"
    }
    return
  }

  $pnpmCmd = Get-Command pnpm.cmd -ErrorAction SilentlyContinue
  if ($null -ne $pnpmCmd) {
    $actualVersion = & $pnpmCmd.Source --version
    if ($actualVersion -ne $pnpmVersion) {
      throw "pnpm $actualVersion is installed, but package.json requires $pnpmVersion."
    }
    Write-Step "Running pnpm.cmd $($Arguments -join ' ')"
    & $pnpmCmd.Source @Arguments
    if ($LASTEXITCODE -ne 0) {
      throw "pnpm failed with exit code $LASTEXITCODE"
    }
    return
  }

  $pnpm = Get-Command pnpm -ErrorAction SilentlyContinue
  if ($null -ne $pnpm) {
    $actualVersion = & $pnpm.Source --version
    if ($actualVersion -ne $pnpmVersion) {
      throw "pnpm $actualVersion is installed, but package.json requires $pnpmVersion."
    }
    Write-Step "Running pnpm $($Arguments -join ' ')"
    & $pnpm.Source @Arguments
    if ($LASTEXITCODE -ne 0) {
      throw "pnpm failed with exit code $LASTEXITCODE"
    }
    return
  }

  throw "pnpm was not found. Install pnpm globally or enable Corepack in Windows Node.js."
}

function Test-RequiredPath {
  param(
    [string]$Path,
    [string]$Label
  )
  if (Test-Path $Path) {
    Write-Step "Found $Label at $Path"
    return $true
  }
  Write-Step "Missing $Label at $Path"
  return $false
}

function Test-DevToolchain {
  param(
    [string]$Root
  )
  $checks = @(
    @{
      Label = 'TypeScript compiler package'
      Path = Join-Path $Root 'node_modules\typescript\bin\tsc'
    },
    @{
      Label = 'Bartleby Vite+ command'
      Path = Join-Path $Root 'apps\bartleby\desktop\node_modules\.bin\vp.cmd'
    },
    @{
      Label = 'Bartleby Tauri command'
      Path = Join-Path $Root 'apps\bartleby\desktop\node_modules\.bin\tauri.cmd'
    },
    @{
      Label = 'frontend token builder dependencies'
      Path = Join-Path $Root 'apps\bartleby\frontend\node_modules\flatpickr'
    }
  )
  $allFound = $true
  foreach ($check in $checks) {
    $found = Test-RequiredPath -Path $check.Path -Label $check.Label
    if (-not $found) {
      $allFound = $false
    }
  }
  if (-not $allFound) {
    return $false
  }
  return Test-VitePlusRuns -Root $Root
}

# pnpm skips Vite+'s native binding on Node versions Vite+ does not support and
# remembers the skip, so the command can exist without being able to start.
function Test-VitePlusRuns {
  param(
    [string]$Root
  )
  $appRoot = Join-Path $Root 'apps\bartleby\desktop'
  $vitePlus = Join-Path $appRoot 'node_modules\.bin\vp.cmd'
  Push-Location $appRoot
  try {
    # cmd.exe discards the error text; Windows PowerShell would throw on it.
    & cmd.exe /d /c "`"$vitePlus`" --version >nul 2>&1"
    $works = $LASTEXITCODE -eq 0
  } finally {
    Pop-Location
  }
  if (-not $works) {
    Write-Step "Vite+ is installed but cannot start on Node $(& node --version)."
  }
  return $works
}

function Install-WorkspaceDependencies {
  param(
    [string]$Root
  )
  Invoke-Pnpm @(
    "install",
    "-r",
    "--include-workspace-root",
    "--ignore-scripts=false",
    "--prod=false"
  )
  if (Test-DevToolchain -Root $Root) {
    return
  }
  Write-Step "Dependency install left required dev tools missing; retrying with --force."
  Invoke-Pnpm @(
    "install",
    "-r",
    "--include-workspace-root",
    "--ignore-scripts=false",
    "--prod=false",
    "--force"
  )
  if (-not (Test-DevToolchain -Root $Root)) {
    throw "Dependency install completed, but required Windows dev tools are still missing."
  }
}

Write-Step "PowerShell $($PSVersionTable.PSVersion) on $env:COMPUTERNAME"
Write-Step "Source path: $SourcePath"
Write-Step "Installing to $InstallPath"
New-Item -ItemType Directory -Force -Path $InstallPath | Out-Null

$exclude = @(
  '.git',
  '.tmp-pycompat',
  '.venv',
  'node_modules',
  'dist',
  'build',
  'target',
  'jniLibs'
)
Invoke-TimedStep "Initial source sync" {
  Sync-SourceTree -From $SourcePath -To $InstallPath -ExcludedDirs $exclude
}

$syncJob = $null
if ($Hot) {
  Write-Step "Starting background sync for hot mode."
  $syncJob = Start-Job -ScriptBlock {
    param($from, $to, $excluded)
    function Write-Step {
      param([string]$Message)
      $timestamp = Get-Date -Format 'HH:mm:ss.fff'
      Write-Host "[$timestamp] [hot-sync] $Message"
    }
    while ($true) {
      $excludeArgs = $excluded | ForEach-Object { @('/XD', "$_") }
      & robocopy $from $to /MIR /MT:8 /NFL /NDL /NJH /NJS /NP /R:1 /W:1 @excludeArgs | Out-Null
      Write-Step "robocopy exit code $LASTEXITCODE"
      Start-Sleep -Milliseconds 750
    }
  } -ArgumentList @($SourcePath, $InstallPath, $exclude)
}

Push-Location $InstallPath
try {
  # Install all workspace dependencies so shared packages
  # (e.g. apps/bartleby/contracts) have their own node_modules available.
  Invoke-TimedStep "Dependency install" {
    Install-WorkspaceDependencies -Root $InstallPath
  }
  Invoke-TimedStep "Desktop dev server" {
    Invoke-Pnpm @("-C", "apps/bartleby", "run", "dev:desktop")
  }
} finally {
  Pop-Location
  if ($null -ne $syncJob) {
    Write-Step "Stopping background sync job."
    Stop-Job -Job $syncJob | Out-Null
    Remove-Job -Job $syncJob | Out-Null
  }
}
