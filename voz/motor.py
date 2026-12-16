"""Canal privado com o Node. Uma solicitação por linha, sem gravações em disco."""
import base64
from contextlib import redirect_stdout
from functools import lru_cache
import io
import json
import re
import sys
import time
import numpy as np
import soundfile as sf

@lru_cache
def supertonic():
    from supertonic import TTS
    return TTS(model_dir='/opt/modelos/supertonic3', auto_download=False, intra_op_num_threads=3, inter_op_num_threads=1)

@lru_cache
def kokoro():
    from kokoro_onnx import Kokoro
    import onnxruntime as ort
    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    options.inter_op_num_threads = 1
    sess = ort.InferenceSession('/opt/modelos/kokoro/kokoro-v1.0.onnx', sess_options=options, providers=['CPUExecutionProvider'])
    return Kokoro.from_session(sess, '/opt/modelos/kokoro/voices-v1.0.bin')

@lru_cache
def ouvido():
    from faster_whisper import WhisperModel
    return WhisperModel('/opt/modelos/whisper', device='cpu', compute_type='int8', cpu_threads=3, local_files_only=True)

def falar(texto, voz, velocidade=1.0):
    texto = texto.replace('ChatClean', 'Chét Clin' if voz != 'Dora' else 'Tchéti Clín').replace('WhatsApp', 'Uatsáp').replace('Instagram','Instagrã')
    if voz == 'Dora':
        audio, hz = kokoro().create(texto, voice='pf_dora', speed=velocidade, lang='pt-br')
    else:
        tts = supertonic()
        audio, _ = tts.synthesize(text=texto, voice_style=tts.get_voice_style(voice_name=voz), lang='pt',
                                  speed=velocidade, total_steps=8, silence_duration=.22)
        hz = tts.sample_rate
    audio = np.asarray(audio).flatten()
    sinal = np.flatnonzero(np.abs(audio) > .009)
    if not sinal.size:
        raise ValueError('sem áudio')
    audio = audio[max(0, sinal[0]-int(.065*hz)):sinal[-1]+int(.125*hz)]
    audio *= min(3, .91 / max(.01, np.max(np.abs(audio))))
    dest = io.BytesIO()
    sf.write(dest, audio, hz, format='WAV', subtype='PCM_16')
    return {'wav':base64.b64encode(dest.getvalue()).decode(), 'segundos':round(len(audio)/hz,2)}

def escutar(pcm):
    audio = np.frombuffer(base64.b64decode(pcm, validate=True), dtype='<i2').astype('float32') / 32768
    if not 3200 <= len(audio) <= 320000 or np.max(np.abs(audio)) < .015:
        return {'texto':''}
    partes, _ = ouvido().transcribe(audio, language='pt', beam_size=3, condition_on_previous_text=False,
        temperature=0, without_timestamps=True, initial_prompt='Conversa sobre atendimento pelo WhatsApp e horários de reunião.')
    return {'texto': ' '.join(p.text.strip() for p in partes if p.no_speech_prob < .72 and p.avg_logprob > -1.2)[:400]}

def processar(item):
    if 'pcm' in item:
        return escutar(item['pcm'])
    if not re.fullmatch('F[1-5]|Dora', item['voz']):
        raise ValueError('voz')
    return falar(item['texto'], item['voz'], item.get('velocidade', 1.0))

if __name__ == '__main__':
    for linha in sys.stdin:
        inicio = time.monotonic()
        try:
            with redirect_stdout(sys.stderr):
                saida = processar(json.loads(linha))
        except Exception as erro:
            saida = {'erro':type(erro).__name__}
            if '--diagnostico' in sys.argv:
                import traceback
                traceback.print_exc()
        saida['ms'] = round((time.monotonic()-inicio)*1000)
        print(json.dumps(saida), flush=True)
