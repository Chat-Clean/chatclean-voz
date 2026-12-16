# Escolha da voz

Assisti à demonstração de 2min55 com imagem e áudio original. O vídeo não identifica com segurança o fornecedor, a arquitetura de telefonia ou o custo. O áudio não foi usado para treinar ou copiar um timbre. Nenhum trecho do vídeo entra no Docker.

| Momento | O que chama a atenção | Decisão para a Lia |
|---|---|---|
| 0:11–0:31 | A voz é próxima, fala rápido sem gritar, faz uma pausa curta e sobe no fim da pergunta. Já conhece o formulário. | Identificar a assistente e usar só os dados da origem selecionada. |
| 0:49–1:09 | O interlocutor interrompe o roteiro com a questão do preço. Ela reduz o ritmo, acolhe e volta à conversa. | Responder a dúvida antes de oferecer a agenda. |
| 1:14–1:25 | Duas expressões de entendimento aparecem seguidas. A pergunta que vem depois é o que ajuda a avançar. | Perguntar o que pesa na comparação, sem repetir a confirmação. |
| 1:42–2:04 | Ele pede rapidez e as falas se sobrepõem. | Dar ao usuário o controle de cortar a fala e reduzir para dois horários. |
| 2:11–2:40 | Ele troca o dia e precisa corrigir a confirmação inicial. | Revalidar a data e pedir novo aceite antes de gerar uma única nota. |
| 2:45–2:55 | A assistente fecha retomando o compromisso. | Repetir o combinado e encerrar. |

O vídeo mostra faturamento e e-mail. A SDR local não os exige no roteiro inicial. Não acrescentei coleta desses dados. A demonstração usa uma agenda fictícia de 30 minutos, às 10h30 e 15h30 nos dias úteis, sem calendário de feriados. A SDR de WhatsApp usa 40 minutos como padrão configurável no código. Antes de integrar, ler a agenda real do Comercial.

## Modelos locais

Testei as vozes F1 a F5 do [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) e a [Dora do Kokoro](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md). Minha escolha foi F4 pela variação entre frases e a pergunta curta. F2 tem tom mais claro. Dora fala rápido e faz pausas menores. A percepção varia com o fone e a compressão. As vozes usam pesos públicos sem tarifa por caractere. A VPS e a chamada têm custos separados. Antes de distribuir o modelo, verificar as condições da [licença OpenRAIL do Supertonic](https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE) e da [Apache 2.0 do Kokoro](https://huggingface.co/hexgrad/Kokoro-82M). Reconhecimento local com [Whisper base](https://huggingface.co/Systran/faster-whisper-base).

## Se a voz local não for suficiente

Valores em dólares para a síntese de 1.000 caracteres já fora de franquias, consultados em 16/12/2026. Uma ligação pode usar mais ou menos que isso. Sem mensalidade de servidor, operadora, impostos, reconhecimento ou modelo de diálogo nesta conta.

| Serviço | Voz brasileira para teste | US$ por milhão | US$ por mil |
|---|---|---:|---:|
| Google WaveNet | pt-BR-Wavenet-A ou C | 4 | 0,004 |
| Google Neural2 | pt-BR-Neural2-A ou C | 16 | 0,016 |
| Amazon Polly Neural | Camila ou Vitória | 16 | 0,016 |
| Google Chirp 3 HD | pt-BR-Chirp3-HD-Zephyr | 30 | 0,030 |

O Google lista franquias mensais de 4 milhões para WaveNet e 1 milhão para Neural2 e Chirp 3 HD, com faturamento habilitado. Nenhuma conta de cobrança foi configurada. Fontes oficiais de [valores do Google](https://cloud.google.com/text-to-speech/pricing), [vozes do Google](https://docs.cloud.google.com/text-to-speech/docs/list-voices-and-types), [valores da AWS](https://aws.amazon.com/pt/polly/pricing/) e [vozes da AWS](https://docs.aws.amazon.com/pt_br/polly/latest/dg/neural-voices.html).
