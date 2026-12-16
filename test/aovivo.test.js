const test=require('node:test')
const assert=require('node:assert')
const aovivo=require('../src/aovivo')

function sessao(){
  const s={id:'t',toque:Date.now(),ocupados:new Set(),lead:{},reserva:null,nota:null,recusa:false,resultado:null}
  aovivo._sessoes.set('t',s)
  return s
}

test('consulta devolve duas opções num dia útil futuro',()=>{
  const s=sessao()
  const r=aovivo.consultar(s,{})
  assert.ok(r.ok)
  assert.equal(r.opcoes.length,2)
  const d=new Date(r.dia_oferecido+'T12:00:00Z').getUTCDay()
  assert.ok(d>=1&&d<=5)
})

test('pedido de sábado pula para dia útil com aviso',()=>{
  const s=sessao()
  const hoje=new Date(Date.now()-3*3600000)
  const sab=new Date(hoje);sab.setUTCDate(hoje.getUTCDate()+((6-hoje.getUTCDay()+7)%7||7))
  const r=aovivo.consultar(s,{dia:sab.toISOString().slice(0,10)})
  assert.ok(r.ok);assert.ok(r.aviso);assert.notEqual(r.dia_oferecido,sab.toISOString().slice(0,10))
})

test('reserva só aceita horário consultado e gera nota; não reserva duas vezes',()=>{
  const s=sessao()
  const op=aovivo.consultar(s,{}).opcoes[0]
  assert.equal(aovivo.reservar(s,{dia:op.dia,hora:'07:00'}).ok,false)
  const r=aovivo.reservar(s,{dia:op.dia,hora:op.hora,empresa:'Loja Teste',dor:'demora'})
  assert.ok(r.ok);assert.match(s.nota,/Loja Teste/)
  const s2=s;const nova=aovivo.consultar(s2,{dia:op.dia})
  assert.ok(!nova.opcoes.some(o=>o.hora===op.hora&&o.dia===op.dia))
})

test('executar trata recusa, encerramento e argumentos inválidos',()=>{
  sessao()
  assert.equal(aovivo.executar({id:'t',nome:'registrar_recusa',args:'{}'}).painel.recusa,true)
  assert.equal(aovivo.executar({id:'t',nome:'encerrar_chamada',args:'{"resultado":"recusa"}'}).encerrar,true)
  assert.equal(aovivo.executar({id:'t',nome:'anotar_ficha',args:'nao-json'}).saida.ok,true)
  assert.throws(()=>aovivo.executar({id:'x',nome:'anotar_ficha',args:'{}'}))
})

test('instruções trazem cenário e abertura',()=>{
  assert.match(aovivo.instrucoes('formulario'),/Mariana/)
  assert.match(aovivo.instrucoes('direta'),/Comece a ligação exatamente com/)
})
