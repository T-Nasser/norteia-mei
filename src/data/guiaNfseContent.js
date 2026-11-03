/**
 * ARQUIVO ÚNICO DE CONTEÚDO — Guia de emissão gratuita de NFS-e e avisos sobre Recibos vs. Notas.
 * Centralizado aqui para ajustar com facilidade quando regras ou endereços oficiais do governo mudarem.
 */

export const GUIA_NFSE_CONTENT = {
  faixaRecibos: {
    titulo: 'Sobre o recibo e a nota fiscal',
    texto:
      'O recibo comprova que você recebeu, mas não substitui a nota fiscal quando ela é obrigatória, por exemplo quando o cliente é uma empresa.',
    nota2027:
      'A obrigatoriedade geral de emissão de nota fiscal em todas as vendas e serviços, inclusive para pessoa física, está prevista para 2027 (a confirmar).',
    ctaGuia: 'Ver o guia de NFS-e',
  },

  destaques: [
    {
      id: 'preciso-emitir',
      titulo: 'Preciso emitir nota?',
      texto:
        'Para clientes empresa, sim. Para clientes pessoa física, hoje a emissão é dispensada para o MEI, mas a regra de nota em todas as vendas e serviços está prevista para 2027 (a confirmar).',
      provisorio: true,
    },
    {
      id: 'de-graca',
      titulo: 'É de graça?',
      texto:
        'Sim. O emissor do governo, na versão para navegador e no aplicativo NFS-e Mobile, é gratuito e não exige certificado digital.',
      provisorio: false,
    },
  ],

  passoAPasso: [
    {
      numero: 1,
      icone: 'user-check',
      titulo: 'Cadastro (uma vez só)',
      descricao:
        'Entre no Emissor Nacional (site oficial) com a sua conta gov.br (o login pelo gov.br aceita contas de nível prata ou ouro) ou com usuário e senha, e complete o cadastro com e-mail e telefone.',
    },
    {
      numero: 2,
      icone: 'star',
      titulo: 'Serviços favoritos (uma vez só)',
      descricao:
        'Cadastre no site os serviços que você presta, para ganhar tempo na hora de emitir.',
    },
    {
      numero: 3,
      icone: 'smartphone',
      titulo: 'Instale o aplicativo NFS-e Mobile (Android e iPhone)',
      descricao:
        'Antes do primeiro uso do aplicativo é preciso ter feito o cadastro no site.',
    },
    {
      numero: 4,
      icone: 'file-check',
      titulo: 'Emita',
      descricao:
        'No aplicativo, entre com os mesmos dados, toque em "Emitir NFS-e", escolha o serviço favorito, informe o valor e, se quiser, o CPF ou CNPJ do cliente (confirmar se continua opcional), confira e emita.',
    },
    {
      numero: 5,
      icone: 'upload',
      titulo: 'Volte ao Norteia MEI',
      descricao:
        'Baixe o XML ou o PDF da nota e use "Importar nota" para registrar a receita e atualizar o seu limite.',
    },
  ],

  linksOficiais: {
    emissorNacional: {
      label: 'Abrir o Emissor Nacional',
      url: 'https://www.nfse.gov.br/EmissorNacional',
    },
    passoAPassoMei: {
      label: 'Ver o passo a passo oficial do MEI',
      url: 'https://www.gov.br/nfse/pt-br/mei/links-com-passo-a-passo',
    },
  },

  perguntasFrequentes: [
    {
      id: 'recibo-substitui',
      pergunta: 'O recibo substitui a nota?',
      resposta:
        'Não, quando a nota é obrigatória (por exemplo, quando o seu cliente é uma empresa). O recibo serve como comprovante simples de que você recebeu o pagamento combinado.',
    },
    {
      id: 'certificado-digital',
      pergunta: 'Preciso de certificado digital?',
      resposta:
        'Não é obrigatório para o MEI. Dá para entrar no Emissor Nacional pela sua conta gov.br (nível prata ou ouro) ou criando um usuário e senha direto no portal.',
    },
    {
      id: 'erro-emissor',
      pergunta: 'E se der erro no emissor?',
      resposta:
        'Como o Emissor Nacional e o aplicativo NFS-e Mobile são sistemas oficiais mantidos pelo governo, em caso de erro ou indisponibilidade use os canais de atendimento oficiais e a documentação do Portal da NFS-e.',
    },
    {
      id: 'nota-antiga',
      pergunta: 'Posso importar uma nota que emiti há tempos?',
      resposta:
        'Sim! Basta baixar o arquivo XML ou PDF da nota no Emissor Nacional e tocar em "Importar nota" aqui no Norteia MEI para guardá-la e lançar a receita.',
    },
  ],

  avisoRodape:
    'O Norteia MEI é uma ferramenta independente e não tem vínculo com o governo. As regras e os endereços oficiais podem mudar; confira sempre nos canais oficiais.',

  avisoModeloRecibo:
    'Este texto é um modelo simples e deve ser revisado por um profissional antes de publicado oficialmente.',
};

