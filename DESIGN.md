---
name: Norteia MEI
description: "Seu MEI com rumo, sem complicação — painel operacional diário e guia fiscal assistido para o microempreendedor individual."
colors:
  accent: "#6FA8E8"
  accent-hover: "#8DBBF0"
  accent-soft: "#1B2C47"
  accent-light: "#1D4E89"
  primary: "#E8EEF6"
  primary-hover: "#D2DDEB"
  primary-pressed: "#BECCDE"
  primary-ink: "#0E1726"
  primary-light: "#4B5563"
  page: "#0E1726"
  surface: "#142033"
  sunken: "#1A2840"
  line: "#273750"
  ink: "#E8EEF6"
  ink-2: "#A9B7CA"
  ink-3: "#8795AA"
  page-light: "#F3F5F8"
  surface-light: "#FFFFFF"
  sunken-light: "#E8ECF1"
  line-light: "#E2E7EE"
  ink-light: "#1F2D3D"
  pos: "#3DBE8B"
  pos-soft: "#12302A"
  warn: "#E3A63C"
  warn-soft: "#35290F"
  risk: "#F27A72"
  risk-soft: "#3A1B1D"
typography:
  display:
    fontFamily: '"IBM Plex Sans", system-ui, Segoe UI, sans-serif'
    fontSize: "28px"
    fontWeight: 600
    lineHeight: "34px"
    fontFeature: "'tnum' 1"
  headline:
    fontFamily: '"IBM Plex Sans", system-ui, Segoe UI, sans-serif'
    fontSize: "28px"
    fontWeight: 600
    lineHeight: "34px"
  title:
    fontFamily: '"IBM Plex Sans", system-ui, Segoe UI, sans-serif'
    fontSize: "16px"
    fontWeight: 600
    lineHeight: "22px"
  body:
    fontFamily: '"IBM Plex Sans", system-ui, Segoe UI, sans-serif'
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
  label:
    fontFamily: '"IBM Plex Sans", system-ui, Segoe UI, sans-serif'
    fontSize: "12px"
    fontWeight: 500
    lineHeight: "16px"
    letterSpacing: "0.04em"
rounded:
  ctl: "10px"
  card: "16px"
  dock: "28px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.ctl}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.ctl}"
    padding: "0 16px"
    height: "40px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.body}"
    rounded: "{rounded.ctl}"
    padding: "0 12px"
    height: "40px"
  button-danger:
    backgroundColor: "{colors.risk}"
    textColor: "#FFFFFF"
    typography: "{typography.body}"
    rounded: "{rounded.ctl}"
    padding: "0 16px"
    height: "40px"
  input-default:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.ctl}"
    padding: "0 12px"
    height: "44px"
  card-surface:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "24px"
  chip-pos:
    backgroundColor: "{colors.pos-soft}"
    textColor: "{colors.pos}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  chip-warn:
    backgroundColor: "{colors.warn-soft}"
    textColor: "{colors.warn}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  chip-risk:
    backgroundColor: "{colors.risk-soft}"
    textColor: "{colors.risk}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
---

# Design System: Norteia MEI

## Overview

**Creative North Star: "A Bússola de Comando Calmo" (The Calm Command Compass)**

O Norteia MEI foi desenhado como um painel de navegação náutico moderno: sereno, preciso e tátil. Ele transforma a rotina comercial (vendas, recibos, precificação e clientes) e as obrigações fiscais do microempreendedor (DAS, DASN-SIMEI e limite anual) em instrumentos de leitura imediata. O sistema inicia por padrão no modo escuro sobre superfícies azul-marinho profundas (`#0E1726` e `#142033`), reduzindo a fadiga visual no uso mobile noturno ou entre atendimentos, e oferece um modo claro em papel frio (`#F3F5F8` e `#FFFFFF`) com o mesmo rigor estrutural.

