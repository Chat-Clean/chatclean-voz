const {join}=require('node:path')
const fs=require('node:fs')
const {post}=require('./verificar')
const {vozes}=require('../src/audio')
const dir=join(require('node:os').homedir(),'Downloads','ChatClean Voz')
async function exportar(){
 const cards=[]
 for(const voz of vozes){
  const wav=await post('previa',{voz})
  cards.push('<article><h2>'+(voz==='Dora'?'Kokoro · Dora':'Supertonic · '+voz)+(voz==='F4'?' <small>Escolha inicial</small>':'')+'</h2><audio preload="none" controls src="data:audio/wav;base64,'+wav.toString('base64')+'"></audio></article>')
 }
 const chamada=fs.readFileSync(join(dir,'Ligacao-simulada.mp3')).toString('base64')
 const logo=fs.readFileSync('public/marca.svg').toString('base64')
 const html=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ChatClean Voz | Estúdio de teste</title>
 <style>
 *{box-sizing:border-box}body{margin:0 auto;padding:36px 20px;max-width:920px;background:#f6faf7;color:#14231b;font:17px/1.5 "Segoe UI",sans-serif}header{display:flex;align-items:center;gap:10px;font-size:22px;letter-spacing:-.7px}
 h1{font-size:clamp(30px,5vw,46px);line-height:1.1;letter-spacing:-1.6px;margin:36px 0 12px}h2{font-size:19px;margin:0 0 15px}small{font-weight:500;color:#176543;font-size:14px;margin-left:8px}p{max-width:690px;color:#41554a;margin:8px 0 22px}
 section{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}
 audio{display:block;width:100%}article,main{background:white;padding:21px;border-radius:18px;border:1px solid #d4e5da}
 article:first-child{border-color:#51bd69}main{background:#173d2c;color:white;margin:24px 0}
 main p{color:#e0ece4}a{color:#176543;font-weight:600}footer{margin:24px 0;font-size:15px}
 </style>
 <header><img alt="" width="38" src="data:image/svg+xml;base64,${logo}"><strong>ChatClean Voz</strong></header>
 <h1>Como a Lia soa no telefone?</h1>
 <p>Compare o ritmo, a pronúncia da marca e o fim da pergunta. As seis vozes são sintéticas e usam a mesma frase.</p>
 <main><h2>Ligação simulada com a voz F4</h2><p>Um lead fictício pergunta o preço e troca o dia da reunião. As duas vozes são geradas localmente. O áudio tem filtro de telefone e as pausas foram editadas.</p><audio controls src="data:audio/mpeg;base64,${chamada}"></audio></main>
 <section>${cards.join('')}</section>
 <footer>As aberturas estão na qualidade original. Para responder à Lia, <a href="http://127.0.0.1:3187/">abra o teste no Docker local</a>.</footer>
 <script>document.addEventListener('play',e=>{for(const el of document.querySelectorAll('audio'))if(el!==e.target)el.pause()},true)</script></html>`
 fs.writeFileSync(join(dir,'Comparar-vozes.html'),html)
 console.log(cards.length,'vozes e uma ligação de teste')
}
exportar().catch(e=>{console.error(e);process.exitCode=1})
