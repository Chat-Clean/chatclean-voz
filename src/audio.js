const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const vozes=['F4','F2','Dora','F1','F3','F5']
const chave=(voz,texto)=>createHash('sha256').update(voz+'\n'+texto).digest('hex')
function criarMotor(){
  let filho, atual
  const fila=[], memoria=new Map(), fazendo=new Map()
  function falha(p){
    if(filho!==p)return
    filho=null
    if(atual){clearTimeout(atual.timeout);atual.reject(new Error('motor indisponível'));atual=null}
    p.kill()
    proximo()
  }
  function proximo(){
    if(atual||!fila.length)return
    if(!filho){
      const p=filho=spawn('python',['-u','voz/motor.py'],{stdio:['pipe','pipe','ignore']})
      p.once('exit',()=>falha(p))
      p.on('error',()=>falha(p))
      p.stdin.on('error',()=>falha(p))
      createInterface({input:p.stdout}).on('line',linha=>{
        if(p!==filho||!atual)return
        let dado
        try {dado=JSON.parse(linha)}catch{return}
        if(!('ms' in dado))return
        clearTimeout(atual.timeout)
        if(dado.erro)atual.reject(new Error('falha de áudio '+dado.erro))
        else atual.resolve(dado)
        atual=null
        proximo()
      })
    }
    atual=fila.shift()
    const p=filho
    atual.timeout=setTimeout(()=>falha(p),55000)
    p.stdin.write(JSON.stringify(atual.item)+'\n')
  }
  function enviar(item,fundo=false){
    if(fila.length>=12)return Promise.reject(new Error('ocupado'))
    return new Promise((resolve,reject)=>{
      fila[fundo?'push':'unshift']({item,resolve,reject})
      proximo()
    })
  }
  async function falar(voz,texto,fundo=false){
    const k=chave(voz,texto)
    if(memoria.has(k))return memoria.get(k)
    const arquivo='/opt/falas/'+k+'.wav'
    if(fs.existsSync(arquivo))return fs.readFileSync(arquivo)
    if(!fazendo.has(k))fazendo.set(k,enviar({voz,texto},fundo).then(({wav})=>{
      const audio=Buffer.from(wav,'base64')
      if(memoria.size>=64)memoria.delete(memoria.keys().next().value)
      memoria.set(k,audio)
      return audio
    }).finally(()=>fazendo.delete(k)))
    return fazendo.get(k)
  }
  return {falar,ouvir:async pcm=>(await enviar({pcm})).texto,fechar:()=>filho?.kill()}
}
module.exports={criarMotor,vozes,chave}
