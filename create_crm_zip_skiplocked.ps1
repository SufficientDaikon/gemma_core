Add-Type -AssemblyName System.IO.Compression.FileSystem
$source = 'H:\CRM'
$zipPath = 'C:\temp\crm.zip'
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
$zip = [System.IO.Compression.ZipFile]::Open($zipPath,'Create')
try {
    Get-ChildItem -Path $source -Recurse -File | ForEach-Object {
        try {
            $rel = [System.IO.Path]::GetRelativePath($source, $_.FullName)
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel)
        } catch {
            Write-Warning "Skipping file: $($_.FullName) - $($_.Exception.Message)"
        }
    }
} finally {
    $zip.Dispose()
}
if (Test-Path $zipPath) { Write-Output 'created'; Get-ChildItem $zipPath | Select-Object FullName,Length } else { Write-Output 'failed' }