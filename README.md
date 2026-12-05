<div align="center">

# Norteia MEI

**A bússola que faltava pro seu MEI.**

Plataforma web e PWA de gestão, orientação e alertas para o MEI autônomo: o que pagar, o que declarar, quanto falta para o limite e como crescer com segurança — em linguagem simples e sem complicação.

[![Acessar o Norteia MEI](https://img.shields.io/badge/ACESSAR_O_NORTEIA_MEI-norteia--mei.onrender.com-1D4E89?style=for-the-badge)](https://norteia-mei.onrender.com)

## [https://norteia-mei.onrender.com](https://norteia-mei.onrender.com)

![Status](https://img.shields.io/badge/status-no%20ar%20(beta)-1B7F5C)
![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![PHP](https://img.shields.io/badge/PHP-777BB4?logo=php&logoColor=white)
![MariaDB](https://img.shields.io/badge/MariaDB-003545?logo=mariadb&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Instal%C3%A1vel-5A0FC8)
![Custo](https://img.shields.io/badge/custo-Gratuito-1B7F5C)

</div>

---

## Sobre o projeto

O **Norteia MEI** reúne em um só lugar o dia a dia fiscal e financeiro do MEI prestador de serviços, ajudando quem precisa de controle real do negócio sem depender de planilhas complexas. A plataforma funciona como **guia** (passo a passo para DAS, NFS-e, declaração anual e transição para ME) e como **alerta**, orientando sem nunca obrigar.

O sistema conta com **conta real na nuvem** (e-mail/senha ou login com Google), funciona como **PWA instalável no celular e no computador**, e foi construído com foco em privacidade e segurança de dados.

> **Aviso:** o Norteia MEI é uma ferramenta independente, sem vínculo com o governo, e **não substitui contabilidade**. Nunca solicitamos senha do gov.br, certificado digital ou senhas bancárias. Confirme valores e regras fiscais nos canais oficiais.

---

## Principais funcionalidades

### Gestão Financeira e Fiscal
- **Termômetro do teto anual (R$ 81.000):** acompanha o faturamento acumulado, projeção do ano e margem restante.
- **Simulador de transição MEI → ME:** calcula cenários próximos ao teto (a partir de 70% do limite) e entrega um passo a passo interativo com checklist para desenquadramento seguro.
- **DAS assistido:** valor do mês, alertas de vencimento e guia passo a passo para emissão e pagamento, com cópia rápida do CNPJ.
- **Declaração anual (DASN-SIMEI) guiada:** consolidação automática dos dados do ano com roteiro de envio.
- **Recibos e notas fiscais:** emissão de recibos profissionais em PDF com envio assistido (WhatsApp e e-mail), importação de notas (XML/PDF) e guia oficial para emissão gratuita de NFS-e.
- **Importação de extrato (OFX ou CSV):** leitura e conciliação direta no navegador.
- **Controle operacional:** registro rápido de receitas, despesas, clientes e serviços em andamento.

### Experiência, Onboarding e Organização
- **Sistema de Missões (Onboarding interativo):** jornadas curtas e contextuais que ensinam o MEI a configurar e usar o painel passo a passo.
- **Saúde do MEI e Assistente guiado:** boas práticas de gestão (separação PF/PJ, guarda de comprovantes) e respostas diretas para dúvidas comuns.
- **Lembretes no calendário:** exportação de arquivo `.ics` com vencimentos do DAS e prazo da declaração anual.
- **PWA + Modo Claro e Escuro:** interface responsiva com identidade visual própria (claro e escuro), instalável diretamente na tela inicial do celular.

---

## Arquitetura e Segurança

- **Autenticação completa:** cadastro/login tradicional e **Login com Google (OAuth 2.0)** com validação dupla de token no servidor (`tokeninfo` e `userinfo`).
- **Sessões controladas no banco:** gerenciamento de sessões na tabela `SESSOES_USUARIO` (MariaDB) com hash SHA-256, cookies protegidos e revogação imediata no logout.
- **Proteção de dados:** criptografia aplicada aos dados sensíveis do usuário e validação de propriedade de recursos (proteção contra IDOR).
- **Cabeçalhos de segurança em produção:** `Content-Security-Policy` (CSP), `Cross-Origin-Opener-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` e `Permissions-Policy`.

---

## Tecnologias

| Camada | Tecnologias |
| :--- | :--- |
| **Front-end** | React, Vite, Tailwind CSS, PWA (Service Worker / Manifest) |
| **Back-end** | PHP (API REST), Google Identity Services / OAuth 2.0 |
| **Banco de Dados** | MariaDB |
| **Hospedagem** | Render (Front-end estático) + Alwaysdata (API PHP e MariaDB) |

---

## Roadmap

**Concluído recentemente:**
- [x] Back-end completo em PHP + MariaDB com conta real e persistência na nuvem.
- [x] Autenticação com Google (OAuth 2.0) compatível com desktop e mobile.
- [x] Blindagem de segurança (CSP, sessões revogáveis no banco e criptografia de dados).
- [x] Sistema de Missões de onboarding e Simulador de transição MEI → ME.
- [x] Suporte a PWA instalável em dispositivos móveis.

**Próximos passos:**
- [ ] Notificações e lembretes automáticos por e-mail/push.
- [ ] Novos relatórios gerenciais e exportação avançada para contadores.
- [ ] Evolução contínua com feedback de MEIs em uso real.

---

## Contribuindo

Sugestões, relatos de bugs e melhorias são bem-vindos. Antes de abrir um pull request, abra uma issue descrevendo a proposta.

## Licença

A definir.

## Autor

**Nasser.dev** · [LinkedIn](https://www.linkedin.com/in/tarek-nasser-149196171/) · [GitHub](https://github.com/T-Nasser)
