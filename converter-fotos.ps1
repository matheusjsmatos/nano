# converter-fotos.ps1
# Converte GIF e PNG de retrato para JPG, redimensiona e atualiza o people.json.
# Rode de dentro de site-novo:   .\converter-fotos.ps1
#
# Faz backup dos originais em public\media\people\_originais\ antes de qualquer coisa.

Add-Type -AssemblyName System.Drawing

$raiz  = Split-Path -Parent $MyInvocation.MyCommand.Path
$pasta = Join-Path $raiz "public\media\people"
$bkp   = Join-Path $pasta "_originais"
$json  = Join-Path $raiz "src\data\people.json"

$LARGURA_MAX = 900          # suficiente para o card 4:5 em telas retina
$QUALIDADE   = 88

if (-not (Test-Path $pasta)) { Write-Host "Pasta nao encontrada: $pasta" -ForegroundColor Red; exit 1 }
New-Item -ItemType Directory -Force -Path $bkp | Out-Null

# codec JPEG com controle de qualidade
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
         Where-Object { $_.MimeType -eq 'image/jpeg' }
$par = New-Object System.Drawing.Imaging.EncoderParameters(1)
$par.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
                  [System.Drawing.Imaging.Encoder]::Quality, [int64]$QUALIDADE)

$trocas = @{}

Get-ChildItem $pasta -File | Where-Object { $_.Extension -match '^\.(gif|png|bmp|tif|tiff)$' } | ForEach-Object {
    $orig = $_
    $destino = Join-Path $pasta ($orig.BaseName + ".jpg")

    try {
        $img = [System.Drawing.Image]::FromFile($orig.FullName)
    } catch {
        Write-Host "  ! nao consegui abrir $($orig.Name)" -ForegroundColor Yellow
        return
    }

    $w = $img.Width; $h = $img.Height
    if ($w -gt $LARGURA_MAX) { $h = [int]($h * $LARGURA_MAX / $w); $w = $LARGURA_MAX }

    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g   = [System.Drawing.Graphics]::FromImage($bmp)
    $g.CompositingQuality = 'HighQuality'
    $g.InterpolationMode  = 'HighQualityBicubic'
    $g.SmoothingMode      = 'HighQuality'
    # fundo branco: GIF e PNG podem ter transparencia, que em JPG viraria preto
    $g.Clear([System.Drawing.Color]::White)
    $g.DrawImage($img, 0, 0, $w, $h)

    $bmp.Save($destino, $codec, $par)
    $g.Dispose(); $bmp.Dispose(); $img.Dispose()

    Move-Item $orig.FullName (Join-Path $bkp $orig.Name) -Force

    $antes  = [math]::Round($orig.Length / 1KB)
    $depois = [math]::Round((Get-Item $destino).Length / 1KB)
    Write-Host ("  {0}  ->  {1}   {2} KB -> {3} KB   ({4}x{5})" -f `
                $orig.Name, (Split-Path $destino -Leaf), $antes, $depois, $w, $h) -ForegroundColor Green

    $trocas["media/people/" + $orig.Name] = "media/people/" + $orig.BaseName + ".jpg"
}

if ($trocas.Count -eq 0) { Write-Host "`nNada para converter." ; exit 0 }

# reaponta o people.json
if (Test-Path $json) {
    Copy-Item $json "$json.bak" -Force
    $txt = Get-Content $json -Raw -Encoding UTF8
    foreach ($k in $trocas.Keys) { $txt = $txt.Replace($k, $trocas[$k]) }
    [System.IO.File]::WriteAllText($json, $txt, (New-Object System.Text.UTF8Encoding($false)))
    Write-Host "`npeople.json atualizado (backup em people.json.bak)" -ForegroundColor Cyan
}

Write-Host "`nOriginais preservados em: $bkp"
Write-Host "Confira o site. Se estiver tudo certo, pode apagar _originais e o .bak."
