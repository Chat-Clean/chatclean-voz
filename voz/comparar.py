from motor import falar
import time, base64
from pathlib import Path
for voz in ['Dora','F4','F2','F1','F5']:
    for i, fala in enumerate(['Oi, tudo bem? Aqui é a Lia, assistente virtual da ChatClean. Posso falar um minutinho?',
        'Ah, entendi. E hoje, quem responde o WhatsApp aí na loja? É você ou tem mais alguém?',
        'Claro, sem problema. Então ficou pra quinta-feira, às dez e meia da manhã. É isso mesmo?']):
        t=time.monotonic()
        try:
            d=falar(fala,voz,1.0)
            Path('/saida/'+voz+'-'+str(i)+'.wav').write_bytes(base64.b64decode(d['wav']))
            print(voz,i,d['segundos'],round(time.monotonic()-t,2),flush=True)
        except Exception:
            import traceback
            traceback.print_exc()
            break
