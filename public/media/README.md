# Banco de mídia

Imagens e vídeos do projeto (artes de divulgação, aberturas, capas).

- `imagens/`: arte em `.webp`. Guarde o original e, quando for usada no jogo, uma versão menor (`-960`) para celular.
- `videos/`: vídeos em `.mp4` (H.264) ou `.webm`.

| Arquivo | Uso |
| --- | --- |
| `imagens/abertura-guardioes.webp` | Arte da abertura "Guardiões da Palavra" (1672×941) |
| `imagens/abertura-guardioes-960.webp` | Mesma arte reduzida (960 px) |
| `imagens/abertura/*.webp` | Camadas recortadas da arte para a abertura animada: `base` (cenário sem personagens), personagens, animais, pombas e o letreiro. Posições em `src/intro/layers.ts` |

Só as camadas da abertura entram no cache offline; o resto do banco é baixado apenas quando usado.
