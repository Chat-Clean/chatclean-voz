const {gerarMinutosDoDia,formatarHHMM}=require('./sdr/GradeDeHorarios')
const semana=['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado']
const dias=['domingo','segunda','terca','quarta','quinta','sexta','sabado']
const nums='zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove vinte'.split(' ')
const num=n=>nums[n] ?? (n===30?'trinta':n===31?'trinta e um':'vinte e '+nums[n-20])
const meses='janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ')
const hora={630:'dez e meia da manhã',930:'três e meia da tarde'}
const minutos=gerarMinutosDoDia({inicioMin:600,fimMin:1040,duracaoMin:30,almocoIni:750,almocoFim:810}).filter(m=>hora[m])

function dataLocal(agora) {
  return new Date(+agora-10800000).toISOString().slice(0,10)
}
function somar(dia,n){
  const d=new Date(dia+'T12:00:00Z')
  d.setUTCDate(d.getUTCDate()+n)
  return d.toISOString().slice(0,10)
}
function diaFalado(dia) {
  const d=new Date(dia+'T12:00:00Z')
  return semana[d.getUTCDay()]+', dia '+num(d.getUTCDate())+' de '+meses[d.getUTCMonth()]
}
function opcoes(s,dia) {
  const desde=dia||somar(s.hoje,1)
  for(let i=0;i<(dia?1:14);i++){
    const data=somar(desde,i)
    const semanaDia=new Date(data+'T12:00:00Z').getUTCDay()
    if(semanaDia===0 || semanaDia===6 || data<=s.hoje) continue
    const livres=minutos.map(min=>({dia:data,min,chave:data+'T'+formatarHHMM(min)+'-03:00',fala:hora[min]}))
      .filter(h=>!s.ocupados.has(h.chave))
    if(livres.length) return livres
  }
  return []
}
function pedido(s,t) {
  const base=s.escolha?.dia || s.horarios[0]?.dia
  let dia
  const ds=dias.findIndex(d=>new RegExp('\\b'+d+'\\b').test(t))
  if(/depois de amanha/.test(t)) dia=somar(s.hoje,2)
  else if(/dia seguinte|outro dia|dia depois|proximo dia|dia posterior|outra data/.test(t)) dia=somar(base,1)
  else if(/amanha/.test(t)) dia=somar(s.hoje,1)
  else if(ds>=0 && !/(primeira|segunda|terceira) (opcao|alternativa)/.test(t) && t!=='a segunda'){
    const diff=(7+ds-new Date(s.hoje+'T12:00:00Z').getUTCDay())%7||7
    dia=somar(s.hoje,diff)
  }
  const dataExplicita=/\bdia (\d{1,2})\b/.exec(t)
  const dataInvalida=dataExplicita && +dataExplicita[1]!==Number((dia||base).slice(-2))
  const manha=/\b(dez e (meia|trinta)|10[ h:]*(e )?(30|meia)|manha|primeir[ao]|desmeia)\b/.test(t)
  const tarde=/\b((tres|quinze) e (meia|trinta)|(15|3)[ h:]*(e )?(30|meia)|tarde|segund[ao] (opcao|alternativa|horario)|a segunda|ultim[ao])\b/.test(t)
  const explicita=/\b(\d+([h:]\d+)?|oito|nove|dez|onze|doze|duas|tres|quatro|cinco|quinze|dezesseis)\b/.test(t.replace(/dia \d+/,''))
  const proposto=manha===tarde?null:manha?630:930
  const outraHora=explicita && !/\b((dez|tres|quinze) e (meia|trinta)|(10|15|3)[ h:]*(e )?(30|meia))\b/.test(t)
  const invalido=!!(dataInvalida||outraHora||manha&&tarde||/semana que vem|proxima semana|mes que vem|\d+\/\d+|nao (?:e |era )?(?:amanha|de manha|a tarde|as |na (?:segunda|terca|quarta|quinta|sexta))/.test(t)&&!/dia seguinte/.test(t))
  return {dia, min:proposto??(dia?s.escolha?.min:null), invalido}
}
function reservar(s) {
  const h=s.escolha
  if(!h || !opcoes(s,h.dia).some(v=>v.chave===h.chave))return false
  s.ocupados.add(h.chave)
  s.lead.reuniaoAgendada=true
  const l=s.lead
  const titulo=h.dia.split('-').reverse().join('/')+' às '+formatarHHMM(h.min)+' (Fortaleza)'
  const corpo=['Reunião de teste • '+titulo,l.empresa, l.segmento, l.equipe,l.dor,l.decisor,l.urgencia,l.duvidaPrincipal].filter(Boolean).join(' · ')
  s.nota={externalKey:'voz-'+s.id,onlyNote:true,body:corpo,note:{body:corpo}}
  s.reserva={inicio:h.chave,duracao:30,titulo}
  return true
}
module.exports={opcoes,diaFalado,pedido,reservar,dataLocal,somar}
