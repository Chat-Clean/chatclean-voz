'use strict'
const $=id=>document.getElementById(id)
const inicial=$('fala').textContent
let ac,sess,contador,fonte,analisador,entrada,stream,processador,geracao=0,enviando=false
let ouvindo=false,gravando=false,fila=[],cauda=[],silencio=0,consecutivos=0,volume=0,escutaId=0
const ctx=$('onda').getContext('2d')
const reduzir=matchMedia('(prefers-reduced-motion: reduce)').matches
function onda(t=0){
  const w=$('onda').clientWidth*2,h=$('onda').clientHeight*2
  if(ctx.canvas.width!==w||ctx.canvas.height!==h){ctx.canvas.width=w;ctx.canvas.height=h}
  ctx.clearRect(0,0,w,h)
  const dados=new Uint8Array(128)
  if(fonte)analisador?.getByteFrequencyData(dados)
  const n=85,passo=w/n
  for(let i=0;i<n;i++){
    const x=i/(n-1)
    const forma=.85*Math.exp(-((x-.34)**2)/.012)+.48*Math.exp(-((x-.62)**2)/.022)+.19*Math.exp(-((x-.83)**2)/.003)
    const mov=reduzir?0:fonte?dados[Math.floor(Math.abs(i-42)*1.7)]/255:volume
    const alt=Math.min(h*.93,6+h*forma*(.22+.22*Math.sin(i*.79)**2+mov*(.4+.21*Math.cos(i+t/102))))
    ctx.fillStyle=forma>.37?'#21824f':'#51bd69'
    ctx.beginPath();ctx.roundRect(passo*(i+.18),(h-alt)/2,passo*.61,alt,6);ctx.fill()
  }
  if(fonte||ouvindo)requestAnimationFrame(onda)
}
window.addEventListener('resize',()=>{if(!fonte&&!ouvindo)onda()})
onda()
function erro(e){$('erro').textContent=e.message||'Não consegui processar o áudio. Você pode responder por texto.'}
function status(msg){$('estado').textContent=msg}
const aguardar=()=>status(ouvindo?'Escutando você':'Sua vez')
async function api(url,data,bin=false) {
  const r=await fetch('/'+url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  if(!r.ok)throw new Error(r.status===410?'A sessão expirou. Reinicie o teste.':r.status===409?'Esse turno já terminou.':r.status===429?'Espere alguns segundos e tente de novo.':'Falha no processamento. Tente novamente ou use o texto.')
  return bin?r.arrayBuffer():r.json()
}
function preparar(){
  ac??=new AudioContext({latencyHint:'interactive'})
  if(ac.state==='suspended')ac.resume()
  $('erro').textContent=''
}
function cortar(){
  geracao++
  if(fonte){fonte.stop();fonte=null}
  $('ouvir').textContent='Ouvir'
  $('cortar').disabled=true
}
function tocar(buf,id){
  if(id!==geracao)return
  return new Promise(resolve=>{
    const f=fonte=ac.createBufferSource()
    f.buffer=buf
    analisador=ac.createAnalyser();analisador.fftSize=256
    let ultimo=f
    if($('telefone').checked){
      for(const [tipo,hz] of [['highpass',300],['lowpass',3400],['lowpass',3500]]){
        const filtro=ac.createBiquadFilter()
        filtro.type=tipo;filtro.frequency.value=hz;filtro.Q.value=.7
        ultimo.connect(filtro);ultimo=filtro
      }
    }
    ultimo.connect(analisador);analisador.connect(ac.destination)
    f.onended=()=>{if(f===fonte)fonte=null;f.disconnect();resolve()}
    f.start()
    if(!ouvindo)onda()
  })
}
async function falar(previa=false){
  cortar()
  const id=geracao
  const voz=$('voz').value
  const atual=sess
  const total=previa?1:atual.linhas
  if(previa)$('ouvir').textContent='Parar'
  $('cortar').disabled=false
  status('Preparando a voz…')
  try{
    const carregar=parte=>api(previa?'previa':'fala',previa?{voz}:{id:atual.id,turno:atual.turno,parte,voz},true)
      .then(b=>ac.decodeAudioData(b)).catch(()=>null)
    let prox=carregar(0)
    for(let i=0;i<total;i++){
      const buf=await prox
      if(id!==geracao)return
      if(!buf)throw new Error('Áudio indisponível. A conversa pode continuar por texto.')
      if(i+1<total)prox=carregar(i+1)
      status('Lia falando')
      await tocar(buf,id)
      if(id!==geracao)return
      if(i+1<total)status('Preparando a voz…')
    }
  }catch(e){if(id===geracao)erro(e)}
  finally{
    if(id===geracao){
      $('ouvir').textContent='Ouvir';$('cortar').disabled=true
      if(previa)status('Pronta para o teste')
      else if(atual.fim)status(atual.reserva?'Reunião simulada':'Ligação encerrada')
      else aguardar()
    }
  }
}
function registrar(nome,frase){
  const p=document.createElement('p'),b=document.createElement('b')
  b.textContent=nome+'  ';p.append(b,frase);$('turnos').append(p)
}
function exibir(s){
  sess=s
  $('fala').textContent=s.frase
  registrar('Lia',s.frase)
  $('historico').hidden=false
  const dados=$('dados')
  dados.replaceChildren()
  for(const [k,n] of Object.entries({segmento:'Ramo',equipe:'Atendimento',dor:'Desafio',decisor:'Decisão',urgencia:'Prazo'})){
    if(s.lead[k]){
      const p=document.createElement('p');p.textContent=n+' · '+s.lead[k];dados.append(p)
    }
  }
  if(!dados.childNodes.length)dados.textContent='Aguardando a primeira resposta.'
  if(s.nota||s.acao){
    $('nota').className='ativa'
    $('nota').textContent=s.nota||'Prévia de ação — '+s.acao
  }
  if(s.fim){encerrar(false);return}
  const opcoes=s.fase==='abertura'?['Pode falar','Estou com pressa','Não tenho interesse']:
    s.fase==='horários'?[...s.opcoes,'No dia seguinte']:
    s.fase==='confirmação'?['Sim, pode confirmar','No dia seguinte','Trocar o horário']:
    ['Quanto custa?','Quero agendar','Não me ligue mais']
  $('atalhos').replaceChildren()
  for(const texto of opcoes){
    const b=document.createElement('button');b.textContent=texto;b.onclick=()=>responder(texto);$('atalhos').append(b)
  }
}
async function responder(texto){
  if(enviando||!sess||sess.fim||!texto.trim())return
  preparar();cortar();limparCaptura()
  enviando=true
  const id=geracao
  status('Conferindo…')
  try{
    const proxima=await api('turno',{id:sess.id,turno:sess.turno,texto})
    if(id!==geracao)return
    $('texto').value=''
    registrar('Você',texto);exibir(proxima);falar()
  }catch(e){if(id===geracao){erro(e);aguardar()}}
  finally{enviando=false}
}
function limparCaptura(){gravando=false;fila=[];cauda=[];consecutivos=0;silencio=0;volume=0}
function desligar(){
  escutaId++;ouvindo=false
  if(processador)processador.disconnect()
  entrada?.disconnect()
  stream?.getTracks().forEach(t=>t.stop())
  stream=entrada=processador=null
  limparCaptura()
  $('micro').setAttribute('aria-pressed','false')
  $('micro').textContent='Ativar microfone'
}
function pcm16(frames){
  const tam=frames[0].length
  const proporcao=ac.sampleRate/16000
  const a=new Int16Array(Math.floor(frames.length*tam/proporcao))
  for(let i=0;i<a.length;i++){
    const j=Math.floor(i*proporcao)
    a[i]=Math.round(Math.max(-1,Math.min(1,frames[Math.floor(j/tam)][j%tam]))*32767)
  }
  const bytes=new Uint8Array(a.buffer)
  let s=''
  for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(s)
}
async function entender(frames){
  const id=geracao
  enviando=true;status('Entendendo a resposta…')
  try{
    const d=await api('ouvir',{id:sess.id,turno:sess.turno,pcm:pcm16(frames)})
    if(id!==geracao||!ouvindo)return
    if(!d.texto){status('Não ouvi bem. Pode repetir?');return}
    enviando=false
    await responder(d.texto)
  }catch(e){if(id===geracao){erro(e);aguardar()}}
  finally{enviando=false}
}
function capturar(evento){
  if(!ouvindo||enviando||!sess||sess.fim)return
  const a=evento.inputBuffer.getChannelData(0).slice()
  const energia=Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length)
  const ms=a.length/ac.sampleRate*1000
  volume=Math.min(1,energia*11)
  if(!gravando){
    cauda.push(a)
    if(cauda.length*ms>330)cauda.shift()
    consecutivos=energia>(fonte ? .046 : .018)?consecutivos+ms:0
    if(consecutivos<95)return
    cortar();status('Ouvindo…');gravando=true;fila=cauda;cauda=[]
  }else{
    fila.push(a)
    silencio=energia<.013?silencio+ms:0
    if(silencio>680||fila.length*ms>18000){
      const partes=fila
      limparCaptura();entender(partes)
    }
  }
}
$('micro').onclick=async()=>{
  if(ouvindo){desligar();if(!fonte)aguardar();return}
  preparar()
  const id=++escutaId
  try{
    const captura=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}})
    if(id!==escutaId){captura.getTracks().forEach(t=>t.stop());return}
    stream=captura;entrada=ac.createMediaStreamSource(stream)
    processador=ac.createScriptProcessor(2048,1,1)
    processador.onaudioprocess=capturar
    entrada.connect(processador);processador.connect(ac.destination)
    ouvindo=true
    $('micro').setAttribute('aria-pressed','true');$('micro').textContent='Desligar microfone'
    if(!fonte){aguardar();onda()}
  }catch{desligar();erro(new Error('Microfone indisponível. Autorize o acesso no navegador ou responda por texto.'))}
}
function encerrar(manual=true){
  clearInterval(contador);desligar();$('durante').hidden=true;$('novo').hidden=false
  if(manual){cortar();status('Ligação encerrada');$('fala').textContent='Simulação encerrada.'}
}
$('iniciar').onclick=async()=>{
  preparar();cortar()
  $('iniciar').disabled=true;$('origem').disabled=true;$('ouvir').disabled=true
  try{
    exibir(await api('iniciar',{origem:$('origem').value}))
    $('inicio').hidden=true;$('durante').hidden=false
    const inicio=Date.now()
    contador=setInterval(()=>{
      const s=Math.floor((Date.now()-inicio)/1000)
      $('tempo').textContent=[Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':')
    },500)
    falar()
  }catch(e){erro(e);$('iniciar').disabled=$('origem').disabled=$('ouvir').disabled=false}
}
$('ouvir').onclick=()=>{preparar();if($('ouvir').textContent==='Parar'){cortar();status('Pronta para o teste')}else falar(true)}
$('responder').onsubmit=e=>{e.preventDefault();responder($('texto').value)}
$('cortar').onclick=()=>{cortar();aguardar();if(!ouvindo)$('texto').focus()}
$('fim').onclick=()=>encerrar()
$('novo').onclick=()=>location.reload()
$('origem').onchange=()=>{$('fala').textContent=$('origem').value==='direta'?inicial:'Oi, aqui é a Lia, assistente virtual da ChatClean. Recebi seu pedido de demonstração. Pode falar agora?'}
$('voz').onchange=()=>{if(sess&&!sess.fim&&!enviando&&!gravando)falar()}
window.addEventListener('pagehide',()=>{
  desligar()
  if(sess)fetch('/fechar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:sess.id}),keepalive:true}).catch(()=>{})
})
