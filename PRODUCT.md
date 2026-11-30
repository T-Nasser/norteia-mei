# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Microempreendedores Individuais (MEIs) brasileiros — abrangendo prestadores de serviços, comércio e produção artesanal — que não têm controle estruturado do negócio e precisam organizar, em um só lugar, tanto a rotina operacional do dia a dia (vendas, recibos, precificação, clientes, serviços em andamento e despesas) quanto as obrigações fiscais (DAS mensal, Declaração Anual DASN-SIMEI e controle do limite anual de faturamento).

## Product Purpose

Reunir em uma única plataforma simples o controle comercial diário e a orientação fiscal do MEI ("Seu MEI com rumo, sem complicação"). O produto atua como ferramenta prática de operação diária, guia passo a passo para obrigações fiscais e sistema de alerta preventivo. Sucesso significa o microempreendedor saber com clareza quanto vendeu, quanto sobrou no mês, quanto falta para o teto anual, como precificar corretamente seus produtos/serviços e manter o DAS e a DASN-SIMEI em dia sem estresse.

## Positioning

Diferente de ERPs complexos voltados para empresas maiores ou de portais governamentais burocráticos, o Norteia MEI **orienta sem nunca obrigar**. Ele traduz regras fiscais para uma linguagem simples e acessível, conectando utilidades reais do dia a dia (registro rápido de vendas em PIX, Dinheiro, Crédito ou Débito; emissão de recibos em PDF com compartilhamento via WhatsApp e e-mail; calculadora Preço Certo) a uma Central do DAS & Apoio ao MEI unificada.

## Operating Context

Utilizado diretamente pelo MEI no celular (como Progressive Web App instalável) ou no computador, frequentemente em intervalos curtos entre atendimentos ou no fechamento do dia/mês. O contexto operacional envolve rituais e documentos reais do MEI no Brasil:
- Pagamento mensal da guia DAS até o dia 20 (via PGMEI), com cópia rápida do CNPJ e anexação de comprovante.
- Entrega da Declaração Anual (DASN-SIMEI) até 31 de maio com consolidação automática das receitas registradas.
- Emissão de recibos em PDF para clientes (com opção entre "RECEBI" e "RECEBEMOS") e orientação passo a passo para emissão gratuita de NFS-e no Emissor Nacional.
- Importação local de extratos bancários (`OFX` e `CSV`) e notas fiscais (`XML` e `PDF`).
- Práticas de Saúde do MEI (como separação entre conta pessoal e conta do CNPJ) e exportação de lembretes `.ics` para o calendário do dispositivo.

## Capabilities and Constraints

- **Stack e plataforma atual:** Aplicação web responsiva e Progressive Web App (PWA via `vite-plugin-pwa`) em React 18, Vite, Tailwind CSS, React Router, Framer Motion, Lucide Icons, `jspdf` e `pdfjs-dist`, publicada no Render (`https://norteia-mei.onrender.com`).
- **Arquitetura Offline-First / Local (Etapa 1 — Atual):** Dados persistidos localmente no navegador (`localStorage` e `IndexedDB` via `idb-keyval`). Arquivos importados pelo usuário (extratos e notas) são processados exclusivamente no navegador, sem envio a servidores externos.
- **Evolução de Backend (Etapa 2 — Planejada):** Preparação para futura integração com backend em PHP e banco de dados MariaDB, incluindo conta em nuvem e lembretes por e-mail.
- **Fonte única de configuração fiscal:** Nenhum valor regulatório (salário mínimo, alíquotas de INSS/ISS/ICMS, teto anual de R$ 81.000, limite proporcional no ano de abertura, prazos de vencimento e URLs oficiais) pode ser escrito diretamente nas telas; todos os valores devem ser lidos de `src/data/fiscalConfig.js`.
- **Independência e aviso legal obrigatório:** O Norteia MEI é uma ferramenta independente, sem vínculo com o governo, e **não substitui contabilidade**. Esse posicionamento deve permanecer explícito e transparente.
- **Terminologia acessível:** Priorizar termos do cotidiano do empreendedor ("Venda", "Recibo", "Guia do mês", "Quanto falta para o limite") e sempre contextualizar siglas fiscais (`DAS`, `DASN-SIMEI`, `NFS-e`, `CNAE`) sem jargão contábil ou jurídico.

## Brand Commitments

- **Nome e assinatura:** Norteia MEI — *"Seu MEI com rumo, sem complicação."*
- **Voz e postura:** Prática, acolhedora, clara e educativa; orienta passo a passo sem tom punitivo, alarmista ou burocrático (*"orienta sem nunca obrigar"*).
- **Ativos oficiais de marca:** Logotipos em `public/brand/` (`logo-full-dark.png`, `logo-full-light.png`, `logo-icon-dark.png`, `logo-icon-light.png`) e ícones do aplicativo/PWA em `public/pwa-192x192.png`, `public/pwa-512x512.png` e `public/favicon.png`.
- **Temas:** Inicia por padrão no modo escuro, com suporte completo e persistente ao modo claro (`localStorage` chave `norteia:tema`).

## Evidence on Hand

- Aplicação funcional completa em `src/` com fluxos de: Visão Geral (`src/features/inicio/InicioPage.jsx`), Preço Certo (`src/features/precoCerto/PrecoCertoPage.jsx`), Central do DAS e Apoio ao MEI unificada (`src/features/das/DasPage.jsx`, integrando Guia DAS, Declaração Anual DASN, Saúde do MEI, Simulador de Limite e Guias de Auxílio), Recibos e Notas (`src/features/notas/NotasPage.jsx`), Faturamento, Despesas e Simulador (`src/features/financeiro/FinanceiroPage.jsx`), Clientes (`src/features/clientes/ClientesPage.jsx`), Contadores (`src/features/contadores/ContadoresPage.jsx`), Configurações (`src/features/configuracoes/ConfiguracoesPage.jsx`), Registro Rápido (`src/components/QuickRegisterDrawer.jsx`) e Assistente Guiado (`src/components/AssistantDrawer.jsx`).
- Regras fiscais, faixas de alerta e catálogo de atividades/CNAEs em `src/data/fiscalConfig.js`.
- Conjunto de dados demonstrativos em `src/data/mock.js` e gerenciamento de estado local em `src/data/store.jsx`.
- **Ausências que não devem ser fabricadas:** Não inventar depoimentos de usuários, métricas de adoção, selos ou parcerias oficiais com órgãos governamentais (Receita Federal, Portal do Empreendedor, Sebrae) ou garantias contábeis/jurídicas.

## Product Principles

1. **Orientar sem nunca obrigar:** A plataforma educa, alerta e mostra o próximo passo com clareza, mas nunca trava o uso nem adota postura fiscalizadora.
2. **Rotina comercial e tranquilidade fiscal juntas:** O aplicativo resolve tanto a dor imediata do dia a dia (registrar vendas por PIX/Dinheiro/Cartão, emitir recibos, calcular preços) quanto a segurança anual do CNPJ (DAS, DASN e limite de faturamento).
3. **Linguagem simples acima do jargão:** Qualquer obrigação ou indicador financeiro deve ser compreendido em segundos por quem não tem formação contábil ou financeira.
4. **Verdade regulatória centralizada:** Todo cálculo, teto, alíquota ou prazo fiscal vem exclusivamente de `src/data/fiscalConfig.js`, acompanhado da transparência de que a ferramenta é independente e não substitui um contador.
5. **Agilidade no celular e respeito aos dados:** Tarefas frequentes devem exigir poucos toques no PWA mobile ou no desktop, mantendo os dados seguros no dispositivo do usuário.
