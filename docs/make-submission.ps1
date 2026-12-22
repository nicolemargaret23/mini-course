# Makes CourseCatalog_<name>_Submission.zip in the folder above the repo, from committed Git-tracked files only.
# Read-only with respect to the repository: never stages, commits, edits, or deletes repo files.
# Usage (repo root): powershell -ExecutionPolicy Bypass -File docs\make-submission.ps1 -Name Aurel
param([string]$Name = 'Aurel')
$ErrorActionPreference = 'Stop'

$repo = (git -C $PSScriptRoot rev-parse --show-toplevel)
if ($LASTEXITCODE -ne 0) { throw 'This is not a Git repository.' }

$zip = Join-Path (Split-Path (Resolve-Path $repo).Path -Parent) "CourseCatalog_${Name}_Submission.zip"
if (git -C $repo status --porcelain) { Write-Warning 'You have uncommitted changes. They are NOT in the zip.' }

# Archive strictly from HEAD (Git-tracked committed files only; ignored folders cannot leak in).
git -C $repo archive --format=zip -o $zip HEAD
if ($LASTEXITCODE -ne 0) { throw 'git archive failed.' }

Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [System.IO.Compression.ZipFile]::OpenRead($zip)
try {
    $files = $archive.Entries | Where-Object { $_.Name }
    $files | ForEach-Object { $_.FullName }
    "`n{0} files, {1:N2} MB: {2}" -f @($files).Count, ((Get-Item $zip).Length / 1MB), $zip

    $forbiddenPattern = '(^|/)(bin|obj|node_modules|\.angular|dist|\.vs)/'
    $uploadContentPattern = '(^|/)uploads/.+/.+'

    foreach ($e in $files) {
        $path = $e.FullName -replace '\\', '/'
        if ($path -match $forbiddenPattern) {
            Write-Warning "Build/cache directory is tracked in Git and entered the zip: $path"
        }
        if ($path -match $uploadContentPattern -and $e.Name -ne '.gitkeep') {
            Write-Warning "Uploaded file is tracked in Git and entered the zip: $path"
        }
        if ($e.Name -like '.env*' -or $e.Name -like '*.pfx' -or $e.Name -like '*.key' -or $e.Name -like '*.p12' -or $e.Name -like '*.pem') {
            Write-Warning "Looks like a secret file: $path"
        }
        elseif ($e.Name -like 'appsettings*.json') {
            $reader = New-Object System.IO.StreamReader($e.Open())
            try { $text = $reader.ReadToEnd() } finally { $reader.Dispose() }
            if ($text -match 'ConnectionStrings|Password\s*=|Pwd\s*=|User\s*Id\s*=') {
                Write-Warning "Has a connection string or credential-like key, verify it contains no live secret: $path"
            }
        }
    }
}
finally { $archive.Dispose() }
