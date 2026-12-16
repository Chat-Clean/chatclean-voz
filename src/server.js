const http=require('node:http')
const fs=require('node:fs')
const crypto=require('node:crypto')
const {iniciar,responder,aberturas}=require('./conversa')
const {criarMotor,vozes}=require('./audio')
const aovivo=require('./aovivo')
const tipos={'/':'text/html','/app.js':'text/javascript','/estilo.css':'text/css','/marca.svg':'image/svg+xml','/ao-vivo':'text/html','/ao-vivo.js':'text/javascript',
  '/vendor/elevenlabs.js':'text/javascript','/vendor/elevenlabs/raw-audio-processor.js':'text/javascript','/vendor/elevenlabs/audio-concat-processor.js':'text/javascript'}
const arquivos={'/':'/index.html','/ao-vivo':'/ao-vivo.html'}
const privado=process.env.VOZ_ENSAIO_VPS==='1'
// Modo web: interface aberta por um domínio com HTTPS, protegida por senha (Basic Auth).
const publico=!privado&&process.env.VOZ_PUBLICO==='1'
const usuario=process.env.VOZ_USUARIO||'chatclean'
let senha=process.env.VOZ_SENHA||''
if(publico&&!senha){
  // Sem VOZ_SENHA: gera uma senha a cada início (sem letras ou números parecidos) e mostra só no log do painel.
  const alfabeto='abcdefghjkmnpqrstuvwxyz23456789'
  senha=Array.from(crypto.randomBytes(10),b=>alfabeto[b%alfabeto.length]).join('')
  console.log('VOZ_SENHA não definida. Acesso desta execução: usuário '+usuario+', senha '+senha+'. Defina VOZ_SENHA no Ambiente para fixar.')
}else if(publico){
  console.log('Acesso com a senha de VOZ_SENHA (usuário '+usuario+').'+(senha.length<8?' Aviso: senha curta, troque por uma de 8 caracteres ou mais.':''))
}
const hash=v=>crypto.createHash('sha256').update(v).digest()
const credencial=hash(usuario+':'+senha)
function autorizado(req){
  const h=req.headers.authorization||''
  if(!h.startsWith('Basic '))return false
  return crypto.timingSafeEqual(hash(Buffer.from(h.slice(6),'base64').toString('utf8')),credencial)
}
const porta=privado?3187:Number(process.env.PORT||3187)
let ensaio=privado?'preparando':undefined
const hosts=new Set(['127.0.0.1:'+porta,'localhost:'+porta])
const sess=new Map(), acessos=new Map()
const expira=20*60*1000
const motor=criarMotor()
let pronto=false
function falha(status){throw Object.assign(new Error('requisição inválida'),{status})}
function dto(s){
  return {id:s.id,turno:s.turno,fase:s.fase,frase:s.frase,linhas:s.linhas.length,fim:s.fim,
    nota:s.nota?.body,reserva:s.reserva,acao:s.acao,opcoes:s.horarios.map(h=>h.min===630?'10:30':'15:30'),
    lead:{segmento:s.lead.segmento,equipe:s.lead.equipe,dor:s.lead.dor,decisor:s.lead.decisor,urgencia:s.lead.urgencia}}
}
function enviar(res,data,mime='application/json'){
  res.setHeader('Content-Type',mime)
  res.end(Buffer.isBuffer(data)?data:JSON.stringify(data))
}
async function corpo(req){
  if(req.headers['content-type']!=='application/json')falha(415)
  let size=0,partes=[]
  for await (const c of req){
    if((size+=c.length)>860000)falha(413)
    partes.push(c)
  }
  let b
  try{b=JSON.parse(Buffer.concat(partes))}catch{falha(400)}
  if(!b||Array.isArray(b)||typeof b!=='object')falha(400)
  return b
}
const schemas={'/aovivo/sessao':['origem','voz'],'/aovivo/eleven':['origem','voz'],'/aovivo/vozes-eleven':[],'/aovivo/ferramenta':['id','nome','args'],'/iniciar':['origem'],'/previa':['voz'],'/ouvir':['id','turno','pcm'],'/turno':['id','turno','texto'],'/fala':['id','turno','parte','voz'],'/fechar':['id']}
async function rota(req,res){
  res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' https://api.openai.com https://*.elevenlabs.io wss://*.elevenlabs.io; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Permissions-Policy','microphone=(self), camera=(), geolocation=()')
  const url=req.url
  if(req.method==='GET'&&url==='/health'){
    res.statusCode=pronto&&ensaio!=='falhou'?200:503
    return enviar(res,{pronto,modo:'ensaio',telefonia:false,ensaio})
  }
  if(publico){
    if(!autorizado(req)){
      res.statusCode=401
      res.setHeader('WWW-Authenticate','Basic realm="ChatClean Voz", charset="UTF-8"')
      return res.end()
    }
  }else if(!hosts.has(req.headers.host))falha(403)
  if(req.method==='GET'&&Object.hasOwn(tipos,url))return enviar(res,fs.readFileSync('public'+(arquivos[url]||url)),tipos[url]+'; charset=utf-8')
  if(req.method!=='POST'||!Object.hasOwn(schemas,url))falha(404)
  if(req.headers.origin && req.headers.origin!=='http://'+req.headers.host && !(publico && req.headers.origin==='https://'+req.headers.host))falha(403)
  const ip=(publico&&String(req.headers['x-forwarded-for']||'').split(',')[0].trim())||req.socket.remoteAddress
  const limite=acessos.get(ip)||{n:0,inicio:Date.now()}
  if(Date.now()-limite.inicio>60000){limite.n=0;limite.inicio=Date.now()}
  acessos.set(ip,limite)
  if(++limite.n>150)falha(429)
  const b=await corpo(req)
  if(Object.keys(b).some(k=>!schemas[url].includes(k))||schemas[url].some(k=>!Object.hasOwn(b,k)))falha(400)
  if(url==='/aovivo/sessao')return enviar(res,await aovivo.criarSessao(b))
  if(url==='/aovivo/eleven')return enviar(res,await aovivo.criarSessaoEleven(b))
  if(url==='/aovivo/vozes-eleven')return enviar(res,{vozes:await aovivo.listarVozesEleven()})
  if(url==='/aovivo/ferramenta'){
    if(typeof b.id!=='string'||typeof b.nome!=='string'||typeof b.args!=='string'||b.args.length>4000)falha(400)
    return enviar(res,aovivo.executar(b))
  }
  if('voz' in b && !vozes.includes(b.voz))falha(400)
  if(url==='/previa')return enviar(res,await motor.falar(b.voz,aberturas.direta),'audio/wav')
  if(url==='/iniciar'){
    if(sess.size>=40)falha(429)
    if(!['direta','formulario'].includes(b.origem))falha(400)
    const s=iniciar(b.origem)
    s.toque=Date.now()
    sess.set(s.id,s)
    return enviar(res,dto(s))
  }
  const s=sess.get(b.id)
  if(!s||Date.now()-s.toque>expira)falha(410)
  s.toque=Date.now()
  if(url==='/fechar'){sess.delete(s.id);return enviar(res,{ok:true})}
  if(s.turno!==b.turno)falha(409)
  if(url==='/fala'){
    if(!Number.isInteger(b.parte)||!s.linhas[b.parte])falha(400)
    const a=await motor.falar(b.voz,s.linhas[b.parte])
    if(s.turno!==b.turno)falha(409)
    return enviar(res,a,'audio/wav')
  }
  if(s.fim)falha(409)
  if(url==='/ouvir'){
    if(typeof b.pcm!=='string'||b.pcm.length<8536||b.pcm.length>853336||!/^[A-Za-z0-9+/]+=*$/.test(b.pcm))falha(400)
    const texto=await motor.ouvir(b.pcm)
    if(s.turno!==b.turno)falha(409)
    return enviar(res,{texto})
  }
  if(typeof b.texto!=='string'||!b.texto.trim()||b.texto.length>400)falha(400)
  return enviar(res,dto(responder(s,b.texto)))
}
const servidor=http.createServer((req,res)=>rota(req,res).catch(e=>{
  res.statusCode=e.status||503
  if(e.motivo)return enviar(res,{erro:e.motivo})
  res.end()
}))
setInterval(()=>{
  for(const [id,s] of sess)if(Date.now()-s.toque>expira)sess.delete(id)
  for(const [ip,l] of acessos)if(Date.now()-l.inicio>60000)acessos.delete(ip)
},60000).unref()
servidor.listen(porta,privado?'127.0.0.1':publico?'0.0.0.0':process.env.HOST||'127.0.0.1',async()=>{
  try{
    await motor.falar('F4',aberturas.direta)
    pronto=true
    console.log('Piloto iniciado'+(publico?' no modo web com senha':'')+'. Telefonia e serviços comerciais desligados.')
    if(privado){
      const inicio=Date.now()
      const limite=setTimeout(()=>{
        console.error('Ensaio excedeu 220 segundos.')
        ensaio='falhou'
      },220000)
      try{
        ensaio='executando'
        await require('../qa/verificar').verificar()
        if(ensaio==='falhou')return
        ensaio='aprovado'
        console.log('Ensaio privado aprovado em '+(Date.now()-inicio)+' ms.')
      }catch(e){
        ensaio='falhou'
        console.error('Ensaio privado falhou.',e.code||e.name)
      }finally{clearTimeout(limite)}
      return
    }
    const s=iniciar()
    for(const r of ['quero agendar','dez e meia','dia seguinte','sim']){
      responder(s,r)
      for(const linha of s.linhas)await motor.falar('F4',linha,true)
    }
  }catch{console.error('Falha no preparo de voz. Confira os modelos da imagem.')}
})
process.on('SIGTERM',()=>{motor.fechar();servidor.close();process.exit()})
