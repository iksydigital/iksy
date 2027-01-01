# IKSY Digital — Local JSON File Server (Zero dependencies, works without Admin rights or HTTP.sys)
param(
  [int]$Port = 8080,
  [switch]$NoOpen
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$DataDir = Join-Path $Root 'data'
$MediaDir = Join-Path $DataDir 'media'

if (-not (Test-Path $DataDir)) { New-Item -ItemType Directory -Path $DataDir | Out-Null }
if (-not (Test-Path $MediaDir)) { New-Item -ItemType Directory -Path $MediaDir | Out-Null }

function Ensure-JsonFile($path, $defaultText) {
  if (-not (Test-Path $path)) {
    [IO.File]::WriteAllText($path, $defaultText, [Text.UTF8Encoding]::new($false))
  }
}

$Files = @{
  themes       = Join-Path $DataDir 'themes.json'
  blogs        = Join-Path $DataDir 'blogs.json'
  enquiries    = Join-Path $DataDir 'enquiries.json'
  services     = Join-Path $DataDir 'services.json'
  projects     = Join-Path $DataDir 'projects.json'
  testimonials = Join-Path $DataDir 'testimonials.json'
  settings     = Join-Path $DataDir 'settings.json'
  admins       = Join-Path $DataDir 'admins.json'
  clients      = Join-Path $DataDir 'clients.json'
}

Ensure-JsonFile $Files.themes       '{"activeThemeId":"default","autoThemeByDate":false,"themes":[]}'
Ensure-JsonFile $Files.blogs        '[]'
Ensure-JsonFile $Files.enquiries    '[]'
Ensure-JsonFile $Files.services     '[]'
Ensure-JsonFile $Files.projects     '[]'
Ensure-JsonFile $Files.testimonials '[]'
Ensure-JsonFile $Files.settings     '{}'
Ensure-JsonFile $Files.admins       '[]'
Ensure-JsonFile $Files.clients      '[]'

$NotesFile = Join-Path $Root 'notes.txt'
if (-not (Test-Path $NotesFile)) {
  [IO.File]::WriteAllText($NotesFile, "IKSY Digital - Contact Us Enquiries Log (notes.txt)`r`n============================================================`r`n", [Text.UTF8Encoding]::new($false))
}

function Append-NoteEntry($entry) {
  $ts = (Get-Date).ToString('yyyy-MM-dd hh:mm tt')
  $lines = @(
    ""
    "Date     : $ts"
    "Name     : $($entry.name)"
    "Phone    : $($entry.phone)"
    "Email    : $($entry.email)"
  )
  if ($entry.businessName) { $lines += "Business : $($entry.businessName)" }
  if ($entry.website)      { $lines += "Website  : $($entry.website)" }
  if ($entry.social)       { $lines += "Social   : $($entry.social)" }
  if ($entry.goal)         { $lines += "Goal     : $($entry.goal)" }
  if ($entry.service)      { $lines += "Service  : $($entry.service)" }
  if ($entry.message)      { $lines += "Message  : $($entry.message)" }
  $lines += '------------------------------------------------------------'
  $lines += ''
  $block = ($lines -join "`r`n")
  [IO.File]::AppendAllText($NotesFile, $block, [Text.UTF8Encoding]::new($false))
}

$ArrayKeys = @('blogs', 'enquiries', 'services', 'projects', 'testimonials', 'admins', 'clients')

$MimeTypes = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.webp' = 'image/webp'
  '.gif'  = 'image/gif'
  '.svg'  = 'image/svg+xml'
  '.ico'  = 'image/x-icon'
  '.mp4'  = 'video/mp4'
  '.webm' = 'video/webm'
  '.ogg'  = 'video/ogg'
  '.mov'  = 'video/quicktime'
  '.pdf'  = 'application/pdf'
}

function Read-JsonText($path, $fallback) {
  $raw = [IO.File]::ReadAllText($path, [Text.Encoding]::UTF8).Trim()
  if ($raw.Length -eq 0) { return $fallback }
  return $raw
}

