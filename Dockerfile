FROM node:24-bookworm-slim AS node
# SDK da ElevenLabs para o navegador, montado no build (não fica no repositório).
FROM node:24-bookworm-slim AS sdk
WORKDIR /sdk
RUN npm init -y >/dev/null && npm install --no-audit --no-fund @elevenlabs/client@1.43.0 esbuild@0.28.2 \
 && printf "export {Conversation} from '@elevenlabs/client'\n" > entrada.mjs \
 && npx esbuild entrada.mjs --bundle --format=esm --minify --outfile=out/elevenlabs.js \
 && mkdir -p out/elevenlabs \
 && cp node_modules/@elevenlabs/client/worklets/rawAudioProcessor.js out/elevenlabs/raw-audio-processor.js \
 && cp node_modules/@elevenlabs/client/worklets/audioConcatProcessor.js out/elevenlabs/audio-concat-processor.js \
 && cp node_modules/@elevenlabs/client/LICENSE out/elevenlabs/LICENSE
FROM python:3.12-slim-bookworm AS modelos
ENV PIP_DISABLE_PIP_VERSION_CHECK=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 libsndfile1 ca-certificates && rm -rf /var/lib/apt/lists/*
COPY voz/requirements.txt voz/
RUN pip install --no-cache-dir -r voz/requirements.txt
COPY voz/modelos.py voz/
RUN python voz/modelos.py
FROM modelos AS falas
COPY --from=node /usr/local/bin/node /usr/local/bin/node
ENV PORT=3187 HOST=0.0.0.0 HOME=/tmp HF_HUB_OFFLINE=1 OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=1
COPY voz/motor.py voz/
COPY src/sdr/ src/sdr/
COPY src/audio.js src/agenda.js src/conversa.js src/preparar.js src/
RUN node src/preparar.js
FROM falas AS piloto
COPY voz/ voz/
COPY src/ src/
COPY public/ public/
COPY --from=sdk /sdk/out/ public/vendor/
COPY test/ test/
COPY package.json ./
USER 10001:10001
RUN node --test
EXPOSE 3187
HEALTHCHECK --interval=20s --timeout=5s --start-period=60s CMD ["node","-e","fetch('http://127.0.0.1:3187/health').then(r=>{if(!r.ok)process.exit(1)})"]
CMD ["node","src/server.js"]

# O Easypanel usa a última etapa. A aplicação de desktop continua em "piloto".
FROM piloto AS easypanel
COPY qa/verificar.js qa/
ENV VOZ_ENSAIO_VPS=1 HOST=127.0.0.1
HEALTHCHECK --interval=20s --timeout=5s --start-period=240s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:3187/health').then(async r=>{if(!r.ok||(await r.json()).ensaio!=='aprovado')process.exit(1)})"]

# Interface web no Easypanel (última etapa = a que o painel constrói).
# Senha em VOZ_SENHA (sem ela, uma senha aleatória sai no log); o domínio com HTTPS do painel libera o microfone no navegador.
FROM piloto AS web
ENV VOZ_PUBLICO=1 HOST=0.0.0.0 PORT=3187
