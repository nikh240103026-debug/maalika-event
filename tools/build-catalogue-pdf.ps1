# Rebuilds the downloadable PDF from assets/js/catalogue-data.js
$site = Split-Path $PSScriptRoot -Parent
$browser = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
$pdf = Join-Path $site "assets\catalogue\Maalika-Event-Catalogue.pdf"
$page = ([uri](Join-Path $PSScriptRoot "catalogue-print.html")).AbsoluteUri
Start-Process -FilePath $browser -Wait -ArgumentList "--headless=new", "--disable-gpu", "--allow-file-access-from-files", "--no-pdf-header-footer", "--virtual-time-budget=40000", "--user-data-dir=`"$env:TEMP\maalika-pdf`"", "--print-to-pdf=`"$pdf`"", $page
Get-Item $pdf | Select-Object Name, Length, LastWriteTime