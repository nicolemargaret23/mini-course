# Makes CourseCatalog_<name>_Submission.zip in the folder above the repo, from committed files only.
# Usage (repo root): powershell -ExecutionPolicy Bypass -File docs\make-submission.ps1 -Name Aurel
param([string]$Name = 'Aurel')
$ErrorActionPreference = 'Stop'
$repo = (git -C $PSScriptRoot rev-parse --show-toplevel)
if ($LASTEXITCODE -ne 0) { throw 'This is not a Git repository.' }
$zip = Join-Path (Split-Path (Resolve-Path $repo).Path -Parent) "CourseCatalog_${Name}_Submission.zip"
if (git -C $repo status --porcelain) { Write-Warning 'You have uncommitted changes. They are NOT in the zip.' }
git -C $repo archive --format=zip -o $zip HEAD
if ($LASTEXITCODE -ne 0) { throw 'git archive failed.' }

Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [System.IO.Compression.ZipFile]::OpenRead($zip)
try {
    $files = $archive.Entries | Where-Object { $_.Name }
    $files | ForEach-Object { $_.FullName }
    "`n{0} files, {1:N2} MB: {2}" -f @($files).Count, ((Get-Item $zip).Length / 1MB), $zip
    foreach ($e in $files) {
        if ($e.Name -like '.env*' -or $e.Name -like '*.pfx' -or $e.Name -like '*.key') {
            Write-Warning "Looks like a secret: $($e.FullName)"
        }
        elseif ($e.Name -like 'appsettings*.json') {
            $reader = New-Object System.IO.StreamReader($e.Open())
            $text = $reader.ReadToEnd(); $reader.Dispose()
            if ($text -match 'ConnectionStrings') { Write-Warning "Has a connection string, check it: $($e.FullName)" }
        }
    }
}
finally { $archive.Dispose() }
