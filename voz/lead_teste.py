"""Lead inventado para o teste de integração. Não usa microfone nem vídeo."""
from motor import falar
import base64
from pathlib import Path
for n, texto in enumerate(['Pode falar, sim.', 'A demora pra responder.', 'Mas quanto custa?', 'Dez e meia da manhã.', 'Na verdade, pode ser no dia seguinte?', 'Sim, pode confirmar.']):
    data=falar(texto,'M3',1.0)
    Path(f'/saida/lead-{n}.wav').write_bytes(base64.b64decode(data['wav']))
