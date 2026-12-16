# Somente arquivos de execução e verificação da versão local.
$ErrorActionPreference='Stop'
$raiz = (Resolve-Path -LiteralPath "$PSScriptRoot/..").Path
$destino = Join-Path $HOME 'Downloads/ChatClean Voz'
[void][IO.Directory]::CreateDirectory($destino)
$zip = Join-Path $destino 'chatclean-voz-teste-easypanel.zip'
$itens = @(
  'Dockerfile','.dockerignore','package.json',
  'public/index.html','public/estilo.css','public/marca.svg','public/app.js',
  'qa/verificar.js','test/fluxo.test.js',
  'src/sdr/GradeDeHorarios.js','src/sdr/flow.js','src/agenda.js','src/audio.js',
  'src/preparar.js','src/conversa.js','src/server.js',
  'voz/modelos.py','voz/motor.py','voz/requirements.txt'
)
$arquivo = [IO.MemoryStream]::new()
$pacote = [IO.Compression.ZipArchive]::new($arquivo,[IO.Compression.ZipArchiveMode]::Create,$true)
try {
  foreach($item in $itens){
    $origem=Join-Path $raiz $item
    if(!(Test-Path -LiteralPath $origem -PathType Leaf)){throw "Falta $item"}
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($pacote,$origem,$item)
  }
} finally { $pacote.Dispose() }
[IO.File]::WriteAllBytes($zip,$arquivo.ToArray())
$arquivo.Dispose()
$leitor=[IO.Compression.ZipFile]::OpenRead($zip)
try{
  if($leitor.Entries.Count -ne $itens.Count -or !$leitor.GetEntry('Dockerfile')){throw 'Arquivo incompleto'}
  Write-Output "$($leitor.Entries.Count) arquivos"
}finally{$leitor.Dispose()}
Get-FileHash -Algorithm SHA256 -LiteralPath $zip | Format-List Hash,Path
