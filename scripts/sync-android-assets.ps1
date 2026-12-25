# Copy fresh Vite build into Capacitor Android project. Never bundle *.apk inside assets.
param([switch]$Release, [switch]$SkipWebBuild, [switch]$AssetsOnly)
$ErrorActionPreference = "Stop"

$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root
$gradleTask = if ($Release) { 'assembleRelease' } else { 'assembleDebug' }
$apkName = if ($Release) { 'app-release.apk' } else { 'app-debug.apk' }
$apkSubPath = if ($Release) { 'release' } else { 'debug' }

if (-not $SkipWebBuild) {
  Write-Host "Building web (dist/)..."
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

$dist = Join-Path $Root "dist"
$public = Join-Path $Root "android\app\src\main\assets\public"

if (-not (Test-Path -LiteralPath (Join-Path $dist "index.html"))) { throw "Missing dist/index.html" }
$expected = [IO.Path]::GetFullPath((Join-Path $Root "android\app\src\main\assets\public"))
if (Test-Path -LiteralPath $public) {
  $target = Get-Item -LiteralPath $public
  if ($target.FullName -ne $expected -or $target.LinkType) { throw "Unsafe Android assets path" }
  for ($dir = $target.Parent; $dir -and $dir.FullName -ne $Root; $dir = $dir.Parent) {
    if ($dir.LinkType) { throw "Unexpected link in Android assets path" }
  }
  if (-not $dir) { throw "Outside project" }
  Remove-Item -LiteralPath $expected -Recurse -Force
}
# Keep runtime effects, catalog, previews and licenses. Developer archives and
# uncompressed original shader sources are only needed in the web distribution.
$rawEffects = Join-Path $dist "vendor\animastage-standalone\assets\effects-library\third-party"
& robocopy.exe $dist $expected /E /XD $rawEffects /XF *.apk *.aab /R:1 /W:1 /XJ /NFL /NDL /NP /NJH /NJS
if ($LASTEXITCODE -ge 8) { throw "Could not copy web assets" }
# The standalone viewer imports these small WebGL modules by relative path.
if (Test-Path -LiteralPath $rawEffects) {
  $effectTarget = Join-Path $expected "vendor\animastage-standalone\assets\effects-library\third-party"
  & robocopy.exe $rawEffects $effectTarget /S /XD original source quarantine /XF inspection.json provenance.json *.apk *.aab /R:1 /W:1 /XJ /NFL /NDL /NP /NJH /NJS
  if ($LASTEXITCODE -ge 8) { throw "Could not copy adapted effects" }
}
# Capacitor emits these empty entry points for a shell with no Cordova plugins.
foreach ($name in @("cordova.js","cordova_plugins.js")) {
  $entryPoint = Join-Path $expected $name
  if (-not (Test-Path -LiteralPath $entryPoint)) { [IO.File]::WriteAllText($entryPoint, "") }
}
$assetsMb = [math]::Round(
  (Get-ChildItem $public -Recurse -File | Measure-Object -Property Length -Sum).Sum / 1MB,
  1
)
Write-Host "Android web assets: $assetsMb MB"
if ($assetsMb -gt 25) {
  Write-Warning "Web assets unusually large (>25 MB). Check for accidental binaries in public/ or dist/."
}

if ($AssetsOnly) { exit 0 }
Write-Host "Building Android APK ($gradleTask)..."
Push-Location (Join-Path $Root "android")
& .\gradlew.bat $gradleTask --max-workers=2
$gradleExit = $LASTEXITCODE
Pop-Location
if ($gradleExit -ne 0) { exit $gradleExit }

$apkSrc = Join-Path $Root "android\app\build\outputs\apk\$apkSubPath\$apkName"
$apkDst = Join-Path $Root "public\$apkName"
if (Test-Path $apkSrc) {
  Copy-Item -LiteralPath $apkSrc -Destination $apkDst -Force
  Copy-Item -LiteralPath $apkSrc -Destination (Join-Path $dist $apkName) -Force
  $mb = [math]::Round((Get-Item $apkDst).Length / 1MB, 1)
  Write-Host ("Copied APK -> public/$apkName (" + $mb + " MB)")
  if ($mb -ge 100) {
    Write-Warning "APK is ${mb} MB (at or above 100). Do not copy app-debug.apk into android assets."
    exit 1
  }
} else {
  Write-Error "APK not found at $apkSrc"
  exit 1
}

Write-Host "Done. Install public/$apkName (web assets exclude nested APK)."
