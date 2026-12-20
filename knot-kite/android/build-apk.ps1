param(
    [string]$OutDir = ""
)

$ErrorActionPreference = "Stop"

$androidDir = $PSScriptRoot
$projectDir = Split-Path -Parent $androidDir

if ([string]::IsNullOrWhiteSpace($OutDir)) {
    $repoDir = Split-Path -Parent $projectDir
    $ghDir = Split-Path -Parent $repoDir
    $workspaceDir = Split-Path -Parent $ghDir
    if ($workspaceDir -and (Test-Path $workspaceDir)) {
        $OutDir = Join-Path $workspaceDir "build\knot-kite-apk"
    } else {
        $OutDir = Join-Path $env:TEMP "knot-kite-apk"
    }
}

$sdkRoot = $env:ANDROID_SDK_ROOT
if ([string]::IsNullOrWhiteSpace($sdkRoot)) {
    $sdkRoot = $env:ANDROID_HOME
}
if ([string]::IsNullOrWhiteSpace($sdkRoot)) {
    $sdkRoot = Join-Path $env:LOCALAPPDATA "Android\Sdk"
}
if (-not (Test-Path $sdkRoot)) {
    throw "Android SDK not found at $sdkRoot"
}

$preferredBuildTools = @("35.0.0", "34.0.0", "36.0.0")
$buildToolsDir = $null
foreach ($ver in $preferredBuildTools) {
    $candidate = Join-Path (Join-Path $sdkRoot "build-tools") $ver
    if (Test-Path (Join-Path $candidate "aapt2.exe")) {
        $buildToolsDir = $candidate
        break
    }
}
if (-not $buildToolsDir) {
    $latestBt = Get-ChildItem -Path (Join-Path $sdkRoot "build-tools") -Directory |
        Where-Object { Test-Path (Join-Path $_.FullName "aapt2.exe") } |
        Sort-Object Name -Descending |
        Select-Object -First 1
    if (-not $latestBt) {
        throw "No valid Android build-tools found under $sdkRoot"
    }
    $buildToolsDir = $latestBt.FullName
}

$preferredPlatforms = @("android-34", "android-35", "android-36", "android-33")
$androidJar = $null
foreach ($plat in $preferredPlatforms) {
    $candidateJar = Join-Path (Join-Path (Join-Path $sdkRoot "platforms") $plat) "android.jar"
    if (Test-Path $candidateJar) {
        $androidJar = $candidateJar
        break
    }
}
if (-not $androidJar) {
    $latestPlat = Get-ChildItem -Path (Join-Path $sdkRoot "platforms") -Directory |
        Where-Object { Test-Path (Join-Path $_.FullName "android.jar") } |
        Sort-Object Name -Descending |
        Select-Object -First 1
    if (-not $latestPlat) {
        throw "No android.jar found under $sdkRoot\platforms"
    }
    $androidJar = Join-Path $latestPlat.FullName "android.jar"
}

$scoopJavac = Join-Path $env:USERPROFILE "scoop\apps\temurin17-jdk\current\bin\javac.exe"
$javacExe = $null
if (Test-Path $scoopJavac) {
    $javacExe = $scoopJavac
} elseif ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME "bin\javac.exe"))) {
    $javacExe = Join-Path $env:JAVA_HOME "bin\javac.exe"
} else {
    $cmdJavac = Get-Command javac.exe -ErrorAction SilentlyContinue
    if ($cmdJavac) {
        $javacExe = $cmdJavac.Source
    }
}
if (-not $javacExe) {
    throw "javac.exe not found"
}

$jdkBin = Split-Path -Parent $javacExe
$jdkHome = Split-Path -Parent $jdkBin
$jarExe = Join-Path $jdkBin "jar.exe"
$env:JAVA_HOME = $jdkHome
$env:PATH = "$jdkBin;$env:PATH"

$aapt2Exe = Join-Path $buildToolsDir "aapt2.exe"
$d8Cmd = Join-Path $buildToolsDir "d8.bat"
if (-not (Test-Path $d8Cmd)) {
    $d8Cmd = Join-Path $buildToolsDir "d8.exe"
}
$zipalignExe = Join-Path $buildToolsDir "zipalign.exe"
$apksignerCmd = Join-Path $buildToolsDir "apksigner.bat"

