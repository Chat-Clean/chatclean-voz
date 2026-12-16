param([string]$FFmpeg='ffmpeg')
$ErrorActionPreference = 'Stop'
$raiz = Join-Path $HOME 'Downloads/ChatClean Voz'
$lista = Get-Content -Raw -LiteralPath (Join-Path $raiz 'ensaio/faixas.json') | ConvertFrom-Json
$entradas = @()
$partes = @()
$nomes = @()
for ($i=0; $i -lt $lista.Count; $i++) {
    $n = $lista[$i]
    if ($n -notmatch '^(lead-[0-5]|lia-[0-6]-[01])\.wav$'){ throw 'Faixa inesperada' }
    $entradas += @('-i', (Join-Path $raiz "ensaio/$n"))
    $filtro = 'aresample=44100,aformat=channel_layouts=mono'
    $pausa = '0.23'
    if ($n.StartsWith('lia')) {
        $filtro += ',highpass=f=300,lowpass=f=3400,aresample=8000,aresample=44100'
        if ($i+1 -lt $lista.Count -and $lista[$i+1].StartsWith('lead')){ $pausa='0.55' }
    } else {
        $pausa = '0.88'
    }
    $partes += "[${i}:a]${filtro},apad=pad_dur=${pausa}[a${i}]"
    $nomes += "[a${i}]"
}
$mix = ($partes -join ';') + ';' + ($nomes -join '') + "concat=n=$($lista.Count):v=0:a=1,loudnorm=I=-17:TP=-2:LRA=8[out]"
& $FFmpeg -loglevel error -y -nostdin @entradas -filter_complex $mix -map '[out]' -metadata 'title=ChatClean Voz - Simulação editada com duas vozes sintéticas' -ar 44100 -b:a 128k (Join-Path $raiz 'Ligacao-simulada.mp3')
if ($LASTEXITCODE -ne 0) {throw 'Falha na montagem'}
