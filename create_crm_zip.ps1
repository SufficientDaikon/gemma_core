Compress-Archive -Path 'H:\CRM\*' -DestinationPath 'C:\temp\crm.zip' -Force -ErrorAction Stop
if (Test-Path 'C:\temp\crm.zip') {
    Write-Output 'created'
    Get-ChildItem 'C:\temp\crm.zip' | Select-Object FullName,Length
} else {
    Write-Output 'failed'
}