A densidade é equilibrada para priorizar decisões rápidas: cada tela destaca o indicador principal no topo e organiza ações recorrentes a um toque de distância, sem jargão contábil e sem bloqueios punitivos. O sistema rejeita explicitamente duas anti-referências visuais: a estética poluída de planilhas bancárias/ERPs corporativos e a aparência rígida, cinzenta e datada de portais governamentais.

**Key Characteristics:**
- Paleta náutica dual-theme com modo escuro padrão (`#0E1726`) e modo claro em papel frio (`#F3F5F8`), movida por variáveis CSS RGB com suporte a alfa.
- Tipografia humanista técnica em família única (`IBM Plex Sans`) com disciplina estrita de algarismos tabulares (`.num`) para valores monetários, CNPJs e percentuais.
- Elevação por camadas tonais, borda especular de `1px` e brilho interno superior, reservando o vidro fosco (`backdrop-filter: blur(20px)`) exclusivamente para navegação flutuante, cabeçalho fixo, modais e gavetas.
- Sinalização semântica em tríade (Esmeralda, Âmbar e Coral) que nunca depende apenas da cor: todo chip ou banner combina fundo suave + texto de alto contraste + ícone descritivo.
- Arquitetura responsiva orientada a tarefas rápidas (PWA): pílula de navegação adaptativa no desktop e barra inferior com botão central `+` no mobile.

## Colors

A paleta combina a profundidade de um convés noturno com sinais luminosos de instrumentação naval, mantendo equivalência semântica exata entre o modo escuro (padrão) e o modo claro.

### Primary
- **Azul Farol** (`#6FA8E8` no escuro / `#1D4E89` no claro): Cor de destaque e orientação interativa. Utilizada em links de ação, estados ativos de abas, anéis de foco (`--focus-ring`), ícones em destaque (`.icon-tile` sobre `#1B2C47`) e no halo luminoso de cartões interativos (`--card-glow`).
- **Alabastro de Comando / Grafite de Comando** (`#E8EEF6` com texto `#0E1726` no escuro / `#4B5563` com texto `#FFFFFF` no claro): Par cromático dedicado aos botões de ação primária (`.btn-primary`), garantindo contraste imediato contra as superfícies sem saturar a tela de azul.

### Secondary
- **Verde Esmeralda de Sinal** (`#3DBE8B` sobre `#12302A` no escuro / `#1B7F5C` sobre `#E6F4EE` no claro): Indica saúde fiscal, guia DAS paga, receita recebida, sincronização ativa no navegador e faturamento dentro da zona segura do limite anual.
- **Âmbar de Atenção** (`#E3A63C` sobre `#35290F` no escuro / `#B26A00` sobre `#FFF3DC` no claro): Sinaliza guias DAS em aberto próximas do vencimento, serviços aguardando aprovação e faturamento na zona de atenção (acima de 80% do teto anual).

### Tertiary
- **Coral de Alerta** (`#F27A72` sobre `#3A1B1D` no escuro / `#B3261E` sobre `#FCE9E7` no claro): Reservado para guias DAS vencidas, risco de desenquadramento do teto anual, erros de validação em formulários e ações destrutivas (`.btn-danger`).

### Neutral
- **Azul-Marinho Profundo / Papel Frio** (`#0E1726` no escuro / `#F3F5F8` no claro): Plano de fundo base da página (`--page`).
- **Ardósia de Convés / Superfície Clara** (`#142033` no escuro / `#FFFFFF` no claro): Superfície principal de cartões, tabelas, botões secundários e campos de entrada (`--surface`).
- **Ardósia Submersa / Apoio Frio** (`#1A2840` no escuro / `#E8ECF1` no claro): Superfície rebaixada (`--sunken`) para áreas de apoio, filtros segmentados, skeletons de carregamento e estados hover discretos.
- **Linha Estrutural Naval** (`#273750` no escuro / `#E2E7EE` no claro): Divisores internos de listas, cabeçalhos de gavetas e grades (`--line`).
- **Tinta Alabastro / Tinta Marinho Escuro** (`#E8EEF6` no escuro / `#1F2D3D` no claro): Texto principal de títulos, valores financeiros e leitura primária (`--ink`).
- **Tinta Aço Suave** (`#A9B7CA` no escuro / `#44566B` no claro): Texto secundário, descrições de apoio e itens de navegação em repouso (`--ink-2`).
- **Tinta Legenda** (`#8795AA` no escuro / `#66788C` no claro): Rótulos em caixa-alta (`.label-caps`), placeholders, notas provisórias e metadados (`--ink-3`).

