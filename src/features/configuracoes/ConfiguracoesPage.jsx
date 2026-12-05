import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Download, Upload, Trash2, Calendar, Copy, Mail, Sun, Moon, ShieldCheck, AlertTriangle,
  Search, Plus, Check, X, Tag,
} from 'lucide-react';
import { Field, Modal, ProvisionalNote } from '@/components/ui';
import { useTheme } from '@/components/ThemeProvider';
import { useStore } from '@/data/store';
import { useUI } from '@/components/UIContext';
import { useToast } from '@/components/Toast';
import { ATIVIDADES } from '@/data/publicConfig';
import { maskCNPJ, isValidCNPJ } from '@/lib/cnpj';
import { readFileText } from '@/lib/parsers';
import { copyText, downloadBlob, toCSV } from '@/lib/download';
import { onlyDigits } from '@/lib/format';
import { todayISO } from '@/lib/dates';
import { stagger, rise } from '@/lib/motion';

export function ConfiguracoesPage() {
  const { data, derived, sessao, usoStats, salvarEmpresa, salvarPreferencias, limparDadosExemplo, restaurarBackup, excluirConta } = useStore();
  const { tema, definir: definirTema } = useTheme();
  const { baixarCalendario } = useUI();
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  // Perfil e empresa (CNAE Principal + até 16 Secundárias)
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [razaoSocial, setRazaoSocial] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [atividade, setAtividade] = useState('servicos');
  const [atividadesSecundarias, setAtividadesSecundarias] = useState([]);
  const [buscaCnae, setBuscaCnae] = useState('');
  const [categoriaCnaeFiltro, setCategoriaCnaeFiltro] = useState('Todas');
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
    setAtividadesSecundarias(Array.isArray(data.company.atividadesSecundarias) ? data.company.atividadesSecundarias : []);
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
  const uso = usoStats || { dias: [], lancamentos: 0, importacoesXML: 0, importacoesExtrato: 0, dasPagos: 0 };

  const categoriasCnae = Array.from(new Set(ATIVIDADES.map((a) => a.categoria).filter(Boolean)));
  const cnaePrincipalObj = ATIVIDADES.find((a) => a.id === atividade);

  const cnaesFiltrados = ATIVIDADES.filter((item) => {
    if (categoriaCnaeFiltro !== 'Todas' && item.categoria !== categoriaCnaeFiltro) return false;
    if (!buscaCnae.trim()) return true;
    const termo = buscaCnae.toLowerCase().trim();
    return (
      (item.label && item.label.toLowerCase().includes(termo)) ||
      (item.cnae && item.cnae.toLowerCase().includes(termo)) ||
      (item.nome && item.nome.toLowerCase().includes(termo)) ||
      (item.categoria && item.categoria.toLowerCase().includes(termo))
    );
  });

  const toggleAtividadeSecundaria = (id) => {
    if (id === atividade) return;
    if (atividadesSecundarias.includes(id)) {
      setAtividadesSecundarias((prev) => prev.filter((item) => item !== id));
    } else {
      if (atividadesSecundarias.length >= 16) {
        toast('Limite de 16 atividades secundárias atingido (máximo legal para MEI).', 'warn');
        return;
      }
      setAtividadesSecundarias((prev) => [...prev, id]);
    }
  };

  const trocarAtividadePrincipal = (novoId) => {
    setAtividade(novoId);
    setAtividadesSecundarias((prev) => prev.filter((id) => id !== novoId));
  };

  const salvarPerfilForm = async (e) => {
    e.preventDefault();
    if (!isValidCNPJ(cnpj)) {
      setErroPerfil('Informe um CNPJ válido.');
      return;
    }
    setErroPerfil('');
    try {
      await salvarEmpresa({
        nome: nome.trim(),
        email: email.trim(),
        cnpj: onlyDigits(cnpj),
        razaoSocial: razaoSocial.trim(),
        nomeFantasia: nomeFantasia.trim(),
        atividade,
        atividadesSecundarias: atividadesSecundarias.slice(0, 16),
        dataAbertura,
      });
      toast('Dados da empresa atualizados com sucesso.');
    } catch (err) {
      const msg = err?.message || 'Não foi possível atualizar os dados da empresa.';
      setErroPerfil(msg);
      toast(msg, 'warn');
    }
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
        <h1 className="text-page font-semibold text-ink mt-0.5">Configurações e privacidade</h1>
        <p className="text-body text-ink2 mt-0.5">
          Controle os dados da sua empresa, aparência, avisos e cópias de segurança.
        </p>
      </motion.div>

      {/* 1. Perfil e empresa + Limpeza rápida de dados de exemplo */}
      <motion.section id="sec-perfil" variants={rise} className="card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line">
          <div>
            <h2 className="text-card font-semibold text-ink">Perfil e empresa</h2>
            <p className="text-aux text-ink3">Dados usados nos cálculos do limite e na preparação de guias e notas.</p>
          </div>

          {derived?.temDadosExemplo && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await limparDadosExemplo();
                  toast('Dados de exemplo removidos! Seus registros reais foram preservados.');
                } catch (err) {
                  toast(err?.message || 'Não foi possível remover os dados de exemplo.', 'warn');
                }
              }}
              className="btn btn-secondary btn-sm self-start sm:self-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpar dados de exemplo ({derived.totalItensExemplo})</span>
            </button>
          )}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Razão social" htmlFor="cfg-razao">
              <input id="cfg-razao" value={razaoSocial} onChange={(e) => setRazaoSocial(e.target.value)} className="input" />
            </Field>
            <Field label="Data de abertura" htmlFor="cfg-abert" help="No ano de abertura o cálculo do teto é proporcional aos meses restantes.">
              <input id="cfg-abert" type="date" value={dataAbertura} onChange={(e) => setDataAbertura(e.target.value)} className="input num" />
            </Field>
          </div>

          {/* Seção CNAE: 1 Principal e até 16 Secundárias */}
          <div className="pt-4 border-t border-line space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-accent" />
                  <h3 className="text-body font-semibold text-ink">Atividades Econômicas (CNAE)</h3>
                  <span className="text-micro font-medium px-2 py-0.5 rounded-full bg-accent/10 text-accent">
                    1 Principal + até 16 Secundárias
                  </span>
                </div>
                <p className="text-aux text-ink3 mt-0.5">
                  Cada MEI tem uma atividade geradora principal e pode cadastrar até 16 secundárias via marcadores.
                </p>
              </div>

              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-sunken text-aux">
                <span className="text-ink3">Secundárias:</span>
                <span className={`num font-bold ${atividadesSecundarias.length >= 16 ? 'text-amber-500 dark:text-amber-400' : 'text-accent'}`}>
                  {atividadesSecundarias.length}
                </span>
                <span className="text-ink3">/ 16</span>
              </div>
            </div>

            {/* Atividade Principal */}
            <Field
              label="Atividade Principal (CNAE Principal)"
              htmlFor="cfg-ativ"
              help="Esta atividade é a base principal do seu negócio e determina a composição padrão da sua guia DAS."
            >
              <select
                id="cfg-ativ"
                value={atividade}
                onChange={(e) => trocarAtividadePrincipal(e.target.value)}
                className="input font-medium"
              >
                {ATIVIDADES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.cnae ? `${a.cnae} — ${a.nome || a.label}` : a.label}
                  </option>
                ))}
              </select>
            </Field>

            {/* Resumo da Principal */}
            {cnaePrincipalObj && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-ctl bg-sunken/60 border border-line text-aux">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-accent num">{cnaePrincipalObj.cnae || 'CNAE'}:</span>
                  <span className="text-ink font-medium">{cnaePrincipalObj.nome || cnaePrincipalObj.label}</span>
                </div>
                <span className="text-micro px-2 py-0.5 rounded font-medium bg-surface text-ink2 border border-line/80">
                  {cnaePrincipalObj.regime === 'comercio_industria'
                    ? 'Comércio/Indústria (ICMS R$ 1,00)'
                    : cnaePrincipalObj.regime === 'ambos'
                    ? 'Comércio e Serviços (ICMS + ISS R$ 6,00)'
                    : 'Prestação de Serviços (ISS R$ 5,00)'}
                </span>
              </div>
            )}

            {/* Atividades Secundárias (Marcadores) */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between gap-3">
                <label className="text-body font-medium text-ink flex items-center gap-2">
                  <span>Marcadores de Atividades Secundárias</span>
                  <span className="text-aux text-ink3">({atividadesSecundarias.length} de 16 selecionadas)</span>
                </label>
                {atividadesSecundarias.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAtividadesSecundarias([])}
                    className="text-aux text-ink3 hover:text-risk transition-colors underline"
                  >
                    Remover todas
                  </button>
                )}
              </div>

              {/* Marcadores Ativos Selecionados */}
              {atividadesSecundarias.length > 0 ? (
                <div className="flex flex-wrap gap-2 p-3 rounded-card bg-surface border border-line">
                  {atividadesSecundarias.map((id) => {
                    const item = ATIVIDADES.find((a) => a.id === id);
                    if (!item) return null;
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-aux font-medium bg-accent/10 border border-accent/30 text-ink shadow-xs"
                      >
                        <span className="text-accent font-semibold num">{item.cnae || 'CNAE'}</span>
                        <span className="max-w-[220px] truncate">{item.nome || item.label}</span>
                        <button
                          type="button"
                          onClick={() => toggleAtividadeSecundaria(id)}
                          aria-label={`Remover ${item.nome || item.label}`}
                          className="p-0.5 hover:bg-accent/20 rounded-full text-ink3 hover:text-ink transition-colors ml-0.5"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3 rounded-card bg-sunken/40 border border-dashed border-line text-center text-aux text-ink3">
                  Nenhuma atividade secundária adicionada. Selecione abaixo até 16 marcadores para seu MEI.
                </div>
              )}

              {/* Caixa de seleção/busca de marcadores */}
              <div className="p-3.5 rounded-card border border-line bg-sunken/40 space-y-3">
                <div className="flex flex-col sm:flex-row gap-2 items-center">
                  <div className="relative flex-1 w-full">
                    <Search className="w-4 h-4 text-ink3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={buscaCnae}
                      onChange={(e) => setBuscaCnae(e.target.value)}
                      placeholder="Buscar por CNAE ou palavra (ex: marmita, cabelo, pintura, frete, informática...)"
                      className="input pl-9 text-body w-full py-1.5"
                    />
                    {buscaCnae && (
                      <button
                        type="button"
                        onClick={() => setBuscaCnae('')}
                        aria-label="Limpar busca"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-ink3 hover:text-ink"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <select
                    value={categoriaCnaeFiltro}
                    onChange={(e) => setCategoriaCnaeFiltro(e.target.value)}
                    className="input w-full sm:w-52 py-1.5 text-aux"
                  >
                    <option value="Todas">Todas as áreas</option>
                    {categoriasCnae.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                {/* Lista de Marcadores Clicáveis */}
                <div className="max-h-60 overflow-y-auto pr-1">
                  <div className="flex flex-wrap gap-1.5">
                    {cnaesFiltrados.map((item) => {
                      const isPrincipal = item.id === atividade;
                      const isSecundaria = atividadesSecundarias.includes(item.id);
                      const limiteAtingido = !isSecundaria && atividadesSecundarias.length >= 16;

                      if (isPrincipal) {
                        return (
                          <span
                            key={item.id}
                            title="Esta é a sua Atividade Principal"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-ctl text-aux bg-sunken text-ink3 border border-line/60 opacity-60 cursor-not-allowed"
                          >
                            <span className="font-semibold num">{item.cnae || 'CNAE'}</span>
                            <span className="truncate max-w-[240px]">{item.nome || item.label}</span>
                            <span className="text-[10px] uppercase font-bold text-ink3 ml-1">(Principal)</span>
                          </span>
                        );
                      }

                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={limiteAtingido}
                          onClick={() => toggleAtividadeSecundaria(item.id)}
                          title={
                            limiteAtingido
                              ? 'Limite de 16 secundárias atingido'
                              : isSecundaria
                              ? 'Clique para desmarcar'
                              : 'Clique para adicionar como secundária'
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-ctl text-aux transition-all text-left ${
                            isSecundaria
                              ? 'bg-accent text-white font-medium shadow-xs border border-accent'
                              : limiteAtingido
                              ? 'bg-card text-ink3 opacity-40 cursor-not-allowed border border-line'
                              : 'bg-card text-ink hover:border-accent/60 hover:bg-accent/5 border border-line cursor-pointer'
                          }`}
                        >
                          {isSecundaria ? (
                            <Check className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Plus className="w-3.5 h-3.5 shrink-0 text-ink3" />
                          )}
                          <span className={isSecundaria ? 'text-white/90 font-semibold num' : 'text-accent font-semibold num'}>
                            {item.cnae || 'CNAE'}
                          </span>
                          <span className="truncate max-w-[240px]">{item.nome || item.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {cnaesFiltrados.length === 0 && (
                    <p className="text-aux text-ink3 py-4 text-center">
                      Nenhum CNAE encontrado para "{buscaCnae}". Tente buscar por outro termo ou selecione "Todas as áreas".
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between text-micro text-ink3 pt-1 border-t border-line/60">
                  <span>{cnaesFiltrados.length} opções disponíveis</span>
                  <span>Limite legal: 1 Principal + até 16 Secundárias</span>
                </div>
              </div>
            </div>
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
                  onChange={async (e) => {
                    try {
                      await salvarPreferencias({ avisos: { [item.id]: e.target.checked } });
                      toast('Preferência de aviso atualizada.');
                    } catch (err) {
                      toast(err?.message || 'Não foi possível salvar a preferência.', 'warn');
                    }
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
              onClick={(e) => definirTema('claro', e)}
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
              onClick={(e) => definirTema('escuro', e)}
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

