'use strict'
// Conversa ao vivo: WebRTC direto com a API Realtime da OpenAI.
// O servidor entrega um segredo temporário e executa as ferramentas simuladas.
const $=id=>document.getElementById(id)
const LIMITE_MS=10*60*1000
let pc,dc,micStream,audio,ac,analisador,sessao,inicio,relogio,encerrando=false,falando=false,conv=null,mudo=false
const parciais=new Map()

function status(t){$('estado').textContent=t}
function erro(t){$('erro').textContent=t||''}
function esc(t){const d=document.createElement('div');d.textContent=t;return d.innerHTML}

async function api(url,data){
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  const j=await r.json().catch(()=>({}))
  if(!r.ok)throw new Error(j.erro||(r.status===401?'Sessão de login expirada. Recarregue a página.':'Falha '+r.status+' no servidor.'))
  return j
}

// ---------- onda ----------
const ctx=$('onda').getContext('2d')
function onda(){
  const w=$('onda').clientWidth*2,h=$('onda').clientHeight*2
  if(ctx.canvas.width!==w||ctx.canvas.height!==h){ctx.canvas.width=w;ctx.canvas.height=h}
  ctx.clearRect(0,0,w,h)
  const dados=new Uint8Array(128)
  if(conv){try{dados.set(conv.getOutputByteFrequencyData().slice(0,128))}catch{}}
  else if(analisador)analisador.getByteFrequencyData(dados)
  const n=85,passo=w/n
  for(let i=0;i<n;i++){
    const x=i/(n-1)
    const forma=.85*Math.exp(-((x-.34)**2)/.012)+.48*Math.exp(-((x-.62)**2)/.022)+.19*Math.exp(-((x-.83)**2)/.003)
    const mov=(analisador||conv)?dados[Math.floor(Math.abs(i-42)*1.4)]/255:0
    const alt=Math.min(h*.93,6+h*forma*(.18+.2*Math.sin(i*.79)**2+mov*.7))
    ctx.fillStyle=forma>.37?'#21824f':'#51bd69'
    ctx.beginPath();ctx.roundRect(passo*(i+.18),(h-alt)/2,passo*.61,alt,6);ctx.fill()
  }
  if(pc||conv)requestAnimationFrame(onda)
}
onda()

// ---------- transcrição ----------
function linha(id,quem,texto,parcial){
  $('historico').hidden=false
  let p=document.querySelector('[data-item="'+CSS.escape(id)+'"]')
  if(!p){p=document.createElement('p');p.dataset.item=id;$('turnos').append(p)}
  p.innerHTML='<b>'+(quem==='lia'?'Lia':'Você')+':</b> '+esc(texto)
  p.className=parcial?'parcial':''
  $('turnos').scrollTop=$('turnos').scrollHeight
  if(quem==='lia')$('fala').textContent=texto
}

// ---------- painel ----------
const rotulos={nome:'Nome',empresa:'Empresa',segmento:'Ramo',equipe:'Equipe',dor:'Dor',decisor:'Decisor',urgencia:'Urgência',email:'E-mail'}
function painel(p){
  if(!p)return
  const itens=Object.entries(p.lead||{}).filter(([,v])=>v)
  $('dados').innerHTML=itens.length?itens.map(([k,v])=>'<p><b>'+(rotulos[k]||k)+':</b> '+esc(v)+'</p>').join(''):'<p>Nada anotado ainda.</p>'
  if(p.reserva)$('agenda').innerHTML='<p class="marcada">✅ Reunião marcada: <b>'+esc(p.reserva.fala)+'</b></p>'
  if(p.nota){$('nota').className='ativa';$('nota').textContent=p.nota}
  if(p.recusa)$('agenda').innerHTML='<p>⛔ Lead pediu para não ser contatado (recusa registrada).</p>'
}
function mostrarOpcoes(saida){
  if(!saida?.opcoes)return
  $('agenda').innerHTML='<p>Horários oferecidos:</p>'+saida.opcoes.map(o=>'<p>• '+esc(o.fala)+'</p>').join('')
}

// ---------- ferramentas ----------
async function ferramenta(item){
  status('Consultando o sistema…')
  let r
  try{r=await api('/aovivo/ferramenta',{id:sessao.id,nome:item.name,args:item.arguments||'{}'})}
  catch(e){r={saida:{ok:false,erro:'Sistema indisponível.'}}}
  if(item.name==='consultar_horarios')mostrarOpcoes(r.saida)
  painel(r.painel)
  if(!dc||dc.readyState!=='open')return
  dc.send(JSON.stringify({type:'conversation.item.create',item:{type:'function_call_output',call_id:item.call_id,output:JSON.stringify(r.saida)}}))
  if(r.encerrar){encerrando=true;status('Lia está se despedindo…');setTimeout(()=>desligar('Ligação encerrada pela Lia.'),3500);return}
  dc.send(JSON.stringify({type:'response.create'}))
}