### Named Rules
**The Signal Triad Rule.** As cores semânticas de status (`#3DBE8B`, `#E3A63C`, `#F27A72`) são estritamente reservadas para estados reais de negócio (situação do DAS, termômetro do teto anual, status de recebimento/pagamento e alertas). Nunca as utilize como decoração estética.

**The Dual-Helm Contrast Rule.** Botões primários usam alto contraste acromático/neutro (`#E8EEF6` no modo escuro e `#4B5563` no modo claro) enquanto o Azul Farol (`#6FA8E8` / `#1D4E89`) governa a navegação, links e foco. Isso impede que telas com múltiplos cartões e status fiquem visualmente sobrecarregadas.

**The Soft-Fill Status Rule.** Nenhum selo ou banner de status usa fundo sólido saturado: todo indicador combina superfície suave (`--pos-soft`, `--warn-soft`, `--risk-soft`, `--accent-soft`), texto na cor forte correspondente e um ícone vetorial de `14px` a `20px`.

## Typography

**Display Font:** `IBM Plex Sans` (com fallback para `system-ui, Segoe UI, sans-serif`)
**Body Font:** `IBM Plex Sans` (pesos `400`, `500` e `600`)
**Label/Mono Font:** `IBM Plex Sans` com `font-variant-numeric: tabular-nums` (`.num`)

**Character:** Uma tipografia neo-grotesca de engenharia que equilibra clareza técnica nos números com acolhimento humano nos textos explicativos. A ausência de uma segunda fonte decorativa mantém a leitura rápida e uniforme tanto em tabelas financeiras quanto em guias passo a passo.

### Hierarchy
- **Display / Stat** (`600`, `28px`, `line-height: 34px`, `.num`): Valores financeiros protagonistas (faturamento acumulado no ano, resultado do mês, valor do DAS e preço sugerido no Preço Certo).
- **Headline / Page** (`600`, `28px`, `line-height: 34px`): Títulos principais no topo de cada módulo (`Visão Geral`, `Central do DAS`, `Recibos`).
- **Title / Card** (`600`, `16px`, `line-height: 22px`): Títulos de cartões, cabeçalhos de modais/gavetas e seções internas.
- **Body** (`400` e `500`, `14px`, `line-height: 20px`): Texto padrão da interface, rótulos de campos, botões, tabelas e orientações (com largura confortável de leitura de `60–72ch` em blocos explicativos).
- **Label / Aux** (`400` e `500`, `12px`, `line-height: 16px`, `letter-spacing: 0.04em` quando `.label-caps`): Metadados, legendas auxiliares, selos de status e cabeçalhos de indicadores.

### Named Rules
**The Tabular Currency Rule.** Todo valor em reais (`R$`), CNPJ (`00.000.000/0001-00`), data numérica ou percentual deve receber a classe `.num` (`font-variant-numeric: tabular-nums`), enquanto o texto corrido mantém algarismos proporcionais (`'tnum' 0`).

**The Plain-Language Hierarchy Rule.** Nenhum título de cartão ou rótulo depende apenas de siglas fiscais (`DAS`, `DASN-SIMEI`, `NFS-e`); o título apresenta o termo claro ou é imediatamente acompanhado de subtítulo em `text-aux` (`12px`) explicando seu significado prático.

## Layout

