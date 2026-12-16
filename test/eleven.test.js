const test=require('node:test')
const assert=require('node:assert')
const aovivo=require('../src/aovivo')

test('agente ElevenLabs: ferramentas client com descrição em toda propriedade e overrides liberados',()=>{
  const c=aovivo.configAgente('vozTeste123')
  const tools=c.conversation_config.agent.prompt.tools
  assert.equal(tools.length,5)
  for(const t of tools){
    assert.equal(t.type,'client')
    for(const [k,v] of Object.entries(t.parameters.properties))assert.ok(v.description,t.name+'.'+k)
  }
  assert.equal(c.conversation_config.agent.language,'pt-br')
  assert.equal(c.platform_settings.overrides.conversation_config_override.tts.voice_id,true)
  assert.equal(c.conversation_config.tts.voice_id,'vozTeste123')
})

test('sessão ElevenLabs exige chave e voz válida',async()=>{
  delete process.env.ELEVENLABS_API_KEY
  await assert.rejects(aovivo.criarSessaoEleven({origem:'direta',voz:'abc12345'}),e=>e.status===503)
  process.env.ELEVENLABS_API_KEY='x'
  await assert.rejects(aovivo.criarSessaoEleven({origem:'direta',voz:'<script>'}),e=>e.status===400)
  delete process.env.ELEVENLABS_API_KEY
})

test('roteiro da ElevenLabs não repete a abertura',()=>{
  assert.match(aovivo.instrucoes('direta',{eleven:true}),/Você já abriu a ligação/)
})
