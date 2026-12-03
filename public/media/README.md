# Banco de mídia

Imagens e vídeos do projeto (artes de divulgação, aberturas, capas).

- `imagens/`: arte em `.webp`. Guarde o original e, quando for usada no jogo, uma versão menor (`-960`) para celular.
- `videos/`: vídeos em `.mp4` (H.264) ou `.webm`.

| Arquivo | Uso |
| --- | --- |
| `imagens/abertura-guardioes.webp` | Arte da abertura "Guardiões da Palavra" (1672×941) |
| `imagens/abertura-guardioes-960.webp` | Mesma arte reduzida (960 px) |
| `imagens/abertura-final.webp` | Último quadro do vídeo de abertura: fundo desfocado e imagem usada quando o vídeo não toca (offline) |
| `imagens/abertura-silhueta.webp` | Primeira tela da abertura: título e personagens em silhueta (quadro de 7,8 s do vídeo, recortado) antes de as cores acenderem |
| `videos/guardioes-abertura-v6.mp4` | Vídeo original da abertura (1920×1080, 10 s, sem áudio) |
| `videos/abertura-{1080,720}.mp4` e `.webm` | O mesmo vídeo preparado para a web (telas grandes / celulares). Os botões JOGAR e OPÇÕES aparecem aos 7 s |
| `imagens/abertura/*.webp` | Camadas recortadas da arte (usadas na abertura anterior, guardadas no banco): `base` (cenário sem personagens), personagens, animais, pombas e o letreiro. |

Só o quadro final da abertura entra no cache offline; o resto do banco é baixado apenas quando usado.