O layout segue um quadro centralizado (`max-w-7xl` / `80rem`) com padding horizontal de `12px` no mobile (`px-3`) e `24px` a partir de `640px` (`sm:px-6`). As páginas internas utilizam grades responsivas de 12 colunas (`grid-cols-1 md:grid-cols-12 gap-6`), combinando painéis principais de 8 colunas (`md:col-span-8`) com painéis laterais de apoio de 4 colunas (`md:col-span-4`) ou faixas de 4 indicadores (`sm:grid-cols-2 xl:grid-cols-4 gap-6`).

Os pontos de quebra estruturais combinam padrões do Tailwind e regras customizadas de navegação:
- **Mobile (`< 768px`):** Coluna única, espaçamento vertical `space-y-6`, cabeçalho compacto, barra de navegação inferior fixa com 4 destinos + botão central `+` elevado e gaveta `Mais`.
- **Tablet (`md: 768px` a `1023px`):** Grades de 2 a 12 colunas ativadas, mantendo a navegação inferior para alcance de polegar.
- **Desktop (`lg: 1024px+`):** Pílula de navegação centralizada no cabeçalho com até 6 abas principais (`Visão Geral`, `Preço Certo`, `Faturamento & DAS`, `Recibos`, `Clientes`, `Despesas`) + menu `Orientação`. Quando a janela reduz abaixo de `1060px`, `940px` e `820px`, as abas `Despesas`, `Clientes` e `Recibos` migram progressivamente para o submenu `Orientação` para nunca quebrar linha.
- **Wide Desktop (`xl: 1200px+`):** Exibe a doca vertical flutuante de ações rápidas (`aside`) colada à esquerda do container de conteúdo (`sticky top-[calc(50vh-156px)]`).

## Elevation & Depth

O sistema constrói profundidade por meio de **camadas tonais com borda especular e vidro restrito**. Em repouso, os cartões (`.card`) destacam-se do fundo da página pela diferença tonal (`#142033` sobre `#0E1726` no escuro; `#FFFFFF` sobre `#F3F5F8` no claro), contornados por um filet translúcido de `1px` (`--card-border`) e um brilho interno superior de `1px` (`--card-highlight`) que simula luz zenital suave.

### Shadow Vocabulary
- **Card Rest** (`box-shadow: inset 0 1px 0 rgba(232, 238, 246, 0.07), 0 1px 2px rgba(0, 0, 0, 0.18)` no escuro / `inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 1px 2px rgba(31, 45, 61, 0.04)` no claro): Elevação padrão de todos os cartões e controles de superfície.
- **Card Interactive Glow** (`box-shadow: inset 0 1px 0 rgba(232, 238, 246, 0.07), 0 0 0 1px rgba(111, 168, 232, 0.22), 0 0 12px rgba(111, 168, 232, 0.13)` no escuro / `0 0 0 1px rgba(29, 78, 137, 0.10), 0 4px 14px rgba(29, 78, 137, 0.08)` no claro): Halo luminoso aplicado em `.card-hover:hover`, `.btn-secondary:hover` e `:focus-within`.
- **Frosted Glass Overlay** (`background: var(--glass-bg); backdrop-filter: blur(20px) saturate(1.25)` + `shadow-xl` / `shadow-2xl`): Camada translúcida para elementos flutuantes sobre o fluxo da página.

### Named Rules
**The Restricted Glass Rule.** A classe `.glass` (`backdrop-filter: blur(20px) saturate(1.25)`) é exclusiva do cabeçalho fixo ao rolar, da pílula de navegação, de menus suspensos, de modais e de gavetas laterais. Nunca aplique `backdrop-filter` em cartões comuns do corpo da página.

**The Specular Rim Rule.** Toda superfície elevada combina borda externa de `1px` (`--card-border`) com `inset 0 1px 0` (`--card-highlight`), preservando definição nítida no modo escuro sem depender de sombras pretas pesadas.

