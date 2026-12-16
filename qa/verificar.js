const assert=require('node:assert/strict')
const base='http://127.0.0.1:3187/'
async function post(url,b,esperado=200,origin=base.slice(0,-1)){
 const r=await fetch(base+url,{method:'POST',body:JSON.stringify(b),headers:{'Content-Type':'application/json',origin},signal:AbortSignal.timeout(65000)})
 assert.equal(r.status,esperado,url+' '+r.status)
 if(esperado!==200)return
 if(r.headers.get('content-type').startsWith('audio/')){
   const wav=Buffer.from(await r.arrayBuffer())
   assert.equal(wav.toString('ascii',0,4),'RIFF')
   assert.ok(wav.length>18000)
   return wav
 }
 return r.json()
}
function paraPCM(wav){
 const hz=wav.readUInt32LE(24), pos=wav.indexOf('data')+8
 assert.ok(pos>7)
 const n=Math.floor((wav.length-pos)/2*16000/hz)
 const pcm=Buffer.alloc(n*2)
 for(let i=0;i<n;i++)pcm.writeInt16LE(wav.readInt16LE(pos+2*Math.floor(i*hz/16000)),i*2)
 return pcm.toString('base64')
}
async function verificar(){
 const saude=await (await fetch(base+'health')).json()
 assert.equal(saude.pronto,true)
 assert.equal(saude.telefonia,false)
 assert.equal(saude.modo,'ensaio')
 for(const a of ['','app.js','estilo.css','marca.svg'])assert.equal((await fetch(base+a)).status,200)
 await post('iniciar',{origem:'direta',telefone:'teste'},400)
 await post('iniciar',{origem:'direta'},403,'https://exemplo.invalid')
 await post('previa',{voz:'inexistente'},400)
 let s=await post('iniciar',{origem:'formulario'})
 const id=s.id
 for(const voz of ['F4','F2','Dora','F1','F3','F5']){
   const t=Date.now()
   const wav=await post('previa',{voz})
   console.log(voz,wav.length+' bytes',Date.now()-t+' ms')
   if(voz==='F4'){
     const inicio=Date.now()
     const ouvido=await post('ouvir',{id,turno:s.turno,pcm:paraPCM(wav)})
     console.log('Teste de escuta da frase sintética',Date.now()-inicio+' ms')
     assert.match(ouvido.texto,/assistente|virtual|minutinho|falar|tudo bem/i)
   }
 }
 const t=Date.now()
 let diaCorrigido=false,primeiraData
 for(const frase of ['Pode falar','a demora','quanto custa?','dez e meia','no dia seguinte','sim, pode confirmar']){
   const texto=diaCorrigido&&s.fase==='horários'?'segunda-feira às dez e meia':frase
   s=await post('turno',{id,turno:s.turno,texto})
   if(texto==='no dia seguinte')diaCorrigido=true
   if(texto!==frase)s=await post('turno',{id,turno:s.turno,texto:frase})
   if(s.fase==='confirmação'){
     assert.equal(s.nota,undefined)
     const data=s.frase.match(/dia (.+?) de (\S+),/)?.[0]
     assert.ok(data)
     if(diaCorrigido)assert.notEqual(data,primeiraData)
     else primeiraData=data
   }
   for(let parte=0;parte<s.linhas;parte++) await post('fala',{id,turno:s.turno,parte,voz:'F4'})
 }
 assert.ok(primeiraData&&s.reserva&&s.nota&&s.fim)
 assert.equal(s.reserva.inicio.slice(11,16),'10:30')
 assert.ok(s.nota.includes(s.reserva.titulo))
 console.log('Reserva de teste e nota',s.reserva.titulo,Date.now()-t+' ms, seis turnos com áudio')
 await post('turno',{id,turno:0,texto:'sim'},409)
 await post('fechar',{id})
 await post('turno',{id,turno:s.turno,texto:'sim'},410)
 console.log('Verificação completa')
}
module.exports={post,paraPCM,verificar}
if(require.main===module)verificar().catch(e=>{console.error(e);process.exitCode=1})
