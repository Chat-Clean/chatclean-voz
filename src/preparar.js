const {criarMotor,vozes,chave}=require('./audio')
const {perguntas,precos,aberturas,iniciar,responder}=require('./conversa')
const fs=require('node:fs')
const frases=new Set([...Object.values(aberturas),...Object.values(perguntas),precos])
function roteiro(origem,respostas) {
  const s=iniciar(origem)
  for(const r of respostas){
    responder(s,r)
    for(const f of s.linhas)if(!f.includes('dia '))frases.add(f)
  }
}
roteiro('formulario',['sim','demora','eu','agora','dez e meia','dia seguinte'])
roteiro('direta',['não'])
roteiro('direta',['sim','estou pesquisando','preço'])
roteiro('direta',['estou com pressa'])
roteiro('direta',['quero agendar'])
roteiro('direta',['não me ligue mais'])
async function gerar(){
  const motor=criarMotor()
  fs.mkdirSync('/opt/falas',{recursive:true})
  try{
    const itens=[...frases].map(t=>['F4',t])
    for(const v of vozes.slice(1))itens.push([v,aberturas.direta])
    for(const [v,t] of itens) {
      const wav=await motor.falar(v,t)
      if(wav.length<5000)throw new Error('fala vazia')
      fs.writeFileSync('/opt/falas/'+chave(v,t)+'.wav',wav)
      console.log(v,wav.length)
    }
  }finally{motor.fechar()}
}
gerar().catch(e=>{console.error(e.message);process.exitCode=1})
