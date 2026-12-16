# ChatClean Voz

Primeiro teste de voz da Lia, assistente virtual de pré-vendas. A aplicação escuta, entende um conjunto limitado de intenções e fala em português brasileiro. A chamada ocorre entre navegador e servidor Docker. Use apenas informações fictícias.

## Abrir o teste

Com Docker Desktop rodando, abra http://127.0.0.1:3187/ . Se o contêiner estiver parado, no PowerShell:

```powershell
Set-Location -LiteralPath 'C:/Users/chatc/OneDrive/Desktop/felixdev/chatclean-voz'
docker compose up -d --build --wait piloto
```

No primeiro build, o Docker baixa os modelos públicos e prepara falas fixas. Pode levar vários minutos. O aquecimento dos horários do dia continua após a abertura do serviço. As mudanças de voz podem demorar alguns segundos. Para parar, use `docker compose stop piloto`.

1. Selecione **Retorno de formulário** ou **Prospecção direta**. Toque em **Ouvir** para comparar o timbre na mesma frase. F4 é a escolha inicial.
2. Inicie a simulação. Ative o microfone se quiser falar e permita o acesso no navegador. Use fones para evitar eco. Também é possível responder por texto. Ao detectar fala, a reprodução é interrompida. O botão **Interromper** permite o corte manual.
3. Teste “Pode falar”, “A demora pra responder”, “Quanto custa?”, “Dez e meia”, “No dia seguinte” e “Sim, pode confirmar”. Confira o novo dia na prévia da nota. A agenda só oferece dias úteis e pode voltar a oferecer opções se a troca cair num sábado.
4. Reinicie e diga “Não me ligue mais”. O ensaio termina. Não há lista real de contatos ou bloqueio entre chamadas.

## O que foi aproveitado

O código do projeto irmão `chatclean IA/iachatclean` na revisão local `4faf804` forneceu os arquivos puros `flow.js` e `src/domain/agendamento/GradeDeHorarios.js`, copiados para `src/sdr`. A aplicação de voz não importa o servidor, as credenciais ou os dados da instância de WhatsApp. Não há sincronização automática desses dois arquivos.

- `src/conversa.js` implementa a abertura, objeções, recusa, repasse simulado e aplicação do fluxo da SDR. A voz não lê comandos internos. É uma conversa guiada por regras, sem modelo de linguagem generativo. A [proposta de prompt](docs/prompt-voz-v1.md) serve para a evolução da conversa livre.
- `src/agenda.js` gera os horários com a grade da SDR. Cada ensaio tem sua agenda em memória. A escolha pode mudar até o aceite final. Prévia da nota no formato `onlyNote` com chave por sessão, sem envio de Push nem transferência de ticket. A nota não garante alerta visual na plataforma.
- `src/audio.js` e `voz/motor.py` mantêm um processo de CPU com Supertonic 3, Kokoro e Whisper base. As frases fixas ficam na imagem e há cache em memória para falas da aplicação. Não armazena gravações do microfone. O turno é processado depois de uma pausa de cerca de 680 ms. Áudio novo e reconhecimento compartilham a fila. Não é streaming de telefonia.
- `public` traz o teste com detecção local de voz e reprodução interrompível. O filtro do navegador aproxima a faixa telefônica. A comparação de timbres, os tempos do vídeo e os custos estão em [Voz e custos](docs/voz-e-custos.md).
- A interface fica em loopback e o Compose não publica porta externa. As sessões têm identificador aleatório e expiram após 20 min de inatividade. Não há login. Não exponha o piloto publicamente. Um novo teste reinicia a agenda de demonstração.

## Verificação

Com Node.js 24, dentro do projeto, rode `node --test`. Com o Docker ativo, `node qa/verificar.js` verifica as seis vozes, escuta de fala fictícia, agenda e proteção básica das rotas. `node qa/interface.js` exercita eventos com DOM e áudio simulados. Os scripts de laboratório em `voz` e `qa` são para gerar amostras com texto fixo. O vídeo de referência não faz parte do projeto.

Na máquina do Felix, os áudios e a página offline estão em `Downloads/ChatClean Voz`. A montagem de um minuto usa duas vozes artificiais e pausas de edição, sem medir a latência real. Para reproduzir o ensaio acústico execute `voz/lead_teste.py` na imagem com a pasta de ensaio montada em `/saida`, depois `node qa/ligacao.js`, `qa/exportar.ps1` com FFmpeg e `node qa/comparar.js`. Esse cenário verifica a troca para o dia seguinte quando há dois dias úteis em sequência.

## VPS de homologação

Felix autorizou em 16/12/2026 o destino `cashclean/chatclean-voz-teste` no Easypanel da ChatClean. É um serviço novo e independente. O serviço de produção de WhatsApp `cashclean/iachatclean` e seus recursos não participam do ensaio.

