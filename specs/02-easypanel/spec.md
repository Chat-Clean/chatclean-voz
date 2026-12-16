# Teste privado na VPS da ChatClean

1. Dado o projeto cashclean no Easypanel, quando o painel estiver acessível, confirmar a capacidade disponível e criar apenas chatclean-voz-teste. Não alterar iachatclean nem outros serviços.
2. Dado o ZIP de implantação, ao extrair, o Dockerfile deve estar na raiz. Sem mídia pessoal, segredos, documentos internos, Compose do desktop ou dados de produção.
3. Dada a imagem de homologação, ao iniciar, testar uma conversa fictícia, as seis vozes, reconhecimento, alteração de data e a nota. O resultado deve aparecer no log, sem conteúdo falado. A aplicação não pode sinalizar sucesso no teste se faltarem áudio, troca de data, reserva ou nota.
4. Dada a rede da VPS, o ensaio inicial deve ser interno ao contêiner, sem porta publicada nem acesso externo à interface. O teste local do Felix segue disponível pelo Compose.
