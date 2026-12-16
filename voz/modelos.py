"""Baixa apenas pesos e dados públicos no build. Não executa código de repositórios de modelos."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen
import time
import shutil

base = Path('/opt/modelos')
repos = {
    'supertonic3': ('https://huggingface.co/Supertone/supertonic-3/resolve/3cadd1ee6394adea1bd021217a0e650ede09a323/',
        ['LICENSE', 'config.json', 'onnx/duration_predictor.onnx', 'onnx/text_encoder.onnx', 'onnx/tts.json',
         'onnx/unicode_indexer.json', 'onnx/vector_estimator.onnx', 'onnx/vocoder.onnx']
        + ['voice_styles/' + t + str(i) + '.json' for t in ['F','M'] for i in range(1,6)]),
    'kokoro': ('https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/',
        ['kokoro-v1.0.onnx','voices-v1.0.bin']),
    'whisper': ('https://huggingface.co/Systran/faster-whisper-base/resolve/ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66/',
        ['config.json', 'model.bin', 'tokenizer.json', 'vocabulary.txt'])
}
def baixar(tarefa):
    nome, arq = tarefa
    alvo = base / nome / arq
    alvo.parent.mkdir(parents=True, exist_ok=True)
    for tentativa in range(4):
        try:
            with urlopen(repos[nome][0]+arq, timeout=120) as res, alvo.open('wb') as f:
                shutil.copyfileobj(res, f)
                if res.headers.get('Content-Length') and int(res.headers['Content-Length']) != f.tell():
                    raise IOError('download incompleto')
            print(nome, arq, alvo.stat().st_size, flush=True)
            return
        except Exception as erro:
            print(arq, type(erro).__name__, flush=True)
            if tentativa == 3: raise
            time.sleep(2**tentativa)
with ThreadPoolExecutor(4) as pool:
    list(pool.map(baixar, [(n,a) for n,(_,arqs) in repos.items() for a in arqs]))