## Shapes

A linguagem de formas utiliza três famílias de curvatura com papéis funcionais distintos:
- **Controles e Campos (`10px` / `rounded-ctl`):** Botões, inputs, selects, itens de menu, anéis de foco de teclado e blocos de ícone (`.icon-tile` de `32x32px`). Transmite precisão técnica e encaixe modular.
- **Cartões, Banners e Modais (`16px` / `rounded-card`):** Contêineres de conteúdo, alertas contextuais e janelas modais. Suaviza blocos densos de informação.
- **Navegação e Status (`9999px` / `rounded-full` e `28px` na doca lateral):** A pílula superior de navegação, os seletores de abas internas, o avatar circular e os `StatusChip` usam formato de cápsula completa, distinguindo imediatamente controles de navegação/status dos botões de ação (`10px`).
- **Bordas Tracejadas (`.btn-dashed`):** Áreas de upload (XML, PDF, OFX, CSV) e ações secundárias de adição rápida usam borda tracejada de `1px` (`border: 1px dashed rgb(var(--ink-3) / 0.5)`) que se ilumina em Azul Farol no hover.

## Components

Os componentes são **táteis, confiáveis e sem atrito**: áreas de toque generosas (`40px` a `44px`), resposta visual rápida (`150ms` com curva `cubic-bezier(0.2, 0, 0, 1)`) e estados de foco sempre visíveis.

### Buttons
- **Shape:** Cantos de `10px` (`rounded-ctl`), altura mínima de `40px` (`32px` na variante `.btn-sm`), padding horizontal de `16px` (`12px` em `.btn-sm` e `.btn-ghost`), tipografia `14px` peso `500`.
- **Primary (`.btn-primary`):** Fundo `primary` (`#E8EEF6` no escuro / `#4B5563` no claro) com texto `primary-ink` (`#0E1726` / `#FFFFFF`). No hover, muda para `primary-hover` e projeta um halo sutil na cor `accent`.
- **Secondary (`.btn-secondary`):** Fundo `surface` (`#142033` / `#FFFFFF`), texto `ink`, borda de `1px` (`--card-border`) e brilho especular superior; recebe `--card-glow` no hover.
- **Ghost / Link / Dashed / Danger:** `.btn-ghost` usa fundo transparente com hover em `sunken/60`; `.btn-link` usa texto `accent` com sublinhado no hover; `.btn-dashed` ocupa largura total com borda tracejada; `.btn-danger` usa fundo `risk` (`#F27A72` / `#B3261E`) com texto branco.

### Chips
- **Style (`StatusChip`):** Cápsula `rounded-full`, padding `2px 10px` (`px-2.5 py-0.5`), fonte `12px` (`text-aux font-medium`), ícone Lucide de `14px` (`w-3.5 h-3.5`) à esquerda do texto.
- **State:** 5 tons semânticos (`pos`, `warn`, `risk`, `info`, `neutral`), sempre pareando fundo suave (`*-soft` ou `sunken`) com texto e ícone na cor semântica principal.

### Cards / Containers
- **Corner Style:** Raio de `16px` (`rounded-card`) com `overflow-hidden`.
- **Background:** `surface` (`#142033` no escuro / `#FFFFFF` no claro), com áreas internas de apoio em `sunken` (`#1A2840` / `#E8ECF1`).
- **Shadow Strategy:** `var(--card-highlight), var(--card-shadow)` em repouso; variante `.card-hover` adiciona `var(--card-glow)` ao passar o mouse ou focar.
- **Border:** `1px solid var(--card-border)`.
- **Internal Padding:** `16px` a `24px` (`p-4` a `p-6`; `p-8` em estados vazios e telas de erro).