function Send-Http($stream, [int]$status, [string]$statusText, [string]$contentType, [byte[]]$bodyBytes) {
  $hdr = "HTTP/1.1 $status $statusText`r`n" +
         "Content-Type: $contentType`r`n" +
         "Content-Length: $($bodyBytes.Length)`r`n" +
         "Cache-Control: no-store`r`n" +
         "Access-Control-Allow-Origin: *`r`n" +
         "Access-Control-Allow-Methods: GET, POST, OPTIONS`r`n" +
         "Access-Control-Allow-Headers: Content-Type, X-File-Name`r`n" +
         "Connection: close`r`n`r`n"
  $hdrBytes = [Text.Encoding]::ASCII.GetBytes($hdr)
  $stream.Write($hdrBytes, 0, $hdrBytes.Length)
  if ($bodyBytes.Length -gt 0) {
    $stream.Write($bodyBytes, 0, $bodyBytes.Length)
  }
  $stream.Flush()
}

function Send-Json($stream, [string]$json, [int]$status = 200, [string]$statusText = 'OK') {
  Send-Http $stream $status $statusText 'application/json; charset=utf-8' ([Text.Encoding]::UTF8.GetBytes($json))
}

function Read-HttpRequest($stream) {
  # Read raw header bytes until \r\n\r\n
  $buf = New-Object byte[] 65536
  $ms = New-Object IO.MemoryStream
  $headerEnd = -1
  while ($headerEnd -lt 0) {
    $read = $stream.Read($buf, 0, $buf.Length)
    if ($read -le 0) { return $null }
    $ms.Write($buf, 0, $read)
    $all = $ms.ToArray()
    for ($i = 0; $i -le $all.Length - 4; $i++) {
      if ($all[$i] -eq 13 -and $all[$i+1] -eq 10 -and $all[$i+2] -eq 13 -and $all[$i+3] -eq 10) {
        $headerEnd = $i
        break
      }
    }
    if ($all.Length -gt 131072) { throw 'HTTP headers too large' }
  }

  $allBytes = $ms.ToArray()
  $headerText = [Text.Encoding]::ASCII.GetString($allBytes, 0, $headerEnd)
  $lines = $headerText -split "`r`n"
  if ($lines.Count -eq 0) { return $null }
  $reqParts = $lines[0] -split ' '
  if ($reqParts.Count -lt 2) { return $null }

  $method = $reqParts[0].ToUpperInvariant()
  $rawTarget = $reqParts[1]
  $qIdx = $rawTarget.IndexOf('?')
  $path = if ($qIdx -ge 0) { $rawTarget.Substring(0, $qIdx) } else { $rawTarget }

  $headers = @{}
  for ($j = 1; $j -lt $lines.Count; $j++) {
    $colon = $lines[$j].IndexOf(':')
    if ($colon -gt 0) {
      $k = $lines[$j].Substring(0, $colon).Trim().ToLowerInvariant()
      $v = $lines[$j].Substring($colon + 1).Trim()
      $headers[$k] = $v
    }
  }

  $contentLength = 0
  if ($headers.ContainsKey('content-length')) {
    [void][int]::TryParse($headers['content-length'], [ref]$contentLength)
  }

  $bodyStart = $headerEnd + 4
  $already = $allBytes.Length - $bodyStart
  $bodyMs = New-Object IO.MemoryStream
  if ($already -gt 0) {
    $take = if ($contentLength -gt 0) { [Math]::Min($already, $contentLength) } else { $already }
    $bodyMs.Write($allBytes, $bodyStart, $take)
  }
  while ($bodyMs.Length -lt $contentLength) {
    $need = [Math]::Min($buf.Length, $contentLength - [int]$bodyMs.Length)
    $r = $stream.Read($buf, 0, $need)
    if ($r -le 0) { break }
    $bodyMs.Write($buf, 0, $r)
  }

  return @{
    Method  = $method
    Path    = $path
    Headers = $headers
    Body    = $bodyMs.ToArray()
  }
}

$Url = "http://localhost:$Port/"
$Listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
$Listener.Start()