function evento(e){
  let m;try{m=JSON.parse(e.data)}catch{return}
  switch(m.type){
    case 'input_audio_buffer.speech_started':status('Ouvindo você…');break
    case 'input_audio_buffer.speech_stopped':status('Pensando…');break
    case 'response.output_audio.delta':case 'output_audio_buffer.started':falando=true;status('Lia falando');break
    case 'output_audio_buffer.stopped':case 'output_audio_buffer.cleared':falando=false;if(!encerrando)status('Sua vez');break
    case 'response.output_audio_transcript.delta':case 'response.audio_transcript.delta':{
      const t=(parciais.get(m.item_id)||'')+m.delta;parciais.set(m.item_id,t);linha(m.item_id,'lia',t,true);break}
    case 'response.output_audio_transcript.done':case 'response.audio_transcript.done':
      parciais.delete(m.item_id);linha(m.item_id,'lia',m.transcript,false);break
    case 'conversation.item.input_audio_transcription.completed':
      if(m.transcript?.trim())linha(m.item_id,'voce',m.transcript.trim(),false);break
    case 'response.done':
      for(const item of m.response?.output||[])if(item.type==='function_call')ferramenta(item)
      if(m.response?.status==='failed')erro('A IA falhou nesta resposta: '+(m.response.status_details?.error?.message||'erro desconhecido'))
      break
    case 'error':console.warn('Realtime',m.error);if(m.error?.message&&!/cancel/i.test(m.error.message))erro(m.error.message);break
  }
}

// ---------- ElevenLabs ----------
const vozesGpt=[['marin','Marin (recomendada)'],['coral','Coral'],['shimmer','Shimmer'],['sage','Sage']]
async function trocarMotor(){
  const motor=$('motor').value, sel=$('voz')
  erro('')
  if(motor==='gpt'){sel.innerHTML=vozesGpt.map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('');return}
  sel.innerHTML='<option>Carregando vozes da ElevenLabs…</option>';sel.disabled=true
  try{
    const {vozes}=await api('/aovivo/vozes-eleven',{})
    sel.innerHTML=vozes.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.nome)+(v.detalhe?' · '+esc(v.detalhe):'')+'</option>').join('')
  }catch(e){sel.innerHTML='<option value="">Sem vozes</option>';erro(e.message)}
  sel.disabled=false
}
function prepararTela(){
  $('inicio').hidden=true;$('durante').hidden=false;$('novo').hidden=true
  $('turnos').innerHTML='';$('fala').textContent='…'
  $('dados').innerHTML='<p>Nada anotado ainda.</p>';$('agenda').innerHTML='<p>Nenhum horário consultado.</p>'
  $('nota').className='';$('nota').innerHTML='<p>A prévia da notificação aparece aqui quando a reunião for marcada.</p>'
  inicio=Date.now();relogio=setInterval(tempo,500)
  $('modelo').textContent='Modelo: '+sessao.modelo
}
async function ligarEleven(){
  sessao=await api('/aovivo/eleven',{origem:$('origem').value,voz:$('voz').value})
  const {Conversation}=await import('/vendor/elevenlabs.js')
  let n=0
  const ferramentaEleven=nome=>async params=>{
    status('Consultando o sistema…')
    let r
    try{r=await api('/aovivo/ferramenta',{id:sessao.id,nome,args:JSON.stringify(params||{})})}
    catch{r={saida:{ok:false,erro:'Sistema indisponível.'}}}
    if(nome==='consultar_horarios')mostrarOpcoes(r.saida)
    painel(r.painel)
    if(r.encerrar){encerrando=true;status('Lia está se despedindo…');setTimeout(()=>desligar('Ligação encerrada pela Lia.'),3000)}
    return JSON.stringify(r.saida)
  }
  conv=await Conversation.startSession({
    conversationToken:sessao.token,connectionType:'webrtc',
    workletPaths:{rawAudioProcessor:'/vendor/elevenlabs/raw-audio-processor.js',audioConcatProcessor:'/vendor/elevenlabs/audio-concat-processor.js'},
    overrides:{agent:{prompt:{prompt:sessao.prompt},firstMessage:sessao.primeira,language:'pt-br'},tts:{voiceId:sessao.voz}},
    clientTools:Object.fromEntries(['consultar_horarios','reservar_horario','anotar_ficha','registrar_recusa','encerrar_chamada'].map(t=>[t,ferramentaEleven(t)])),
    onModeChange:({mode})=>{if(!encerrando)status(mode==='speaking'?'Lia falando':'Sua vez')},
    onMessage:m=>{const quem=(m.role==='agent'||m.source==='ai')?'lia':'voce';if(m.message?.trim())linha('el'+(n++),quem,m.message.trim(),false)},
    onError:(msg)=>{console.warn('ElevenLabs',msg);erro(typeof msg==='string'?msg:'Erro na ElevenLabs.')},
    onDisconnect:()=>{if(conv)desligar('Ligação encerrada.')},
  })
  sessao.token=null
  prepararTela();onda()
}

