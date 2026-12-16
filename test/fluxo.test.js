const {test}=require('node:test')
const assert=require('node:assert/strict')
const {iniciar,responder}=require('../src/conversa')
const agora=new Date('2026-12-16T15:00:00Z')
function sessao(frases=[],ocupados,origem='direta',data=agora){
 const s=iniciar(origem,data,ocupados)
 for(const f of frases)responder(s,f)
 return s
}
test('só menciona formulário se fornecido',()=>{
 assert.doesNotMatch(sessao().frase,/pedido|formulário/)
 const s=sessao(['pode falar'],null,'formulario')
 assert.equal(s.campo,'dor')
 assert.equal(s.lead.segmento,'varejo')
})
test('atalho de preço, sem cotação',()=>{
 const s=sessao(['quanto custa?'])
 assert.match(s.frase,/comercial/)
 assert.doesNotMatch(s.frase,/R\$/)
 assert.equal(s.horarios.length,2)
})
test('reconhecimento imperfeito e confirmação restrita',()=>{
 const s=sessao(['pode falar assim','Admora para responder.','Mas conta com o custo.','Desmeia da manhã.','por favor'],undefined,'formulario')
 assert.equal(s.lead.dor,'Demora para responder')
 assert.equal(s.escolha.min,630)
 assert.equal(s.reserva,undefined)
 responder(s,'não, quero no dia seguinte')
 assert.equal(s.escolha.dia,'2026-12-18')
 responder(s,'sim pode confirmar')
 assert.ok(s.nota)
})
test('negativa solta não marca horário',()=>{
 const s=sessao(['quero agendar','não','sim'])
 assert.equal(s.fase,'recusada')
 assert.equal(s.nota,undefined)
})
test('limite da SDR',()=>{
 const s=sessao(['sim','prefiro não dizer','não sei','não sei','não sei'])
 assert.equal(s.fase,'horários')
})
test('dor e decisão com formulário',()=>{
 const s=sessao(['pode ser','a demora','eu decido','agora'],undefined,'formulario')
 assert.equal(s.fase,'horários')
 assert.equal(s.lead.decisor,'Próprio contato')
})
test('pesquisa, pergunta sobre preço, troca de data e só então confirma',()=>{
 const s=sessao(['pode falar','só estou pesquisando','o preço','amanhã às 10:30','não, pode fazer no dia seguinte'])
 assert.equal(s.escolha.dia,'2026-12-18')
 assert.equal(s.escolha.min,630)
 assert.equal(s.nota,undefined)
 responder(s,'sim?')
 assert.equal(s.nota,undefined)
 responder(s,'Sim, pode confirmar.')
 assert.equal(s.reserva.inicio,'2026-12-18T10:30-03:00')
 assert.equal(s.nota.onlyNote,true)
 assert.equal(s.nota.note.body,s.nota.body)
 assert.equal(s.ocupados.size,1)
 responder(s,'sim')
 assert.equal(s.ocupados.size,1)
})
test('interromper por pressa e trocar de período',()=>{
 const s=sessao(['estou com pressa','a primeira','prefiro de tarde'])
 assert.equal(s.escolha.min,930)
 assert.equal(s.reserva,undefined)
})
test('conflito entre duas confirmações',()=>{
 const ocupados=new Set()
 const a=sessao(['quero agendar','dez e meia'],ocupados)
 const b=sessao(['quero agendar','dez e meia'],ocupados)
 responder(a,'sim');responder(b,'confirmo')
 assert.equal(ocupados.size,1)
 assert.equal(b.nota,undefined)
 assert.equal(b.horarios.length,1)
})
test('sem confirmação por ambiguidade',()=>{
 for(const frase of ['sim','às onze horas','dez e meia ou três e meia','amanhã','não sei']){
   const s=sessao(['quero agendar',frase])
   assert.equal(s.escolha,null,frase)
   assert.equal(s.reserva,undefined)
 }
})
test('sábado não é reservado',()=>{
 const s=sessao(['quero agendar','sexta às dez e meia','no dia seguinte','sim'])
 assert.equal(s.reserva,undefined)
 assert.equal(s.escolha,null)
})
test('fuso de Fortaleza e virada do mês',()=>{
 const s=sessao(['quero agendar'],undefined,'direta',new Date('2026-12-01T01:30:00Z'))
 assert.equal(s.hoje,'2026-11-30')
 assert.equal(s.horarios[0].dia,'2026-12-01')
})
test('recusa, opt-out e repasse são finais',()=>{
 for(const [frase,estado] of [['não tenho interesse','recusada'],['Não me ligue mais','não ligar'],['quero uma pessoa','repasse']]){
   const s=sessao(['estou com pressa','dez e meia',frase,'sim'])
   assert.equal(s.fase,estado)
   assert.equal(s.reserva,undefined)
 }
})
