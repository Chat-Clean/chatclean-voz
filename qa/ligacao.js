// Ensaio acústico com o lead sintético de voz/lead_teste.py. Nenhuma gravação de pessoas.
const {post,paraPCM}=require('./verificar')
const {join}=require('node:path')
const pasta=join(require('node:os').homedir(),'Downloads','ChatClean Voz','ensaio')
const {readFileSync,writeFileSync}=require('node:fs')
const assert=require('node:assert/strict')
async function ensaio(){
  let s=await post('iniciar',{origem:'formulario'})
  const id=s.id,faixas=[]
  async function salvar(){
    for(let parte=0;parte<s.linhas;parte++){
      const wav=await post('fala',{id,turno:s.turno,parte,voz:'F4'})
      const arq='lia-'+s.turno+'-'+parte+'.wav'
      writeFileSync(join(pasta,arq),wav)
      faixas.push(arq)
    }
  }
  try{
    await salvar()
    for(let n=0;n<6;n++){
      const lead='lead-'+n+'.wav'
      const pcm=paraPCM(readFileSync(join(pasta,lead)))
      const t=Date.now()
      const {texto}=await post('ouvir',{id,turno:s.turno,pcm})
      console.log(n,texto,Date.now()-t+' ms')
      assert.ok(texto)
      faixas.push(lead)
      s=await post('turno',{id,turno:s.turno,texto})
      console.log(s.frase)
      await salvar()
    }
    assert.ok(s.nota&&s.reserva)
    assert.equal(s.lead.dor,'Demora para responder')
    assert.equal(s.reserva.inicio.slice(11,16),'10:30')
    writeFileSync(join(pasta,'faixas.json'),JSON.stringify(faixas))
    console.log('Final',s.reserva.titulo)
  }finally{await post('fechar',{id})}
}
ensaio().catch(e=>{console.error(e);process.exitCode=1})