Write-Host ''
Write-Host '========================================================' -ForegroundColor Cyan
Write-Host "  IKSY Digital JSON Server running at $Url" -ForegroundColor Green
Write-Host "  Admin Panel : ${Url}admin.html" -ForegroundColor Yellow
Write-Host "  Data Folder : $DataDir (ALL data stored in JSON files)" -ForegroundColor DarkGray
Write-Host '  Press Ctrl+C to stop.' -ForegroundColor DarkGray
Write-Host '========================================================' -ForegroundColor Cyan
Write-Host ''

if (-not $NoOpen) {
  Start-Process $Url | Out-Null
}

try {
  while ($true) {
    $client = $Listener.AcceptTcpClient()
    $client.ReceiveTimeout = 2500
    $client.SendTimeout = 5000
    try {
      $stream = $client.GetStream()
      try { $req = Read-HttpRequest $stream } catch { continue }
      if ($null -eq $req) { continue }

      $method = $req.Method
      $path = $req.Path

      if ($method -eq 'OPTIONS') {
        Send-Http $stream 204 'No Content' 'text/plain' ([byte[]]@())
        continue
      }

      if ($method -eq 'GET' -and $path -eq '/api/data') {
        $th = Read-JsonText $Files.themes       '{"activeThemeId":"default","autoThemeByDate":false,"themes":[]}'
        $bl = Read-JsonText $Files.blogs        '[]'
        $en = Read-JsonText $Files.enquiries    '[]'
        $sv = Read-JsonText $Files.services     '[]'
        $pr = Read-JsonText $Files.projects     '[]'
        $te = Read-JsonText $Files.testimonials '[]'
        $st = Read-JsonText $Files.settings     '{}'
        $ad = Read-JsonText $Files.admins       '[]'
        $cl = Read-JsonText $Files.clients      '[]'
        $payload = '{"ok":true' +
          ',"themesData":'    + $th +
          ',"blogs":'         + $bl +
          ',"enquiries":'     + $en +
          ',"services":'      + $sv +
          ',"projects":'      + $pr +
          ',"testimonials":'  + $te +
          ',"settings":'      + $st +
          ',"adminAccounts":' + $ad +
          ',"clients":'       + $cl +
          '}'
        Send-Json $stream $payload
        continue
      }

      if ($path -match '^/api/(themes|blogs|enquiries|services|projects|testimonials|settings|admins|clients)$') {
        $key = $Matches[1]
        $targetFile = $Files[$key]
        $isArr = $ArrayKeys -contains $key
        $fallback = if ($isArr) { '[]' } else { '{}' }

        if ($method -eq 'GET') {
          Send-Json $stream (Read-JsonText $targetFile $fallback)
          continue
        }
        if ($method -eq 'POST') {
          $bodyText = [Text.Encoding]::UTF8.GetString($req.Body)
          $parsed = $bodyText | ConvertFrom-Json
          if ($isArr) {
            if ($null -eq $parsed -or ($parsed -is [Array] -and $parsed.Count -eq 0)) {
              $pretty = '[]'
            } elseif ($parsed -isnot [Array]) {
              $pretty = '[' + ($parsed | ConvertTo-Json -Depth 15) + ']'
            } else {
              $pretty = $parsed | ConvertTo-Json -Depth 15
            }
          } else {
            if ($null -eq $parsed) { $pretty = '{}' }
            else { $pretty = $parsed | ConvertTo-Json -Depth 15 }
          }
          [IO.File]::WriteAllText($targetFile, $pretty, [Text.UTF8Encoding]::new($false))
          Write-Host "[SAVED] data/$key.json" -ForegroundColor DarkGreen
          Send-Json $stream '{"ok":true}'
          continue
        }
      }

      if ($path -eq '/api/notes') {
        if ($method -eq 'GET') {
          $txt = if (Test-Path $NotesFile) { [IO.File]::ReadAllText($NotesFile, [Text.Encoding]::UTF8) } else { '' }
          Send-Http $stream 200 'OK' 'text/plain; charset=utf-8' ([Text.Encoding]::UTF8.GetBytes($txt))
          continue
        }
        if ($method -eq 'POST') {
          $txt = [Text.Encoding]::UTF8.GetString($req.Body)
          [IO.File]::WriteAllText($NotesFile, $txt, [Text.UTF8Encoding]::new($false))
          Write-Host "[SAVED] notes.txt" -ForegroundColor DarkGreen
          Send-Json $stream '{"ok":true}'
          continue
        }
      }

      if ($method -eq 'POST' -and $path -eq '/api/enquiry') {
        $bodyText = [Text.Encoding]::UTF8.GetString($req.Body)
        $entry = $bodyText | ConvertFrom-Json
        $raw = [IO.File]::ReadAllText($Files.enquiries, [Text.Encoding]::UTF8)
        $list = @()
        if ($raw.Trim().Length -gt 0) {
          $parsed = $raw | ConvertFrom-Json
          if ($parsed -is [Array]) { $list = @($parsed) }
          elseif ($null -ne $parsed) { $list = @($parsed) }
        }
        $updated = @($entry) + $list
        $pretty = $updated | ConvertTo-Json -Depth 15
        if ($updated.Count -eq 1) { $pretty = '[' + $pretty + ']' }
        [IO.File]::WriteAllText($Files.enquiries, $pretty, [Text.UTF8Encoding]::new($false))
        Append-NoteEntry $entry
        Write-Host "[NEW ENQUIRY] Saved to notes.txt & data/enquiries.json" -ForegroundColor Yellow
        Send-Json $stream '{"ok":true}'
        continue
      }

      if ($method -eq 'POST' -and $path -eq '/api/upload') {
        $rawName = if ($req.Headers.ContainsKey('x-file-name')) { $req.Headers['x-file-name'] } else { 'upload.bin' }
        $safeBase = [IO.Path]::GetFileNameWithoutExtension($rawName) -replace '[^a-zA-Z0-9_-]', '-'
        $ext = [IO.Path]::GetExtension($rawName).ToLowerInvariant()
        if ($ext -notin @('.jpg','.jpeg','.png','.webp','.gif','.mp4','.webm','.ogg','.mov')) {
          Send-Json $stream '{"ok":false,"error":"Unsupported file type"}' 400 'Bad Request'
          continue
        }
        $fname = "$safeBase-$([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())$ext"
        $outPath = Join-Path $MediaDir $fname
        [IO.File]::WriteAllBytes($outPath, $req.Body)
        Write-Host "[UPLOAD] data/media/$fname" -ForegroundColor Cyan
        Send-Json $stream ('{"ok":true,"url":"data/media/' + $fname + '"}')
        continue
      }

      # Static file serving
      if ($path -eq '/') { $path = '/index.html' }
      $decoded = [Uri]::UnescapeDataString($path.TrimStart('/')) -replace '/', '\'
      $fullPath = [IO.Path]::GetFullPath((Join-Path $Root $decoded))
      $rootFull = [IO.Path]::GetFullPath($Root).TrimEnd('\') + '\'
      if (-not $fullPath.StartsWith($rootFull, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $fullPath -PathType Leaf)) {
        Send-Json $stream '{"error":"Not found"}' 404 'Not Found'
        continue
      }
      $fileExt = [IO.Path]::GetExtension($fullPath).ToLowerInvariant()
      $ctype = if ($MimeTypes.ContainsKey($fileExt)) { $MimeTypes[$fileExt] } else { 'application/octet-stream' }
      $fileBytes = [IO.File]::ReadAllBytes($fullPath)
      Send-Http $stream 200 'OK' $ctype $fileBytes
    } catch {
      $msg = ($_.Exception.Message -replace '\\', '\\\\' -replace '"', '\"' -replace "`r|`n", ' ')
      Write-Host "[ERROR] $msg" -ForegroundColor Red
      try { Send-Json $stream ('{"ok":false,"error":"' + $msg + '"}') 500 'Internal Server Error' } catch {}
    } finally {
      $client.Close()
    }
  }
} finally {
  $Listener.Stop()
}
