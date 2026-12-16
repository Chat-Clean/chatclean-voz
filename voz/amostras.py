"""Amostras de laboratório. Só frases fixas inventadas para o teste."""
from motor import falar
import time
import base64
from pathlib import Path
frase = 'Oi, tudo bem? Aqui é a Lia, assistente virtual da ChatClean. Posso te fazer uma pergunta rápida?'
for v in ['F1','F2','F3','F4','F5','Dora']:
    t = time.monotonic()
    try:
        dado = falar(frase, v, 1.04)
        Path('/saida/'+v+'.wav').write_bytes(base64.b64decode(dado['wav']))
        print(v, dado['segundos'], round(time.monotonic()-t, 2), flush=True)
    except Exception:
        import traceback
        traceback.print_exc()
