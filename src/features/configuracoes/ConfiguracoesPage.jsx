import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Download, Upload, Trash2, Calendar, Copy, Mail, Sun, Moon, ShieldCheck, AlertTriangle,
} from 'lucide-react';
import { Field, Modal, ProvisionalNote } from '@/components/ui';
import { useTheme } from '@/components/ThemeProvider';
import { useStore } from '@/data/store';
import { useUI } from '@/components/UIContext';
import { useToast } from '@/components/Toast';
import { repository } from '@/data/repository';
import { ATIVIDADES } from '@/data/fiscalConfig';
import { maskCNPJ, isValidCNPJ } from '@/lib/cnpj';
import { readFileText } from '@/lib/parsers';
import { copyText, downloadBlob, toCSV } from '@/lib/download';
import { onlyDigits } from '@/lib/format';
import { todayISO } from '@/lib/dates';
import { stagger, rise } from '@/lib/motion';

export function ConfiguracoesPage() {
  const { data, derived, sessao, salvarEmpresa, salvarPreferencias, trocarModo, restaurarBackup, excluirConta } = useStore();
  const { tema, definir: definirTema } = useTheme();
  const { baixarCalendario } = useUI();
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  // Perfil e empresa
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [razaoSocial, setRazaoSocial] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [atividade, setAtividade] = useState('servicos');
  const [dataAbertura, setDataAbertura] = useState('');
  const [erroPerfil, setErroPerfil] = useState('');

  // Exclusão em 2 etapas e textos legais
  const [excluirEtapa, setExcluirEtapa] = useState(0); // 0 | 1 | 2
  const [confirmacaoTexto, setConfirmacaoTexto] = useState('');
  const [modalLegal, setModalLegal] = useState(null); // null | 'termos' | 'privacidade'

  useEffect(() => {
    if (!data?.company) return;
    setNome(data.company.nome || '');
    setEmail(data.company.email || sessao?.email || '');
    setCnpj(maskCNPJ(data.company.cnpj || ''));
    setRazaoSocial(data.company.razaoSocial || '');
    setNomeFantasia(data.company.nomeFantasia || '');
    setAtividade(data.company.atividade || 'servicos');
    setDataAbertura(data.company.dataAbertura || '');
  }, [data?.company, sessao?.email]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const sec = params.get('secao');
    if (sec) {
      document.getElementById(`sec-${sec}`)?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.search]);

  if (!data || !derived) return null;

  const avisos = data.preferencias?.avisos || { das: true, declaracao: true, limite: true, dicas: true };
  const uso = repository.getUso();

  const salvarPerfilForm = (e) => {
    e.preventDefault();
    if (!isValidCNPJ(cnpj)) {
      setErroPerfil('Informe um CNPJ válido.');
      return;
    }
    setErroPerfil('');
    salvarEmpresa({
      nome: nome.trim(),
      email: email.trim(),
      cnpj: onlyDigits(cnpj),
      razaoSocial: razaoSocial.trim(),
      nomeFantasia: nomeFantasia.trim(),
      atividade,
      dataAbertura,
    });
    toast('Dados da empresa atualizados.');
  };

  const exportarPlanilha = () => {
    const rows = [
      ['Tipo', 'Data', 'Descrição', 'Cliente ou Categoria', 'Situação', 'Conta', 'Valor (R$)'],
      ...data.receitas.map((r) => [
        'Receita',
        r.data,
        r.descricao,
        derived.clienteById[r.clienteId]?.nome || '',
        r.situacao === 'recebida' ? 'Recebida' : 'A receber',
        r.origem,
        String(r.valor).replace('.', ','),
      ]),
      ...data.despesas.map((d) => [
        'Despesa',
        d.data,
        d.descricao,
        d.categoria,
        d.situacao === 'paga' ? 'Paga' : 'A pagar',
        d.origem,
        String(-d.valor).replace('.', ','),
      ]),
    ];
    downloadBlob(toCSV(rows), `norteia-mei-dados-${todayISO()}.csv`, 'text/csv;charset=utf-8');
    toast('Planilha exportada.');
  };

  const baixarBackupJson = () => {
    const payload = {
      app: 'norteia-mei',
      versao: '2.0',
      exportadoEm: new Date().toISOString(),
      dados: data,
    };
    downloadBlob(
      JSON.stringify(payload, null, 2),
      `norteia-mei-copia-seguranca-${todayISO()}.json`,
      'application/json;charset=utf-8',
    );
    toast('Cópia de segurança baixada.');
  };

  const lerBackupJson = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const txt = await readFileText(f);
      const obj = JSON.parse(txt);
      await restaurarBackup(obj);
      toast('Cópia de segurança restaurada com sucesso.');
    } catch (err) {
      toast(err.message || 'Arquivo de cópia de segurança inválido.', 'warn');
    }
  };

  const resumoUsoTexto = `Resumo de uso — Norteia MEI\nDias com acesso: ${uso.dias.length}\nLançamentos criados: ${uso.lancamentos}\nNotas XML importadas: ${uso.importacoesXML}\nExtratos importados: ${uso.importacoesExtrato}\nDAS marcados como pagos: ${uso.dasPagos}`;

  return (
    <motion.div variants={stagger(0.04)} initial="hidden" animate="show" className="space-y-6">
      <motion.div variants={rise}>
        <p className="text-aux text-ink3">Configurações e privacidade</p>
        <h1 className="text-page font-semibold text-ink mt-0.5">Configurações e privacidade</h1>
        <p className="text-body text-ink2 mt-0.5">
          Controle os dados da sua empresa, aparência, avisos e cópias de segurança.
        </p>
      </motion.div>

      {/* 1. Perfil e empresa + Modo de uso */}
      <motion.section id="sec-perfil" variants={rise} className="card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line">
          <div>
            <h2 className="text-card font-semibold text-ink">Perfil e empresa</h2>
            <p className="text-aux text-ink3">Dados usados nos cálculos do limite e na preparação de guias e notas.</p>
          </div>

          <div className="inline-flex p-1 rounded-ctl bg-sunken self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                trocarModo('demo');
                toast('Alternado para dados de exemplo.');
              }}
              className={`px-3 py-1.5 rounded-ctl text-aux font-medium ${
                sessao?.modo === 'demo' ? 'bg-surface text-ink shadow-sm' : 'text-ink2'
              }`}
            >
              Dados de exemplo
            </button>
            <button
              type="button"
              onClick={() => {
                trocarModo('real');
                toast('Alternado para seus dados.');
              }}
              className={`px-3 py-1.5 rounded-ctl text-aux font-medium ${
                sessao?.modo === 'real' ? 'bg-surface text-ink shadow-sm' : 'text-ink2'
              }`}
            >
              Meus dados
            </button>
          </div>
        </div>

        <form onSubmit={salvarPerfilForm} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Como quer ser chamado" htmlFor="cfg-nome">
              <input id="cfg-nome" value={nome} onChange={(e) => setNome(e.target.value)} className="input" />
            </Field>
            <Field label="E-mail" htmlFor="cfg-email">
              <input id="cfg-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="CNPJ" htmlFor="cfg-cnpj" error={erroPerfil}>
              <input
                id="cfg-cnpj"
                value={cnpj}
                onChange={(e) => { setCnpj(maskCNPJ(e.target.value)); setErroPerfil(''); }}
                className="input num font-semibold"
              />
            </Field>
            <Field label="Nome fantasia" htmlFor="cfg-fant">
              <input id="cfg-fant" value={nomeFantasia} onChange={(e) => setNomeFantasia(e.target.value)} className="input" />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Razão social" htmlFor="cfg-razao" className="sm:col-span-1">
              <input id="cfg-razao" value={razaoSocial} onChange={(e) => setRazaoSocial(e.target.value)} className="input" />
            </Field>
            <Field label="Tipo de atividade" htmlFor="cfg-ativ">
              <select id="cfg-ativ" value={atividade} onChange={(e) => setAtividade(e.target.value)} className="input">
                {ATIVIDADES.map((a) => (
                  <option key={a.id} value={a.id}>{a.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Data de abertura" htmlFor="cfg-abert">
              <input id="cfg-abert" type="date" value={dataAbertura} onChange={(e) => setDataAbertura(e.target.value)} className="input num" />
            </Field>
          </div>

          <div className="flex justify-end">
            <button type="submit" className="btn btn-primary">
              Salvar dados
            </button>
          </div>
        </form>
      </motion.section>

      {/* 2. Avisos e Aparência lado a lado */}
      <motion.div variants={rise} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 card p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-card font-semibold text-ink">Avisos e lembretes</h2>
            <p className="text-aux text-ink3">Escolha quais orientações e lembretes deseja ver.</p>
          </div>

          <div className="space-y-3">
            {[
              { id: 'das', label: 'Vencimento do DAS (5 dias e 1 dia antes)' },
              { id: 'declaracao', label: 'Prazo da declaração anual (DASN-SIMEI)' },
              { id: 'limite', label: 'Alertas do limite anual (80%, 95% e 100%)' },
              { id: 'dicas', label: 'Dicas de boas práticas na Saúde do MEI' },
            ].map((item) => (
              <label key={item.id} className="flex items-center justify-between gap-3 cursor-pointer select-none">
                <span className="text-body text-ink">{item.label}</span>
                <input
                  type="checkbox"
                  checked={avisos[item.id] !== false}
                  onChange={(e) => {
                    salvarPreferencias({ avisos: { [item.id]: e.target.checked } });
                    toast('Preferência de aviso atualizada.');
                  }}
                  className="w-4 h-4 accent-accent"
                />
              </label>
            ))}
          </div>

          <div className="pt-3 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <button type="button" onClick={baixarCalendario} className="btn btn-secondary btn-sm">
              <Calendar className="w-4 h-4 text-accent" />
              <span>Adicionar ao meu calendário (.ics)</span>
            </button>
            <span className="text-aux text-ink3">
              Abra o arquivo para adicionar ao calendário que você já usa.
            </span>
          </div>
        </section>

        {/* 3. Aparência (Claro / Escuro — seção 7.7) */}
        <section className="lg:col-span-5 card p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-card font-semibold text-ink">Aparência</h2>
            <p className="text-aux text-ink3">
              Escolha entre o modo claro e o modo escuro. Sua preferência fica guardada neste navegador.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => definirTema('claro')}
              className={`rounded-card p-4 border text-left flex flex-col gap-2 transition-all ${
                tema === 'claro' ? 'border-accent bg-accent-soft/50' : 'border-line hover:bg-sunken/60'
              }`}
            >
              <Sun className="w-5 h-5 text-accent" />
              <span className="text-body font-semibold text-ink">Claro</span>
              <span className="text-aux text-ink3">Papel limpo e grafite</span>
            </button>

            <button
              type="button"
              onClick={() => definirTema('escuro')}
              className={`rounded-card p-4 border text-left flex flex-col gap-2 transition-all ${
                tema === 'escuro' ? 'border-accent bg-accent-soft/50' : 'border-line hover:bg-sunken/60'
              }`}
            >
              <Moon className="w-5 h-5 text-accent" />
              <span className="text-body font-semibold text-ink">Escuro</span>
              <span className="text-aux text-ink3">Azul-marinho sóbrio</span>
            </button>
          </div>
        </section>
      </motion.div>

      {/* 4. Privacidade + 5. Meus dados */}
      <motion.div id="sec-privacidade" variants={rise} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-6 card p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="icon-tile">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <h2 className="text-card font-semibold text-ink">Privacidade</h2>
            </div>

            <div className="space-y-2 text-body text-ink2">
              <p>
                <strong className="text-ink font-semibold">O que guardamos (só no seu navegador nesta fase):</strong>{' '}
                e-mail, nome de tratamento, CNPJ, razão social, nome fantasia, atividade, data de abertura e os lançamentos que você registrar.
              </p>
              <p>
                <strong className="text-ink font-semibold">O que nunca pedimos nem coletamos:</strong>{' '}
                CPF, senha do gov.br, certificado digital, senhas bancárias ou dados de cartão.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-line flex flex-wrap items-center gap-4 text-aux">
            <button type="button" onClick={() => setModalLegal('termos')} className="btn btn-link text-aux">
              Termos de uso (provisório)
            </button>
            <button type="button" onClick={() => setModalLegal('privacidade')} className="btn btn-link text-aux">
              Política de privacidade (provisório)
            </button>
          </div>
        </section>

        <section className="lg:col-span-6 card p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-card font-semibold text-ink">Meus dados e cópia de segurança</h2>
            <p className="text-aux text-ink3">
              Exporte seus lançamentos em planilha ou guarde uma cópia de segurança completa para não perder nada ao trocar de navegador.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button type="button" onClick={exportarPlanilha} className="btn btn-secondary btn-sm">
              <Download className="w-4 h-4" /> Exportar meus dados (planilha)
            </button>
            <button type="button" onClick={baixarBackupJson} className="btn btn-secondary btn-sm">
              <Download className="w-4 h-4 text-accent" /> Baixar cópia de segurança
            </button>
            <label htmlFor="cfg-restore" className="btn btn-secondary btn-sm cursor-pointer">
              <Upload className="w-4 h-4 text-accent" />
              <span>Restaurar cópia de segurança</span>
              <input id="cfg-restore" type="file" accept=".json" onChange={lerBackupJson} className="sr-only" />
            </label>
          </div>

          <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
            <span className="text-aux text-ink3">Apagar todos os dados guardados neste navegador</span>
            <button
              type="button"
              onClick={() => {
                setConfirmacaoTexto('');
                setExcluirEtapa(1);
              }}
              className="btn btn-ghost btn-sm text-risk"
            >
              <Trash2 className="w-4 h-4" /> Excluir minha conta
            </button>
          </div>
        </section>
      </motion.div>

      {/* 6. Dados de uso (contadores locais, sem chamadas externas — v2.0 seção 4.1) */}
      <motion.section variants={rise} className="card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-card font-semibold text-ink">Dados de uso</h2>
            <p className="text-aux text-ink3">
              Contadores guardados apenas no seu navegador. Nenhum dado de uso é enviado automaticamente.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await copyText(resumoUsoTexto);
                toast('Resumo de uso copiado.');
              }}
              className="btn btn-secondary btn-sm"
            >
              <Copy className="w-3.5 h-3.5" /> Copiar resumo
            </button>
            <a
              href={`mailto:?subject=${encodeURIComponent('Resumo de uso — Norteia MEI')}&body=${encodeURIComponent(resumoUsoTexto)}`}
              className="btn btn-secondary btn-sm"
            >
              <Mail className="w-3.5 h-3.5" /> Enviar por e-mail
            </a>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Dias com acesso', valor: uso.dias.length },
            { label: 'Lançamentos criados', valor: uso.lancamentos },
            { label: 'XMLs importados', valor: uso.importacoesXML },
            { label: 'Extratos importados', valor: uso.importacoesExtrato },
            { label: 'DAS marcados pagos', valor: uso.dasPagos },
          ].map((item) => (
            <div key={item.label} className="rounded-ctl bg-sunken/60 p-3.5">
              <p className="text-aux text-ink3">{item.label}</p>
              <p className="text-stat font-semibold text-ink num mt-0.5">{item.valor}</p>
            </div>
          ))}
        </div>
      </motion.section>

      {/* Modal de exclusão em duas etapas */}
      <Modal
        open={excluirEtapa > 0}
        onClose={() => setExcluirEtapa(0)}
        title="Excluir minha conta e apagar dados"
        subtitle={`Confirmação em duas etapas (etapa ${excluirEtapa} de 2)`}
      >
        {excluirEtapa === 1 ? (
          <div className="space-y-4">
            <div className="rounded-card bg-warn-soft p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-warn shrink-0 mt-0.5" />
              <p className="text-body text-ink">
                Esta ação remove todos os lançamentos, notas, comprovantes e dados da empresa guardados neste navegador. Antes de continuar, recomendamos baixar sua cópia de segurança.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setExcluirEtapa(0)} className="btn btn-secondary">
                Cancelar
              </button>
              <button type="button" onClick={() => setExcluirEtapa(2)} className="btn btn-danger">
                Continuar para a confirmação final
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <Field
              label='Digite "EXCLUIR" para confirmar a remoção definitiva'
              htmlFor="cfg-del-confirm"
            >
              <input
                id="cfg-del-confirm"
                value={confirmacaoTexto}
                onChange={(e) => setConfirmacaoTexto(e.target.value)}
                placeholder="EXCLUIR"
                className="input"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setExcluirEtapa(0)} className="btn btn-secondary">
                Voltar
              </button>
              <button
                type="button"
                disabled={confirmacaoTexto.trim().toUpperCase() !== 'EXCLUIR'}
                onClick={async () => {
                  await excluirConta();
                  setExcluirEtapa(0);
                  toast('Conta e dados locais excluídos.');
                  navigate('/entrar');
                }}
                className="btn btn-danger"
              >
                Excluir definitivamente
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal de Termos de uso e Política de privacidade (textos provisórios) */}
      <Modal
        open={!!modalLegal}
        onClose={() => setModalLegal(null)}
        title={modalLegal === 'termos' ? 'Termos de uso (texto provisório)' : 'Política de privacidade (texto provisório)'}
      >
        <div className="space-y-3 text-body text-ink2">
          {modalLegal === 'termos' ? (
            <>
              <p>
                O Norteia MEI é uma ferramenta independente de organização e orientação para Microempreendedores Individuais. A plataforma não tem vínculo com a Receita Federal ou qualquer órgão governamental e não substitui o acompanhamento de um contador.
              </p>
              <p>
                A geração e o pagamento do DAS, a emissão de NFS-e e o envio da declaração anual (DASN-SIMEI) acontecem exclusivamente nos portais oficiais do governo.
              </p>
            </>
          ) : (
            <>
              <p>
                Nesta etapa (front-end no navegador), todos os dados informados permanecem guardados exclusivamente no armazenamento local do seu navegador (IndexedDB e localStorage). Nenhum arquivo XML, extrato OFX/CSV ou comprovante é enviado a servidores externos.
              </p>
              <p>
                Você pode exportar seus dados em planilha, baixar uma cópia de segurança completa ou excluir todos os registros a qualquer momento nesta tela.
              </p>
            </>
          )}
          <ProvisionalNote>
            Texto provisório — revisar juridicamente antes da publicação da etapa 2 (backend).
          </ProvisionalNote>
          <div className="flex justify-end pt-2">
            <button type="button" onClick={() => setModalLegal(null)} className="btn btn-primary">
              Entendi
            </button>
          </div>
        </div>
      </Modal>
    </motion.div>
  );
}