$keystorePath = Join-Path $env:APPDATA "Godot\keystores\debug.keystore"
if (-not (Test-Path $keystorePath)) {
    $keystorePath = Join-Path $env:USERPROFILE ".android\debug.keystore"
}
if (-not (Test-Path $keystorePath)) {
    throw "debug.keystore not found at $keystorePath"
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$OutDir = (Resolve-Path $OutDir).Path

$workDir = Join-Path $OutDir "_work"
if (Test-Path $workDir) {
    Remove-Item -Recurse -Force $workDir
}

$compiledResDir = Join-Path $workDir "compiled_res"
$genJavaDir = Join-Path $workDir "gen"
$classesDir = Join-Path $workDir "classes"
$dexDir = Join-Path $workDir "dex"
$assetsRoot = Join-Path $workDir "assets"
$wwwDir = Join-Path $assetsRoot "www"

foreach ($dir in @($compiledResDir, $genJavaDir, $classesDir, $dexDir, $wwwDir)) {
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
}

Copy-Item -Path (Join-Path $projectDir "index.html") -Destination (Join-Path $wwwDir "index.html") -Force
Get-ChildItem -Path $projectDir -File | Where-Object { $_.Extension -in @(".css", ".js", ".mjs", ".json", ".webp", ".png", ".svg", ".woff2") -and $_.Name -ne "package.json" } | ForEach-Object {
    Copy-Item -Path $_.FullName -Destination (Join-Path $wwwDir $_.Name) -Force
}
foreach ($subName in @("js", "css", "assets")) {
    $subSrc = Join-Path $projectDir $subName
    if (Test-Path $subSrc) {
        Copy-Item -Path $subSrc -Destination (Join-Path $wwwDir $subName) -Recurse -Force
    }
}

$resZip = Join-Path $compiledResDir "res.zip"
& $aapt2Exe compile --dir (Join-Path $androidDir "res") -o $resZip
if ($LASTEXITCODE -ne 0) {
    throw "aapt2 compile failed with exit code $LASTEXITCODE"
}

$unalignedApk = Join-Path $workDir "unaligned.apk"
& $aapt2Exe link -o $unalignedApk --manifest (Join-Path $androidDir "AndroidManifest.xml") -I $androidJar --java $genJavaDir $resZip
if ($LASTEXITCODE -ne 0) {
    throw "aapt2 link failed with exit code $LASTEXITCODE"
}

$javaSources = @()
$javaSources += (Get-ChildItem -Path (Join-Path $androidDir "java") -Recurse -Filter "*.java" -File).FullName
$javaSources += (Get-ChildItem -Path $genJavaDir -Recurse -Filter "*.java" -File).FullName

& $javacExe -source 17 -target 17 -encoding UTF-8 -classpath $androidJar -d $classesDir @javaSources
if ($LASTEXITCODE -ne 0) {
    throw "javac failed with exit code $LASTEXITCODE"
}

$classesJar = Join-Path $workDir "classes.jar"
& $jarExe cf $classesJar -C $classesDir .
if ($LASTEXITCODE -ne 0) {
    throw "jar packaging failed with exit code $LASTEXITCODE"
}

& $d8Cmd --min-api 26 --lib $androidJar --output $dexDir $classesJar
if ($LASTEXITCODE -ne 0) {
    throw "d8 failed with exit code $LASTEXITCODE"
}

$dexFile = Join-Path $dexDir "classes.dex"
if (-not (Test-Path $dexFile)) {
    throw "classes.dex was not generated"
}

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$apkArchive = [System.IO.Compression.ZipFile]::Open($unalignedApk, [System.IO.Compression.ZipArchiveMode]::Update)
try {
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
        $apkArchive,
        $dexFile,
        "classes.dex",
        [System.IO.Compression.CompressionLevel]::Optimal
    ) | Out-Null

    $wwwRootFull = (Resolve-Path $wwwDir).Path.TrimEnd('\', '/')
    Get-ChildItem -Path $wwwRootFull -Recurse -File | Sort-Object FullName | ForEach-Object {
        $rel = $_.FullName.Substring($wwwRootFull.Length).TrimStart('\', '/').Replace('\', '/')
        $entryName = "assets/www/" + $rel
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $apkArchive,
            $_.FullName,
            $entryName,
            [System.IO.Compression.CompressionLevel]::Optimal
        ) | Out-Null
    }
} finally {
    $apkArchive.Dispose()
}

$alignedApk = Join-Path $workDir "aligned.apk"
& $zipalignExe -f -p 4 $unalignedApk $alignedApk
if ($LASTEXITCODE -ne 0) {
    throw "zipalign failed with exit code $LASTEXITCODE"
}

$finalApk = Join-Path $OutDir "knot-kite.apk"
if (Test-Path $finalApk) {
    Remove-Item -Force $finalApk
}

& $apksignerCmd sign --ks $keystorePath --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android --out $finalApk $alignedApk
if ($LASTEXITCODE -ne 0) {
    throw "apksigner sign failed with exit code $LASTEXITCODE"
}

& $apksignerCmd verify --verbose $finalApk | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw "apksigner verify failed with exit code $LASTEXITCODE"
}

Remove-Item -Recurse -Force $workDir

$apkItem = Get-Item $finalApk
$apkHash = (Get-FileHash -Algorithm SHA256 $finalApk).Hash
Write-Output ("APK_BUILT=" + $apkItem.FullName)
Write-Output ("APK_BYTES=" + $apkItem.Length)
Write-Output ("APK_SHA256=" + $apkHash)
