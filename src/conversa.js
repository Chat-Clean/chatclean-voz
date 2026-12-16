const {randomUUID}=require('node:crypto')
const sdr=require('./sdr/flow')
const {opcoes,pedido,diaFalado,reservar,dataLocal}=require('./agenda')
const aberturas={
  direta:'Oi, tudo bem? Aqui é a Lia, assistente virtual da ChatClean. Posso falar um minutinho?',
  formulario:'Oi, aqui é a Lia, assistente virtual da ChatClean. Recebi seu pedido de demonstração. Pode falar agora?'
}
const perguntas={
  equipe:'Hoje, quem responde o WhatsApp aí na empresa? É você ou tem mais alguém?',
  segmento:'E vocês trabalham com o quê?',
  dor:'O que mais atrapalha hoje? A demora pra responder ou as conversas que ficam sem retorno?',
  decisor:'E quem decide isso com você?',
  urgencia:'Vocês querem resolver isso agora ou mais pra frente?'
}
const precos='O valor depende de como a sua equipe vai usar a plataforma. O comercial te mostra as opções na demonstração.'
const normalizar=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[!?.,;]+/g,' ').replace(/\s+/g,' ').trim()
function iniciar(origem='direta',agora=new Date(),ocupados=new Set()){
  const lead={}
  if(origem==='formulario')sdr.aplicarCampos(lead,{empresa:'Loja Exemplo',equipe:'Equipe de três pessoas',canais:'WhatsApp'})
  return {id:randomUUID(),origem,hoje:dataLocal(agora),ocupados,lead,fase:'abertura',turno:0,
    horarios:[],escolha:null,frase:aberturas[origem],fim:false,linhas:[aberturas[origem]]}
}
function dizer(s,fase,...partes){
  s.fase=fase
  s.linhas=partes.filter(Boolean)
  s.frase=s.linhas.join(' ')
  return s
}
function encerrar(s,fase,frase){
  s.fim=true
  s.escolha=null
  s.horarios=[]
  return dizer(s,fase,frase)
}
function ofertar(s,intro='',dia){
  s.escolha=null
  s.horarios=opcoes(s,dia)
  if(!s.horarios.length && dia) {
    intro='Nesse dia eu não tenho vaga.'
    s.horarios=opcoes(s)
  }
  if(!s.horarios.length)return encerrar(s,'sem vaga','Não encontrei um horário livre. Obrigada pelo seu tempo.')
  const hs=s.horarios
  return dizer(s,'horários',intro,'Tenho '+diaFalado(hs[0].dia)+', às '+hs.map(v=>v.fala).join(' ou às ')+'. '+(hs.length>1?'Qual é melhor pra você?':'Pode ser?'))
}
function escolher(s,h,intro=''){
  s.escolha=h
  return dizer(s,'confirmação',intro,diaFalado(h.dia).replace(/^./,c=>c.toUpperCase())+', às '+h.fala+'. Posso confirmar?')
}
const sim=/^(sim|pode|pode ser|tudo bem|ta|ta bom|ok|certo|isso|isso mesmo|e isso|e isso mesmo|isso ai|claro|pode falar|beleza|com certeza|vamos|vamos la|quero|confirmo|confirmado|correto|fechado|combinado|por favor|pode (agendar|confirmar|marcar|reservar)( ai)?)( (sim|obrigad[oa]|por favor|pode (confirmar|marcar|agendar)))?$/
const confirmacao=/^(sim|confirmo|confirmado|isso mesmo|e isso mesmo|pode ser|pode (confirmar|marcar|agendar|reservar)( ai)?|fechado|combinado)( (sim|obrigad[oa]|por favor|pode (confirmar|marcar|agendar)))?$/
const preco=/\b(preco|precos|valor|valores|mensalidade|orcamento|quanto (e|fica|custa|sai|vou pagar)|investimento|custo|caro)\b/
const pressa=/sem tempo|agiliza|com pressa|rapidinho|seja rapid|pode ser (mais )?rapido/
const marcar=/agenda[r]?|marcar|quero (uma )?(reuniao|demonstracao)|horarios|quero ver (a |uma )?demo|que horas/
function agendar(s,t,original){
  if(!s.escolha && /^(nao|nenhum|nenhuma|deixa pra la|negativo)$/.test(t))
    return encerrar(s,'recusada','Tudo bem, obrigada pelo seu tempo.')
  const p=pedido(s,t)
  if(preco.test(t)){
    s.lead.duvidaPrincipal='Preço'
    return s.escolha?escolher(s,s.escolha,precos):ofertar(s,precos,s.horarios[0].dia)
  }
  if(/qual (o )?dia|pra que dia|para que dia|ficou (pra|para) quando|repete|repetir/.test(t) && s.escolha)return escolher(s,s.escolha)
  if(p.invalido)return ofertar(s,'Prefiro conferir com você.',s.escolha?.dia||s.horarios[0].dia)
  if(p.dia||p.min){
    if(!p.min)return ofertar(s,'',p.dia)
    const dia=p.dia||s.escolha?.dia||s.horarios[0].dia
    const h=opcoes(s,dia).find(h=>h.min===p.min)
    if(!h)return ofertar(s,'Esse horário não está livre.',dia)
    if(/\b(nao (posso|consigo|da|quero|as)|menos|exceto)\b/.test(t) && !p.dia)return ofertar(s,'Vamos conferir de novo.',dia)
    return escolher(s,h,s.escolha && h.chave!==s.escolha.chave?'Claro, vamos mudar.':'')
  }
  if(s.escolha && confirmacao.test(t) && !original.includes('?')){
    if(!reservar(s))return ofertar(s,'Esse horário acabou de ficar ocupado.')
    return encerrar(s,'agendada','Pronto, ficou marcado pra '+diaFalado(s.escolha.dia)+', às '+s.escolha.fala+'. Obrigada, até lá!')
  }
  if(s.escolha && /nao|muda|troca|enganei|confundi|espera|pera/.test(t))return ofertar(s,'Tudo bem, ainda não confirmei.',s.escolha.dia)
  if(s.escolha)return escolher(s,s.escolha,'Só pra eu ter certeza.')
  if(s.horarios.length===1 && sim.test(t))return escolher(s,s.horarios[0])
  return ofertar(s,'',s.horarios[0]?.dia)
}
function extrair(t,campo) {
  const e={}
  if(/sozinh|so eu\b|eu mesm|apenas eu|somente eu/.test(t))e.equipe='Atendimento individual'
  else if(/\b(equipe|atendentes?|vendedores|time|somos|funcionarios|pessoas|mais gente)\b/.test(t))e.equipe='Equipe'
  if(/\b(loj[aá]|lojas|varejo|roupas|comercio)\b/.test(t))e.segmento='varejo'
  else e.segmento=sdr.inferirSegmentoDaEmpresa(t)
  if(/demora|[a ]dmora (pra|para)|lento|rapidez|tempo (de|pra|para) (resposta|responder)|atraso/.test(t))e.dor='Demora para responder'
  else if(/sem (resposta|retorno)|perd[eio]|esquec|some|perco|somem/.test(t))e.dor='Conversas sem retorno'
  else if(/bagunca|organiza|distribui/.test(t))e.dor='Organização'
  if(/eu decido|decido (eu|sozinh)|sou (o |a )?(don[oa]|responsavel)|so eu mesmo/.test(t))e.decisor='Próprio contato'
  else if(/soci[oa]|diretor|gerente|minha equipe decide|juntos/.test(t))e.decisor='Decisão conjunta'
  if(/urgente|o quanto antes|imediato|essa semana|hoje mesmo|^agora$/.test(t))e.urgencia='Imediata'
  else if(/meses|um mes|trinta dias|30 dias|pra frente|mes que vem/.test(t))e.urgencia='Planejada'
  if(campo==='equipe' && /^eu$/.test(t))e.equipe='Atendimento individual'
  if(campo==='decisor' && /^(eu|so eu|sozinh[ao]|eu mesm[ao])$/.test(t))e.decisor='Próprio contato'
  if(campo==='dor' && /primeir[ao]|primeira opcao/.test(t))e.dor='Demora para responder'
  if(campo==='dor' && /segund[ao]|segunda opcao/.test(t))e.dor='Conversas sem retorno'
  if(/na verdade|corrigindo|me enganei/.test(t))e.correcao=Object.keys(e)
  if(preco.test(t)){e.objecao='preco';e.duvidaPrincipal='Preço'}
  else if(pressa.test(t))e.objecao='sem_tempo'
  if(marcar.test(t))e.querAgendar=true
  return e
}
function responder(s,original){
  if(s.fim)return s
  const t=normalizar(original)
  s.turno++
  if(/nao (me )?(ligue|liga|liguem|telefon|chame|entre|quero (mais )?(receber|ligac|contato))|pare de ligar|retir[ae]|remov[ae]|tire (meu|o meu)|descadastr|apaga meu|exclu[ai] meu/.test(t))
    return encerrar(s,'não ligar','Entendi. Vou encerrar por aqui. Obrigada pelo seu tempo.')
  if(/sem interesse|nao (tenho interesse|quero(?! (no dia seguinte|outro dia|outra data|mudar|trocar|remarcar))|preciso|obrigad|me interessa|vamos agendar|vou marcar|posso falar|posso agora)|agora nao|outra hora|desliga|tchau|numero errado|engano|depois eu vejo|nao tenho tempo|estou ocupado/.test(t))
    return encerrar(s,'recusada','Tudo bem. Obrigada por me atender. Até mais!')
  if(/humano|uma pessoa|um atendente|um vendedor|alguem (de verdade|do comercial)|suporte/.test(t)){
    s.acao='Transferir para o departamento '+(t.includes('suporte')?'Suporte':'Comercial')
    return encerrar(s,'repasse','Claro, entendi que você prefere falar com uma pessoa. Vou parar por aqui.')
  }
  if(/voce e (uma? )?(ia|robo|inteligencia|virtual)|quem (e|fala)|de onde/.test(t))
    return dizer(s,s.fase,'Sou a Lia, assistente virtual da ChatClean. Posso continuar?')
  if(s.horarios.length)return agendar(s,t,original)
  if(t==='nao'||t==='negativo')return encerrar(s,'recusada','Tudo bem, obrigada pelo seu tempo.')
  const e=extrair(t,s.campo)
  const pesquisa=/pesquisando|comparando|so olhando/.test(t)
  const produto=/como funciona|o que (e|faz|voces)|pra que serve|do que se trata|sobre o que|instagram/.test(t)
  if(s.fase==='abertura' && !sim.test(t) && !e.querAgendar && !e.objecao && !pesquisa && !produto && !/pode falar|pode ser|fala ai|manda|pode sim|tenho um minuto/.test(t))
    return dizer(s,'abertura','É sobre o atendimento pelo WhatsApp. Posso continuar?')
  sdr.aplicarCampos(s.lead,e)
  if(sdr.deveOferecerReuniao(s.lead,e)){
    return ofertar(s,e.objecao==='preco'?precos:e.objecao==='sem_tempo'?'Claro, vou ser rápida.':'Vamos ver um horário com o comercial.')
  }
  if(pesquisa)return dizer(s,'comparação','Entendi. E o que vai pesar mais na sua escolha?')
  if(produto)return dizer(s,s.fase,'A ChatClean reúne WhatsApp e Instagram e mostra quem ficou de responder cada cliente.',s.campo?perguntas[s.campo]:'Posso te fazer uma pergunta rápida?')
  const prox=sdr.determinarProximoCampo(s.lead)
  if(!prox)return ofertar(s,s.lead.dor==='Demora para responder'?'O comercial pode te mostrar como agilizar essas respostas.':'Vamos ver uma demonstração com o comercial?')
  s.campo=prox.campo
  sdr.registrarTentativa(s.lead,s.campo)
  const gancho=s.origem==='formulario'&&s.fase==='abertura'?'Vi que vocês atendem em três na loja.':e.dor==='Demora para responder'?'Entendi, o tempo de resposta pesa.':''
  return dizer(s,'qualificação',gancho,perguntas[s.campo])
}
module.exports={iniciar,responder,aberturas,perguntas,precos}
