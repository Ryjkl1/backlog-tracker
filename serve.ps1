# Мини-сервер для локального запуска бэклога без Python и Node.
# Использование:  .\serve.ps1            (порт 8000)
#                 .\serve.ps1 -Port 8080

param([int]$Port = 8000)

$root = $PSScriptRoot
if (-not $root) { $root = (Get-Location).Path }

if ($Port -lt 1 -or $Port -gt 65535) {
  Write-Host "Invalid port: $Port (expected 1-65535)"
  exit 1
}

$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)

try {
  $listener.Start()
} catch {
  Write-Host "Cannot listen on port $Port. Is it busy? Try: .\serve.ps1 -Port 8080" -ForegroundColor Red
  exit 1
}

Write-Host "Backlog is running: http://localhost:$Port/" -ForegroundColor Green
Write-Host "Stop: Ctrl+C"

$mimes = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'text/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.svg'  = 'image/svg+xml'
}

while ($true) {
  $client = $listener.AcceptTcpClient()
  try {
    $stream = $client.GetStream()
    # Браузер открывает «запасные» соединения и может молчать в них.
    # Таймаут не даёт одному такому сокету заблокировать весь сервер.
    $client.ReceiveTimeout = 5000
    $stream.ReadTimeout = 5000
    $stream.WriteTimeout = 5000
    $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 4096, $true)
    $requestLine = $reader.ReadLine()
    if (-not $requestLine) { $client.Close(); continue }
    while (($header = $reader.ReadLine()) -ne $null -and $header -ne '') { }

    $target = ($requestLine -split ' ')[1]
    $path = $target.Split('?')[0].TrimStart('/')
    if ([string]::IsNullOrEmpty($path)) { $path = 'index.html' }
    $path = [System.Uri]::UnescapeDataString($path)
    $file = [System.IO.Path]::GetFullPath((Join-Path $root $path))

    # Не отдаём файлы за пределами папки проекта.
    $rootPrefix = [System.IO.Path]::GetFullPath($root).TrimEnd('\') + '\'
    $allowed = $file.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)

    if ($allowed -and (Test-Path -LiteralPath $file -PathType Leaf)) {
      $bytes = [System.IO.File]::ReadAllBytes($file)
      $ext = [System.IO.Path]::GetExtension($file).ToLower()
      $mime = if ($mimes.ContainsKey($ext)) { $mimes[$ext] } else { 'application/octet-stream' }
      $head = "HTTP/1.1 200 OK`r`nContent-Type: $mime`r`nContent-Length: $($bytes.Length)`r`nCache-Control: no-store`r`nConnection: close`r`n`r`n"
      $headBytes = [System.Text.Encoding]::ASCII.GetBytes($head)
      $stream.Write($headBytes, 0, $headBytes.Length)
      $stream.Write($bytes, 0, $bytes.Length)
    } else {
      $body = [System.Text.Encoding]::UTF8.GetBytes('Not found')
      $head = "HTTP/1.1 404 Not Found`r`nContent-Type: text/plain`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"
      $headBytes = [System.Text.Encoding]::ASCII.GetBytes($head)
      $stream.Write($headBytes, 0, $headBytes.Length)
      $stream.Write($body, 0, $body.Length)
    }

    $stream.Flush()
  } catch {
    # обрыв соединения — просто ждём следующий запрос
  } finally {
    $client.Close()
  }
}
