# Banco de mídia

Imagens e vídeos do projeto (artes de divulgação, aberturas, capas).

- `imagens/`: arte em `.webp`. Guarde o original e, quando for usada no jogo, uma versão menor (`-960`) para celular.
- `videos/`: vídeos em `.mp4` (H.264) ou `.webm`.

| Arquivo | Uso |
| --- | --- |
| `imagens/abertura-guardioes.webp` | Arte da abertura "Guardiões da Palavra" (1672×941) |
| `imagens/abertura-guardioes-960.webp` | Mesma arte reduzida (960 px) |
| `imagens/abertura-final.webp` | Último quadro do vídeo de abertura: fundo desfocado e imagem usada quando o vídeo não toca (offline) |
| `imagens/titulo-loop.webp` | Primeiro quadro do vídeo do título em loop (imagem usada quando ele não toca) |
| `videos/guardioes-abertura-v6.mp4` | Vídeo original da abertura (1920×1080, 10 s, sem áudio) |
| `videos/abertura-{1080,720}.mp4` e `.webm` | O mesmo vídeo preparado para a web (telas grandes / celulares). Os botões JOGAR e OPÇÕES aparecem aos 7 s |
| `videos/guardioes-titulo-loop.mp4` | Vídeo original do título em loop (1920×1080, 8,5 s, sem áudio): toca depois da abertura até o jogador tocar na tela |
| `videos/titulo-loop-{1080,720}.mp4` e `.webm` | O mesmo vídeo preparado para a web |
| `guardiao/*.webp` | As 24 poses do Guardião (jogo Guardião da Palavra), recortadas das folhas de personagem com fundo transparente |
| `imagens/abertura/*.webp` | Camadas recortadas da arte (usadas na abertura anterior, guardadas no banco): `base` (cenário sem personagens), personagens, animais, pombas e o letreiro. |

Só o quadro final da abertura entra no cache offline; o resto do banco é baixado apenas quando usado.