// ---------- ligação ----------
async function ligar(){
  erro('');$('ligar').disabled=true;status('Preparando a ligação…')
  ac??=new AudioContext();ac.resume()
  try{
    micStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
  }catch{erro('Permita o microfone no navegador para conversar.');$('ligar').disabled=false;status('Pronta para ligar');return}
  if($('motor').value==='eleven'){
    // O SDK da ElevenLabs abre o microfone por conta própria.
    micStream?.getTracks().forEach(t=>t.stop());micStream=null
    try{await ligarEleven()}catch(e){limpar();erro(e.message);status('Pronta para ligar');$('ligar').disabled=false}
    return
  }
  try{
    sessao=await api('/aovivo/sessao',{origem:$('origem').value,voz:$('voz').value})
    pc=new RTCPeerConnection()
    audio=new Audio();audio.autoplay=true
    pc.ontrack=ev=>conectarSaida(ev.streams[0])
    pc.addTrack(micStream.getAudioTracks()[0],micStream)
    dc=pc.createDataChannel('oai-events')
    dc.onmessage=evento
    dc.onopen=()=>{status('Chamando…');dc.send(JSON.stringify({type:'response.create'}))}
    pc.onconnectionstatechange=()=>{if(['failed','disconnected'].includes(pc?.connectionState))desligar('A conexão caiu.')}
    const oferta=await pc.createOffer();await pc.setLocalDescription(oferta)
    const r=await fetch('https://api.openai.com/v1/realtime/calls',{method:'POST',body:oferta.sdp,headers:{Authorization:'Bearer '+sessao.segredo,'Content-Type':'application/sdp'}})
    if(!r.ok)throw new Error('A OpenAI não aceitou a conexão ('+r.status+').')
    await pc.setRemoteDescription({type:'answer',sdp:await r.text()})
    sessao.segredo=null
    prepararTela();onda()
  }catch(e){limpar();erro(e.message);status('Pronta para ligar');$('ligar').disabled=false}
}
function conectarSaida(stream){
  // Toca direto no <audio>, como no exemplo oficial: assim o cancelamento de eco do navegador funciona
  // e o microfone não capta a voz da Lia (o que fazia a OpenAI cortar e picotar a fala).
  audio.srcObject=stream;audio.muted=false
  audio.play().catch(()=>erro('Clique na página para liberar o som.'))
  // Web Audio só para desenhar a onda (não vai para a saída de som).
  try{
    ac??=new AudioContext()
    if(ac.state==='suspended')ac.resume()
    analisador=ac.createAnalyser();analisador.fftSize=256
    ac.createMediaStreamSource(stream).connect(analisador)
  }catch{analisador=null}
}
function tempo(){
  const s=Math.floor((Date.now()-inicio)/1000)
  $('tempo').textContent=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')
  if(Date.now()-inicio>LIMITE_MS)desligar('Limite de 10 minutos do teste.')
}
function limpar(){
  clearInterval(relogio)
  try{dc?.close()}catch{}
  try{pc?.close()}catch{}
  micStream?.getTracks().forEach(t=>t.stop())
  const c=conv;conv=null;try{c?.endSession()}catch{}
  pc=dc=micStream=null;analisador=null;encerrando=false;mudo=false
}
function desligar(msg){
  if(!pc&&!conv)return
  limpar()
  status(msg||'Ligação encerrada')
  $('durante').hidden=true;$('novo').hidden=false;$('ligar').disabled=false
  onda()
}
$('ligar').onclick=ligar
$('novo').onclick=()=>{$('novo').hidden=true;$('inicio').hidden=false;ligar()}
$('fim').onclick=()=>desligar('Você desligou.')
$('motor').onchange=trocarMotor
$('mudo').onclick=()=>{
  if(conv){mudo=!mudo;conv.setMicMuted(mudo);$('mudo').setAttribute('aria-pressed',String(mudo));$('mudo').textContent=mudo?'Microfone silenciado':'Silenciar meu microfone';return}
  const t=micStream?.getAudioTracks()[0];if(!t)return
  t.enabled=!t.enabled
  $('mudo').setAttribute('aria-pressed',String(!t.enabled))
  $('mudo').textContent=t.enabled?'Silenciar meu microfone':'Microfone silenciado'
}
