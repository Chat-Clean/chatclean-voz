// Verifica os eventos do cliente com áudio e DOM simulados, contra o servidor real.
// Não abre navegador, não pede acesso a dispositivos e não captura áudio externo.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const html=fs.readFileSync('public/index.html','utf8')
const el=()=>({
  textContent:'',value:'',childNodes:[],append(...it){this.childNodes.push(...it)},
  replaceChildren(){this.childNodes=[]},setAttribute(k,v){this[k]=v},focus(){}
})
const elementos=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],el()]))
elementos.onda.getContext=()=>({canvas:{},beginPath(){},roundRect(){},fill(){},clearRect(){}})
elementos.origem.value='formulario'
elementos.voz.value='F4'
elementos.telefone.checked=true
let iniciou=0,interrompeu=0
class Contexto {
 createBufferSource(){
    return {connect(){},disconnect(){},start(){iniciou++},stop(){interrompeu++;this.onended()}}
 }
 createAnalyser(){return {connect(){},getByteFrequencyData(){}}}
 createBiquadFilter(){return {frequency:{},Q:{},connect(){}}}
 async decodeAudioData(b){assert.ok(b.byteLength>200);return b}
}
const simulador={document:{getElementById:id=>elementos[id],createElement:el},window:{addEventListener(){}},
  fetch:(u,opts)=>fetch('http://127.0.0.1:3187'+u,opts),AudioContext:Contexto,
  setInterval(){},clearInterval(){},matchMedia:()=>({matches:false}),requestAnimationFrame(){}}
vm.createContext(simulador)
vm.runInContext(fs.readFileSync('public/app.js','utf8'),simulador)
const esperar=async(fn)=>{
  for(let i=0;i<200;i++){
    if(fn())return
    await new Promise(r=>setTimeout(r,25))
  }
  throw new Error('Tempo esgotado. '+elementos.erro.textContent)
}
async function acionar(t){
 const botao=elementos.atalhos.childNodes.find(n=>n.textContent===t)
 assert.ok(botao,t)
 await botao.onclick()
}
async function testar(){
 await elementos.iniciar.onclick()
 await esperar(()=>iniciou>0)
 elementos.cortar.onclick()
 assert.equal(interrompeu,1)
 assert.equal(elementos.estado.textContent,'Sua vez')
 await acionar('Pode falar')
 assert.match(elementos.fala.textContent,/atrapalha/)
 await acionar('Quanto custa?')
 await acionar('10:30')
 const anterior=elementos.fala.textContent
 await acionar('No dia seguinte')
 assert.notEqual(elementos.fala.textContent,anterior)
 if(elementos.atalhos.childNodes.some(n=>n.textContent==='10:30')){
   elementos.texto.value='Segunda-feira às dez e meia'
   elementos.responder.onsubmit({preventDefault(){}})
   await esperar(()=>elementos.atalhos.childNodes.some(n=>n.textContent==='Sim, pode confirmar'))
 }
 assert.ok(!elementos.nota.textContent)
 await acionar('Sim, pode confirmar')
 assert.match(elementos.nota.textContent,/Reunião de teste.*10:30/)
 assert.ok(elementos.durante.hidden)
 assert.ok(!elementos.novo.hidden)
 assert.equal(elementos.erro.textContent,'')
 console.log('Eventos de início, corte de áudio, horários, troca de dia, nota e encerramento passaram.')
}
testar().catch(e=>{console.error(e);process.exitCode=1})
