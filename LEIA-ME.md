# Coda para iPhone (web app instalável) — versão 0.1.0, fase 1

Abre no Safari e vai para a Tela de Início (Compartilhar → Adicionar à Tela de Início). Fala direto com o Plex,
sem servidor no meio: entra com a conta do Plex (PIN), escolhe o servidor (rede de casa primeiro, depois fora de
casa, por último o relay do Plex) e lê a biblioteca de música.

## O que tem (fase 1)
- Biblioteca: grade de 3 capas por linha **ou** cover flow vertical (botão no alto); girando o celular, cover flow clássico.
- Ordem: Artista (A–Z), Álbum (A–Z), Adicionados recentemente, Ano de lançamento, Mais ouvidos, Aleatório. Índice de letras na grade.
- Página do álbum (toque na capa da grade) e verso com as faixas (toque na capa do meio do cover flow).
- Minibarra, Tocando agora (capa desfocada + degradê da cor do álbum), fila (A seguir), aleatório, repetir, AirPlay.
- Toque longo numa capa ou faixa: Tocar, Tocar a seguir, Pôr no fim da fila.
- Toca em segundo plano, com controles na tela de bloqueio (Media Session). Conta no histórico do Plex (como a TV).
- Cor de cada capa pela mesma conta da TV (`CoverColors`, portada em `js/cores.js`); logotipo gira na cor do álbum.
- Modo demonstração (álbuns e capas inventados, sem áudio) para ver sem o Plex.

## Arquivos
- `index.html`, `css/coda.css`, `manifest.webmanifest`, `sw.js` (guarda o app para abrir rápido e sem internet)
- `js/app.js` (telas), `plex.js`, `player.js`, `flow.js` (cover flow, medidas da TV), `grade.js`, `cores.js`, `marca.js`, `store.js`, `demo.js`
- `fonts/` (Figtree, OFL), `icons/` (ícone com o símbolo)

## Publicar / atualizar
Precisa de um endereço https (ex.: GitHub Pages). A cada mudança: subir `VERSAO` em `sw.js` e `VERSION` em `js/plex.js`.