1. Confira a CPU, a memória disponível e o espaço para a imagem e o cache de construção na VPS compartilhada. O ensaio local do ZIP usa limite de 2 CPUs e 2.500 MiB em execução. O build precisa de acesso aos repositórios públicos dos modelos e dependências.
2. Em PowerShell 7, use `./qa/empacotar.ps1` para gerar o ZIP a partir dos arquivos de execução. Use `./qa/testar-pacote.ps1` para construir e executar o pacote no Docker local. O teste falha se a porta não estiver vinculada a 127.0.0.1 dentro do contêiner.
3. No projeto cashclean, confira se já há serviço homônimo. Para o serviço novo use App, fonte Upload e o arquivo `Downloads/ChatClean Voz/chatclean-voz-teste-easypanel.zip`. Use o construtor Dockerfile com o arquivo da raiz. O ZIP não contém as mídias de exemplo nem a gravação original.
4. Mantenha uma réplica, sem domínio externo, porta publicada ou volume. Se o painel criar domínio automático para o novo serviço, desative a rota antes de implantar. O estágio final `easypanel` ouve em 127.0.0.1 no contêiner e executa a verificação ao iniciar. O Compose do desktop continua usando o estágio `piloto` para o teste interativo.
5. Depois de implantar, procure `Ensaio privado aprovado` nos logs e o estado saudável no painel. Para verificar no terminal do próprio contêiner, execute `node qa/verificar.js`. A checagem usa fala artificial, mede o reconhecimento, baixa as seis prévias por HTTP e valida a troca de dia e a nota. Acesso pelo microfone do navegador permanece no [teste local](http://127.0.0.1:3187/). A etapa de servidor não publica a interface.

Referência de [Upload, Dockerfile e domínios do App Service](https://easypanel.io/docs/services/app).

## Teste pelo navegador no Easypanel (modo web com senha)

Repositório: https://github.com/Chat-Clean/chatclean-voz . A última etapa do `Dockerfile` (`web`) abre a interface na porta 3187 com Basic Auth.

1. Servidor 1 (Hostinger), projeto `teste`, serviço App `chatclean-voz`, fonte GitHub `Chat-Clean/chatclean-voz`, ramo `main`, construtor Dockerfile.
2. Variáveis: `VOZ_SENHA` (recomendado 8+ caracteres) e, se quiser, `VOZ_USUARIO` (padrão `chatclean`). Sem `VOZ_SENHA`, cada início gera uma senha nova e a mostra só no log do serviço.
3. Domínio com HTTPS apontando para a porta 3187. O microfone do navegador só funciona com HTTPS.
4. Abra o domínio, entre com usuário e senha e faça o roteiro da seção "Abrir o teste". Use fones.

### Conversa ao vivo com IA (`/ao-vivo`)

Conversa de voz real pelo navegador com a API Realtime da OpenAI (modelo `gpt-realtime-2.1`, voz `marin` por padrão), via WebRTC. O servidor só cria um segredo temporário (2 min para conectar) e executa as ferramentas: `consultar_horarios`, `reservar_horario`, `anotar_ficha`, `registrar_recusa` e `encerrar_chamada`, todas simuladas em memória (agenda com a grade da SDR, prévia da notificação ao Comercial). Instruções da Lia em `src/aovivo.js`.

- Variável obrigatória: `OPENAI_API_KEY`. Opcionais: `VOZ_MODELO_REALTIME` (padrão `gpt-realtime-2.1`), `VOZ_MODELO_TRANSCRICAO` (padrão `gpt-transcribe`, só para a transcrição na tela; a família `gpt-4o-*-transcribe` está descontinuada) e `VOZ_LIMITE_SESSOES_HORA` (padrão 30). O modelo em uso aparece no log ao iniciar e na tela durante a ligação.
- Motor ElevenLabs (seletor "Motor de voz" na tela): o navegador conecta direto na ElevenLabs Agents por WebRTC (SDK `@elevenlabs/client` montado no build, servido em `/vendor`). O servidor cria ou reaproveita o agente "ChatClean Voz - Lia (teste)" na conta da chave, atualiza o roteiro e as ferramentas e entrega um token por ligação. As ferramentas são as mesmas, executadas no navegador e na rota `/aovivo/ferramenta`. Variáveis: `ELEVENLABS_API_KEY` (obrigatória), `ELEVENLABS_VOICE_ID` (voz padrão; a lista vem das vozes da conta), `ELEVENLABS_TTS_MODEL` (padrão `eleven_v3_conversational`), `ELEVENLABS_LLM` (padrão `gpt-5.4-mini`) e `ELEVENLABS_AGENT_ID` (opcional, para fixar um agente).
- Cada ligação tem limite de 10 minutos no navegador. Custo por minuto de áudio da OpenAI.

Continua sendo um ensaio: não liga para telefone, a agenda e a nota são simuladas e nada vai para a plataforma.

## Antes de fazer uma ligação externa

1. Confirmar com a equipe do canal se o VoIP fornece discagem programável e áudio bidirecional com corte da reprodução. A nota do vault descreve uso por ramal e limitações de chamadas simultâneas. Não há contrato de mídia para IA nessa documentação.
2. Com um número interno autorizado, conectar telefonia de teste e medir tempo do fim da fala ao primeiro áudio de resposta, interrupções e qualidade em ambos os sentidos. Validar identificação da assistente, critérios de contato, bloqueio persistente de recusa e requisitos aplicáveis antes de qualquer campanha.
3. Conectar conta de agenda de homologação com disponibilidade, rechecagem, reserva, reagendamento e proteção contra duplicidade. A agenda real precisa de fuso, duração e responsáveis definidos pelo Comercial.
4. Associar o ticket autorizado, registrar a nota privada com o vendedor responsável, testar se o Comercial recebe alerta e confirmar que nada vaza ao lead. Sem resposta positiva do calendário, não anunciar reunião marcada. Homologar o comportamento de falha e de reenvio antes da produção.

Referências do vault consultadas: `Projetos/chatclean-sdr-ia-externa/README.md`, `Prompts/chatclean-sdr-virtual-v3.md`, `Roteiros/cold-call-b2b-varejo-v1.md`, `Comercial/biblioteca-de-objecoes.md`, `Documentacao/canais/voip.md` e `API/referencia-endpoints.md`.