### Inputs / Fields
- **Style (`.input` + `Field`):** Raio de `10px` (`rounded-ctl`), altura mínima de `44px`, padding horizontal de `12px`, fundo `surface`, borda `1px solid var(--card-border)` e brilho interno superior. O componente `Field` posiciona o rótulo (`14px font-medium`) acima, tag "Opcional" à direita em `12px text-ink3` e texto de ajuda abaixo.
- **Focus:** Remove o outline padrão e aplica `border-color: rgb(var(--accent) / 0.8)` com anel suave de `3px` (`0 0 0 3px rgb(var(--accent) / 0.16)`).
- **Error / Disabled:** Quando `aria-invalid="true"`, a borda muda para `risk` e exibe mensagem abaixo em `12px text-risk` acompanhada de ícone `AlertCircle`.

### Navigation
- **Desktop Header Pill:** Cápsula centralizada `.glass` (`rounded-full px-2 py-1.5`) com indicador ativo animado via Framer Motion (`layoutId="header-nav-pill"`, fundo `#22324C` com borda `accent/35` no escuro; `#DFE5EC` com borda `#CBD4DF` no claro), contadores em pílula e cascata responsiva para o menu `Orientação`.
- **Desktop Quick-Action Dock:** Barra vertical flutuante `rounded-[28px]` à esquerda no breakpoint `xl`, contendo atalhos diretos para busca, registrar movimentação, novo recibo e assistente.
- **Mobile Bottom Bar + FAB:** Barra inferior `.glass` com 4 abas principais e botão central `+` circular elevado que abre um menu rápido (`Registrar movimentação`, `Novo recibo`, `Assistente`), complementada pela gaveta `Mais` (que inclui o perfil da empresa e instalação do PWA).

### Central DAS & Thermometer Hub (Signature Component)
- **Termômetro do Limite Anual & Central do DAS:** Combina barra de progresso contínua segmentada por zonas fiscais (`< 80%` em Esmeralda `#3DBE8B`, `80–100%` em Âmbar `#E3A63C`, `> 100%` em Coral `#F27A72`), valores monetários em `28px .num`, botão de cópia rápida do CNPJ com feedback instantâneo e navegação interna em pílulas reunindo Guia DAS Mensal, Declaração Anual (DASN), Saúde do MEI, Simulador de Limite e Guias de Auxílio.

## Do's and Don'ts

### Do:
- **Do** aplicar a classe `.num` (`font-variant-numeric: tabular-nums`) em todos os valores em reais (`R$`), CNPJs, datas e percentuais para manter alinhamento vertical perfeito.
- **Do** utilizar sempre tokens semânticos baseados nas variáveis CSS (`bg-surface`, `text-ink`, `border-line`, `text-accent`) para que qualquer tela funcione automaticamente nos modos escuro e claro.
- **Do** acompanhar todo indicador de cor semântica (`pos`, `warn`, `risk`, `info`) com um ícone correspondente e texto claro, garantindo acessibilidade e leitura rápida.
- **Do** manter alvos de toque mínimos de `40px` em botões (`.btn`) e `44px` em campos de formulário (`.input`) e controles mobile.
- **Do** ler todos os limites, alíquotas, prazos e links oficiais a partir de `src/data/fiscalConfig.js`.

### Don't:
- **Don't** aplicar `.glass` (`backdrop-filter: blur(20px)`) em cartões comuns de conteúdo ou tabelas; restrinja o efeito ao header, navegação flutuante, modais e gavetas.
- **Don't** usar cores fixas do Tailwind (`bg-slate-800`, `text-blue-500`, `bg-green-600`) fora dos tokens do sistema sem equivalente nos dois temas.
- **Don't** criar telas em branco sem explicação: utilize sempre `EmptyState` (ícone em `.icon-tile` + título curto + frase explicativa + botão de ação) ou `ScreenStatus` para carregamento e erro.
- **Don't** usar animações em loop contínuo ou transições lentas; mantenha durações entre `150ms` e `320ms` com a curva `cubic-bezier(0.2, 0, 0, 1)` e respeite `prefers-reduced-motion`.
