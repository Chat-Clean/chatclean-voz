# Testa um serviço isolado, sem tocar no contêiner da interface local.
$ErrorActionPreference = 'Stop'
$arquivo = Join-Path $HOME 'Downloads/ChatClean Voz/chatclean-voz-teste-easypanel.zip'
$destino = Join-Path $env:TEMP ('voz-ensaio-'+[guid]::NewGuid().ToString('N'))
[IO.Compression.ZipFile]::ExtractToDirectory($arquivo,$destino)
docker build -t chatclean-voz-teste:homologacao $destino
if($LASTEXITCODE -ne 0){exit 1}
docker image inspect chatclean-voz-teste:homologacao --format '{{.Size}}'
$avaliar=@'
require("./src/server")
const limite=Date.now()+235000
const fs=require("node:fs")
async function conferir(){
 try{
  const r=await fetch("http://127.0.0.1:3187/health")
  const v=await r.json()
  if(v.ensaio==="aprovado"||v.ensaio==="falhou"){
    console.log(v)
    const apenasLocal=fs.readFileSync("/proc/net/tcp","utf8").includes("0100007F:0C73")
    console.log("Porta apenas em loopback",apenasLocal)
    const arquivo="/sys/fs/cgroup/memory.peak"
    if(fs.existsSync(arquivo))console.log("Pico de RAM em MiB",Math.round(Number(fs.readFileSync(arquivo,"utf8"))/1048576))
    process.exit(v.ensaio==="aprovado"&&apenasLocal?0:1)
  }
 }catch(e){console.error(e.message)}
 if(Date.now()>limite)process.exit(1)
 setTimeout(conferir,1000)
}
conferir()
'@
docker run --rm --init --cpus 2 --memory 2500m --pids-limit 256 --network none --read-only --cap-drop ALL --security-opt no-new-privileges:true --tmpfs /tmp:rw,exec,nosuid,nodev,size=96m,mode=1777 chatclean-voz-teste:homologacao node -e $avaliar
exit $LASTEXITCODE
