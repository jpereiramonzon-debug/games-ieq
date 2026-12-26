# Modo Dupla (multiplayer online) — desenho técnico

## Objetivo
Dois celulares jogam juntos capítulos da história de Davi: **Davi** (quem cria a sala) e **Jônatas** (quem entra).

## Conexão
- **WebRTC direto entre os aparelhos** (PeerJS). O servidor público do PeerJS só apresenta os dois (sinalização);
  o jogo trafega direto entre os celulares. STUN do Google para atravessar roteadores.
- Sala = código de 5 letras (sem letras confusas: sem O/0, I/1). O id PeerJS do anfitrião é `jogosieq-davi-<CÓDIGO>`.
- Convite: link `…/?sala=CÓDIGO` (botão de compartilhar) ou digitar o código.
- **TURN (para o 4G):** em redes móveis com NAT simétrico a conexão direta falha; um servidor TURN retransmite o jogo.
  Configurado por variáveis de ambiente no build (Vercel → Settings → Environment Variables), lidas em `src/net/room.ts`:
  - `VITE_TURN_API`: URL que devolve a lista de ICE servers em JSON (ex.: Metered,
    `https://<app>.metered.live/api/v1/turn/credentials?apiKey=<chave>`), pedida ao abrir a sala;
  - ou credenciais fixas: `VITE_TURN_URLS` (lista separada por vírgula), `VITE_TURN_USER`, `VITE_TURN_PASS`.
  Sem nada configurado o jogo usa só STUN (como antes) e mostra a dica de usar Wi‑Fi.
  Testado com um coturn local e `iceTransportPolicy: 'relay'` (só retransmissão) em dois navegadores.
- Testes: `window.__peerConfig` aponta para um servidor PeerJS local.

## Protocolo (versão 1, mensagens JSON)
| Mensagem | De | Conteúdo |
|---|---|---|
| `hello {v}` | Jônatas | versão do protocolo; versões diferentes são recusadas |
| `welcome {v}` | Davi | aceita a entrada |
| `ping {at}` / `pong {at}` | ambos | latência (a cada 1,5 s); 5 s sem nada = conexão perdida; ao fechar a página o aparelho envia `bye` |
| `menu {chapter, diff}` | Davi | capítulo escolhido |
| `ready {phase}` | ambos | terminou de ler a conversa; o jogo começa quando os dois estão prontos |
| `start {chapter, seed, diff}` | Davi | começa o desafio; a semente garante o mesmo sorteio nos dois aparelhos |
| `g {…}` | ambos | mensagens do jogo (abaixo) |
| `end {stars}` | Davi | resultado |
| `bye` | ambos | saiu da sala |

## Autoridade
- Cada aparelho controla **o próprio herói** (resposta imediata ao toque) e envia posição/animação ~20×/s;
  o parceiro aparece interpolado (≈100 ms de atraso, suave mesmo com rede irregular).
- **Davi (anfitrião) decide o mundo compartilhado**: itens pegos, chaves, portas, checkpoints, vitória e placar.
  Jônatas pede (“peguei a chave”), Davi confirma e envia o estado; se os dois pegam ao mesmo tempo, vale o primeiro.
- Placas de pressão e portões derivam das posições dos dois heróis (mesma regra nos dois aparelhos).
- Guardas andam por uma rota fixa no tempo, igual nos dois aparelhos (não precisam de rede).

## Jogos em dupla
1. **A aliança** (1 Sm 18:1-4) — fase de plataforma em dupla: segurar placas para o outro passar, subir nos ombros do parceiro, chaves compartilhadas.
2. **Contra os filisteus** (1 Sm 18:30) — defesa: Davi (funda) protege a esquerda, Jônatas (arco) a direita. Davi simula os inimigos; Jônatas envia os disparos.
3. **Os sinais das flechas** (1 Sm 20) — comunicação: só Jônatas sabe a intenção de Saul e atira a flecha; só Davi decide ficar ou fugir.
4. **O encontro em Horesa** (1 Sm 23:16-18) — segunda fase de plataforma em dupla, no deserto.

## Arquivos
- `src/net/room.ts` — sala, protocolo, ping, estados de conexão.
- `src/games/david/coop/*` — sala/convite, fluxo dos capítulos e os quatro jogos.

# Arena: luta online

- Sala própria da Arena: id PeerJS `jogosieq-arena-<CÓDIGO>` (não se mistura com as salas de Davi). Convite: `…/?luta=CÓDIGO`.
- O online tem elenco próprio: 16 lutadores genéricos com nomes comuns (`src/games/arena/roster.ts`, seis mulheres e dez homens), sem lado;
  os personagens bíblicos e a regra do bem contra o mal ficam no torneio. Qualquer um luta contra qualquer um (até o mesmo personagem).
- Quem cria a sala é o **P1** (lado A), quem entra é o **P2** (lado B). Os dois escolhem na mesma grade de retratos,
  vendo o cursor do outro ao vivo; o anfitrião sorteia o cenário quando os dois tocam em Pronto.
- Sala (mensagens): o anfitrião guarda o estado e envia inteiro em `lobby {pa, pb, ra, rb, n, st}` (escolhas, prontos, número da luta, cenário; `n = 0` é a escolha).
  O convidado envia `pick {id}`, `ready {on}` e `again` (revanche).
- Luta: o anfitrião roda o motor (`Fight` com `pvp`, sem IA e sem bônus de dificuldade) e envia `s` (fotografia do estado) até 30×/s, só quando a fila de envio está vazia (sem acumular atraso);
  o convidado envia `in {h, e}` (botões segurados e toques novos) quando mudam, e um sinal a cada 120 ms.
- O convidado reproduz as fotografias ~70 ms atrasado, interpolando as posições; faíscas, anéis, textos e sons viajam uma vez, quando aparecem.
  Posições são convertidas para a largura da tela de cada aparelho.
- Versão das mensagens da luta: `ARENA_V` em `net.ts` (aparelhos com versões diferentes recebem o aviso para atualizar).
- Arquivos: `src/games/arena/net.ts` (entrada, fotografia, reprodução) e `src/games/arena/Online.tsx` (sala).
