param([Parameter(Mandatory=$true)][string]$PortableZip)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root=(Resolve-Path "$PSScriptRoot/../..").Path
$portable=(Resolve-Path $PortableZip).Path
$expected=((Get-Content -LiteralPath ($portable+'.sha256') -Raw).Trim() -split '\s+')[0]
if ((Get-FileHash $portable).Hash -ne $expected){throw 'Portable package checksum mismatch'}
$cache=Join-Path $root 'dist/.desktop-build'
New-Item -Type Directory -Force $cache | Out-Null
$sdk=Join-Path $cache 'webview.zip'
if (!(Test-Path $sdk)){Invoke-WebRequest 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg' -OutFile $sdk}
if ((Get-FileHash $sdk).Hash -ne 'ef128016dd1e51c59178c827ed5b8aa3322c57afa8675d930f8109505542ad74'){throw 'WebView2 SDK checksum mismatch'}
$name=[IO.Path]::GetFileNameWithoutExtension($portable).Replace('-windows-x64','-desktop-windows-x64')
$stage=Join-Path $cache ([guid]::NewGuid().ToString())
[IO.Compression.ZipFile]::ExtractToDirectory($portable,$stage)
$zip=[IO.Compression.ZipFile]::OpenRead($sdk)
try {
    foreach($entry in @('lib/net462/Microsoft.Web.WebView2.Core.dll','lib/net462/Microsoft.Web.WebView2.WinForms.dll','runtimes/win-x64/native/WebView2Loader.dll','LICENSE.txt')){
        $file=[IO.Path]::GetFileName($entry)
        if ($file -eq 'LICENSE.txt'){$file='WebView2-LICENSE.txt'}
        [IO.Compression.ZipFileExtensions]::ExtractToFile($zip.GetEntry($entry),(Join-Path $stage $file))
    }
} finally {$zip.Dispose()}
$source=(Resolve-Path (Join-Path $PSScriptRoot "Desktop.cs")).Path
& "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 "/win32icon:$root\src\app\favicon.ico" "/out:$stage\UniOS.exe" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll "/reference:$stage\Microsoft.Web.WebView2.Core.dll" "/reference:$stage\Microsoft.Web.WebView2.WinForms.dll" $source
if ($LASTEXITCODE){throw 'Desktop compilation failed'}
Copy-Item "$PSScriptRoot/desktop-server.mjs" $stage
Copy-Item "$PSScriptRoot/README.md" "$stage\README.md" -Force
$output=Join-Path $root "dist/$name.zip"
$tempZip=Join-Path $cache ([guid]::NewGuid().ToString()+'.zip')
[IO.Compression.ZipFile]::CreateFromDirectory($stage,$tempZip)
Move-Item -LiteralPath $tempZip -Destination $output -Force
[IO.File]::WriteAllText("$output.sha256",(Get-FileHash $output).Hash.ToLowerInvariant()+'  '+[IO.Path]::GetFileName($output)+[Environment]::NewLine)
Write-Output $stage
