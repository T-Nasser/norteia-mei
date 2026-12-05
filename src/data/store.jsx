import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { repository } from './repository';
import { derive } from './selectors';
import { carregarPublicConfig } from './publicConfig';
import { montarPrecoSalvo } from '@/features/precoCerto/calcPrecoCerto';
import { todayISO } from '@/lib/dates';
import { sanitizeSvgSignaturePath } from '@/lib/security';
import {
  authService,
  onboardingService,
  dadosExemploService,
  resumosService,
  empresasService,
  clientesService,
  servicosService,
  receitasService,
  despesasService,
  recibosService,
  notasService,
  importacoesService,
  dasService,
  declaracoesService,
  precosService,
  leadsService,
  missoesService,
  preferenciasService,
} from '@/services/api';

const StoreContext = createContext(null);

const SESSAO_DESLOGADA = {
  logado: false,
  id: null,
  email: '',
  nome: '',
  onboardingConcluido: false,
  modo: 'real',
  temDadosExemplo: false,
  empresa: null,
};

function createEmptyData(company = {}) {
  const hoje = todayISO();
  return {
    company: { ...company, inicioAcompanhamento: hoje.slice(0, 7) },
    clientes: [],
    receitas: [],
    despesas: [],
    notas: [],
    recibos: [],
    servicos: [],
    dasPagamentos: {},
    declaracoes: [],
    orientacoes: {},
    checklist: {},
    notificacoesLidas: [],
    proximosPassosDispensados: [],
    preferencias: { avisos: { das: true, declaracao: true, limite: true, dicas: true }, calendarioBaixadoEm: null },
    importacoes: [],
    leads: [],
    precosSalvos: [],
  };
}

function extrairUsoDerivado(d) {
  if (!d) return repository.getUso();
  return {
    dias: [],
    lancamentos: (d.receitas?.length || 0) + (d.despesas?.length || 0),
    importacoesXML: (d.notas || []).filter((n) => n.origemRegistro === 'xml').length,
    importacoesExtrato: (d.importacoes || []).length,
    dasPagos: Object.keys(d.dasPagamentos || {}).length,
  };
}

export function StoreProvider({ children }) {
  const [sessao, setSessaoState] = useState(() => repository.getSessao());
  const [verificandoSessao, setVerificandoSessao] = useState(true);
  const [publicConfigMeta, setPublicConfigMeta] = useState({
    carregadoDaApi: false,
    avisosGlobais: [],
    checklistMensalItens: [],
  });
  const [publicConfigVersion, setPublicConfigVersion] = useState(0);
  const [publicConfigStatus, setPublicConfigStatus] = useState('loading');
  const [publicConfigErro, setPublicConfigErro] = useState(null);
  const [resumoApi, setResumoApi] = useState(null);
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | loading | ready | error
  const [erro, setErro] = useState(null);
  const dataRef = useRef(null);

  const setSessao = useCallback((s) => {
    const next = s ? { ...SESSAO_DESLOGADA, ...s } : { ...SESSAO_DESLOGADA };
    repository.setSessao(next);
    setSessaoState(next);
  }, []);

  const setDataState = useCallback((updater) => {
    setData((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      dataRef.current = next;
      return next;
    });
  }, []);

  const recarregarPublicConfig = useCallback(async () => {
    setPublicConfigStatus('loading');
    setPublicConfigErro(null);
    try {
      const meta = await carregarPublicConfig();
      setPublicConfigMeta(meta);
      setPublicConfigVersion((v) => v + 1);
      setPublicConfigStatus('ready');
      return meta;
    } catch (err) {
      setPublicConfigErro(
        err?.message || 'Não foi possível carregar as configurações iniciais do servidor.',
      );
      setPublicConfigStatus('error');
      return null;
    }
  }, []);

  // Boot inicial: busca catálogos globais e verifica sessão ativa na API PHP
  useEffect(() => {
    let ativo = true;

    recarregarPublicConfig();

    (async () => {
      try {
        const sessaoApi = await authService.me();
        if (!ativo) return;
        if (sessaoApi?.logado) {
          setSessao(sessaoApi);
        } else {
          repository.limparRastrosSessao();
          setSessaoState({ ...SESSAO_DESLOGADA });
        }
      } catch {
        if (!ativo) return;
        repository.limparRastrosSessao();
        setSessaoState({ ...SESSAO_DESLOGADA });
      } finally {
        if (ativo) setVerificandoSessao(false);
      }
    })();

    return () => {
      ativo = false;
    };
  }, [setSessao, recarregarPublicConfig]);

  const carregar = useCallback(async (s = sessao, filtros = {}) => {
    if (!s?.logado || !s?.onboardingConcluido) {
      setStatus('idle');
      return null;
    }
    setStatus('loading');
    setErro(null);

    try {
      const mes = filtros?.mes;
      const search = filtros?.search;

      const [
        resumoRes,
        empresaRes,
        clientesRes,
        servicosRes,
        receitasRes,
        despesasRes,
        recibosRes,
        notasRes,
        importacoesRes,
        dasRes,
        declaracoesRes,
        precosRes,
        leadsRes,
        preferenciasRes,
      ] = await Promise.all([
        resumosService.obter({ mes }).catch(() => null),
        empresasService.obter().catch(() => s.empresa || {}),
        clientesService.listar({ search }),
        servicosService.listar({ search }),
        receitasService.listar({ mes, search }),
        despesasService.listar({ mes, search }),
        recibosService.listar({ search }),
        notasService.listar({ search }),
        importacoesService.listar(),
        dasService.listar(),
        declaracoesService.listar(),
        precosService.listar({ search }),
        leadsService.listar().catch(() => []),
        preferenciasService.obter().catch(() => ({
          preferencias: { avisos: { das: true, declaracao: true, limite: true, dicas: true }, calendarioBaixadoEm: null },
          orientacoes: {},
          checklist: {},
          notificacoesLidas: [],
          proximosPassosDispensados: [],
          mapasCsv: {},
          transicaoMe: { manualUnlock: false, checklist: null },
        })),
      ]);

      if (preferenciasRes?.mapasCsv) {
        repository.setCsvMapasAll(preferenciasRes.mapasCsv);
      }
      if (preferenciasRes?.transicaoMe) {
        repository.salvarTransicaoME(preferenciasRes.transicaoMe);
      }

      const base = createEmptyData(empresaRes || s.empresa || {});
      const mergedCompany = { ...base.company, ...(s.empresa || {}), ...(empresaRes || {}) };
      if (!mergedCompany.nome && s?.nome) {
        mergedCompany.nome = s.nome;
      }
      if (!s?.nome && mergedCompany.nome) {
        setSessao({ ...s, nome: mergedCompany.nome });
      }
      const montado = {
        ...base,
        company: mergedCompany,
        clientes: clientesRes,
        servicos: servicosRes,
        receitas: receitasRes,
        despesas: despesasRes,
        recibos: recibosRes,
        notas: notasRes,
        importacoes: importacoesRes,
        dasPagamentos: dasRes || {},
        declaracoes: declaracoesRes,
        precosSalvos: precosRes,
        leads: leadsRes,
        orientacoes: preferenciasRes.orientacoes || {},
        checklist: preferenciasRes.checklist || {},
        notificacoesLidas: preferenciasRes.notificacoesLidas || [],
        proximosPassosDispensados: preferenciasRes.proximosPassosDispensados || [],
        preferencias: {
          ...base.preferencias,
          ...(preferenciasRes.preferencias || {}),
          avisos: {
            ...base.preferencias.avisos,
            ...(preferenciasRes.preferencias?.avisos || {}),
          },
        },
      };

      setResumoApi(resumoRes);
      dataRef.current = montado;
      setData(montado);
      setStatus('ready');
      return montado;
    } catch (e) {
      setErro(e?.message || 'Não foi possível carregar seus dados do servidor.');
      setStatus('error');
      return null;
    }
  }, [sessao]);

  const atualizarResumoEmSegundoPlano = useCallback((mes) => {
    resumosService
      .obter({ mes })
      .then((res) => setResumoApi(res))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (verificandoSessao) return;
    carregar(sessao);
  }, [verificandoSessao, sessao?.logado, sessao?.onboardingConcluido, sessao?.email]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onUnauthorized = () => {
      dataRef.current = null;
      setData(null);
      setResumoApi(null);
      repository.limparRastrosSessao();
      setSessaoState({ ...SESSAO_DESLOGADA });
    };
    window.addEventListener('norteia:unauthorized', onUnauthorized);
    return () => window.removeEventListener('norteia:unauthorized', onUnauthorized);
  }, []);

  const actions = useMemo(() => {
    const upsertLocal = (col, item) => {
      const hasId = item?.id !== undefined && item?.id !== null && String(item.id) !== '';
      const targetId = hasId ? String(item.id) : null;
      setDataState((d) => {
        if (!d) return d;
        const list = Array.isArray(d[col]) ? d[col] : [];
        const exists = targetId !== null && list.some((x) => String(x.id) === targetId);
        return {
          ...d,
          [col]: exists
            ? list.map((x) => (String(x.id) === targetId ? { ...x, ...item } : x))
            : [item, ...list],
        };
      });
    };

    const removeLocal = (col, id) => {
      const targetId = String(id);
      setDataState((d) => {
        if (!d) return d;
        return {
          ...d,
          [col]: (d[col] || []).filter((x) => String(x.id) !== targetId),
        };
      });
    };

    const syncSavedItem = async (col, salvo, listarFn) => {
      if (salvo?.id !== undefined && salvo?.id !== null && String(salvo.id) !== '') {
        upsertLocal(col, { ...salvo, isExemplo: false });
        return;
      }
      const listaAtualizada = await listarFn().catch(() => null);
      if (Array.isArray(listaAtualizada)) {
        setDataState((d) => (d ? { ...d, [col]: listaAtualizada } : d));
      }
    };

    const persistirPreferencias = async (patchPayload) => {
      const atualizado = await preferenciasService.salvar(patchPayload);
      setDataState((d) => {
        if (!d) return d;
        return {
          ...d,
          orientacoes: atualizado.orientacoes ?? d.orientacoes,
          checklist: atualizado.checklist ?? d.checklist,
          notificacoesLidas: atualizado.notificacoesLidas ?? d.notificacoesLidas,
          proximosPassosDispensados: atualizado.proximosPassosDispensados ?? d.proximosPassosDispensados,
          preferencias: {
            ...(d.preferencias || {}),
            ...(atualizado.preferencias || {}),
            avisos: {
              ...(d.preferencias?.avisos || {}),
              ...(atualizado.preferencias?.avisos || {}),
            },
          },
        };
      });
      return atualizado;
    };

    return {
      /* ---------------------- Autenticação e Onboarding ---------------------- */
      async entrar(email, options = {}) {
        const sessaoApi = await authService.login({
          email,
          senha: options?.senha || '',
          manterConectado: Boolean(options?.manterConectado),
        });
        setSessao(sessaoApi);
        return sessaoApi;
      },

      async entrarComGoogle(tokenPayload, options = {}) {
        const params =
          typeof tokenPayload === 'string'
            ? { credential: tokenPayload }
            : { ...(tokenPayload || {}) };
        const sessaoApi = await authService.loginWithGoogle({
          ...params,
          manterConectado: Boolean(options?.manterConectado),
        });
        setSessao(sessaoApi);
        return sessaoApi;
      },

      async criarConta(email, options = {}) {
        const sessaoApi = await authService.register({
          nome: options?.nome || '',
          email,
          senha: options?.senha || '',
        });
        const next = {
          ...sessaoApi,
          logado: true,
          onboardingConcluido: Boolean(sessaoApi.onboardingConcluido),
          modo: 'real',
        };
        setSessao(next);
        return next;
      },

      async sair() {
        await authService.logout().catch(() => {});
        dataRef.current = null;
        setData(null);
        setResumoApi(null);
        repository.limparRastrosSessao();
        setSessaoState({ ...SESSAO_DESLOGADA });
      },

      async concluirOnboarding(empresa, escolhaInicial = 'real') {
        const atual = repository.getSessao();
        const empresaCompleta = { ...empresa, email: empresa?.email || atual?.email || '' };
        const s = await onboardingService.concluir(empresaCompleta, escolhaInicial);
        setSessao(s);
        return s;
      },

      async limparDadosExemplo() {
        await dadosExemploService.limpar();
        const atual = repository.getSessao();
        const atualizadoSessao = atual?.temDadosExemplo ? { ...atual, temDadosExemplo: false } : atual;
        if (atualizadoSessao && atual?.temDadosExemplo) {
          setSessao(atualizadoSessao);
        }
        await carregar(atualizadoSessao || sessao);
      },

      async excluirConta() {
        await authService.logout().catch(() => {});
        dataRef.current = null;
        setData(null);
        setResumoApi(null);
        repository.limparRastrosSessao();
        setSessaoState({ ...SESSAO_DESLOGADA });
      },

      async restaurarBackup() {
        throw new Error('A restauração por arquivo JSON local foi substituída pela sincronização em nuvem.');
      },

      /* ---------------------- Buscas filtradas sob demanda ---------------------- */
      async buscarReceitas(filtros = {}) {
        const lista = await receitasService.listar(filtros);
        if (!filtros?.mes && !filtros?.search) {
          setDataState((d) => (d ? { ...d, receitas: lista } : d));
        }
        return lista;
      },
      async buscarDespesas(filtros = {}) {
        const lista = await despesasService.listar(filtros);
        if (!filtros?.mes && !filtros?.search) {
          setDataState((d) => (d ? { ...d, despesas: lista } : d));
        }
        return lista;
      },
      async buscarClientes(filtros = {}) {
        const lista = await clientesService.listar(filtros);
        if (!filtros?.search) {
          setDataState((d) => (d ? { ...d, clientes: lista } : d));
        }
        return lista;
      },

      /* ---------------------- CRUDs reais na API PHP ---------------------- */
      async remove(col, id) {
        if (col === 'clientes') await clientesService.remover(id);
        else if (col === 'servicos') await servicosService.remover(id);
        else if (col === 'receitas') await receitasService.remover(id);
        else if (col === 'despesas') await despesasService.remover(id);
        else if (col === 'recibos') await recibosService.remover(id);
        else if (col === 'notas') await notasService.remover(id);
        else if (col === 'precosSalvos') await precosService.remover(id);
        else throw new Error(`Coleção "${col}" não suportada para remoção.`);

        removeLocal(col, id);
        if (col === 'receitas' || col === 'despesas') atualizarResumoEmSegundoPlano();
      },

      async salvarReceita(r) {
        const payload = {
          comprovanteId: null,
          notaId: null,
          origem: 'nao_sei',
          situacao: 'recebida',
          formaPagamento: 'PIX',
          ...r,
          isExemplo: false,
        };
        const salvo = await receitasService.salvar(payload);
        await syncSavedItem('receitas', salvo, () => receitasService.listar());
        atualizarResumoEmSegundoPlano();
        return salvo;
      },

      async salvarDespesa(r) {
        const payload = {
          comprovanteId: null,
          origem: 'nao_sei',
          situacao: 'paga',
          ...r,
          isExemplo: false,
        };
        const salvo = await despesasService.salvar(payload);
        await syncSavedItem('despesas', salvo, () => despesasService.listar());
        atualizarResumoEmSegundoPlano();
        return salvo;
      },

      async salvarCliente(c) {
        const payload = {
          tipo: 'pessoa',
          doc: '',
          email: '',
          telefone: '',
          cidade: '',
          ...c,
          isExemplo: false,
        };
        const salvo = await clientesService.salvar(payload);
        await syncSavedItem('clientes', salvo, () => clientesService.listar());
        return salvo;
      },

      async salvarServico(s) {
        const salvo = await servicosService.salvar({ ...s, isExemplo: false });
        await syncSavedItem('servicos', salvo, () => servicosService.listar());
        return salvo;
      },

      async salvarRecibo(payload) {
        if (!payload) return null;
        const reciboInput = payload.recibo ? payload.recibo : payload;
        const safeVetor =
          reciboInput.assinaturaTipo === 'desenhada'
            ? sanitizeSvgSignaturePath(reciboInput.assinaturaCanvas || reciboInput.assinatura?.vetor || '')
            : '';

        const res = await recibosService.salvar({
          ...payload,
          recibo: {
            ...reciboInput,
            assinaturaTipo: safeVetor ? 'desenhada' : 'nome',
            assinaturaCanvas: safeVetor,
          },
        });

        const salvo = res.recibo;
        upsertLocal('recibos', { ...salvo, isExemplo: false });
        if (res.receita) {
          upsertLocal('receitas', { ...res.receita, isExemplo: false });
          atualizarResumoEmSegundoPlano();
        } else if (payload.registrarReceita ?? reciboInput.registrarReceita) {
          const receitasAtualizadas = await receitasService.listar().catch(() => null);
          if (receitasAtualizadas) setDataState((d) => (d ? { ...d, receitas: receitasAtualizadas } : d));
          atualizarResumoEmSegundoPlano();
        }
        if (payload.servicoId || reciboInput.servicoId) {
          const sId = payload.servicoId || reciboInput.servicoId;
          setDataState((d) =>
            d
              ? {
                  ...d,
                  servicos: (d.servicos || []).map((s) =>
                    String(s.id) === String(sId) ? { ...s, situacao: 'concluido', dataConclusao: salvo.data } : s,
                  ),
                }
              : d,
          );
        }
        return salvo;
      },

      async cancelarRecibo(id, motivo = '', opcoes = {}) {
        const estornar =
          typeof opcoes === 'object' && opcoes.estornarReceita !== undefined ? opcoes.estornarReceita : true;
        await recibosService.cancelar(id, { motivo, estornarReceita: estornar });
        setDataState((d) => {
          if (!d) return d;
          const lista = d.recibos || [];
          const alvo = lista.find((r) => String(r.id) === String(id));
          const nextReceitas =
            estornar && alvo?.receitaId
              ? (d.receitas || []).filter((r) => String(r.id) !== String(alvo.receitaId))
              : d.receitas;
          return {
            ...d,
            recibos: lista.map((r) =>
              String(r.id) === String(id)
                ? {
                    ...r,
                    situacao: 'cancelado',
                    motivoCancelamento: motivo?.trim() || 'Cancelado pelo usuário',
                    canceladoEm: todayISO(),
                    updatedAt: todayISO(),
                  }
                : r,
            ),
            receitas: nextReceitas,
          };
        });
        if (estornar) atualizarResumoEmSegundoPlano();
      },

      async duplicarRecibo(id) {
        const atual = dataRef.current;
        const orig = (atual?.recibos || []).find((x) => String(x.id) === String(id));
        if (!orig) return null;
        const agora = todayISO();
        const copiaPayload = {
          ...orig,
          id: undefined,
          numero: undefined,
          situacao: 'emitido',
          motivoCancelamento: null,
          data: agora,
          receitaId: null,
          registrarReceita: false,
          historicoEnvios: [],
        };
        const res = await recibosService.salvar(copiaPayload);
        upsertLocal('recibos', { ...res.recibo, isExemplo: false });
        return res.recibo;
      },

      async registrarEnvioRecibo(id, canal) {
        await recibosService.registrarEnvio(id, canal);
        const agora = new Date().toISOString();
        setDataState((d) => {
          if (!d) return d;
          return {
            ...d,
            recibos: (d.recibos || []).map((r) =>
              String(r.id) === String(id)
                ? {
                    ...r,
                    envio: { tipo: canal, dataHora: agora },
                    historicoEnvios: [...(r.historicoEnvios || []), { canal, data: todayISO(), dataHora: agora }],
                    updatedAt: todayISO(),
                  }
                : r,
            ),
          };
        });
      },

      async salvarNotaImportada({ nota, registrarReceita, file }) {
        const res = await notasService.salvar({
          nota,
          registrarReceita,
          origemRegistro: nota?.origemRegistro || 'xml',
          file,
        });
        upsertLocal('notas', { ...res.nota, isExemplo: false });
        if (res.receita) {
          upsertLocal('receitas', { ...res.receita, isExemplo: false });
          atualizarResumoEmSegundoPlano();
        } else if (registrarReceita) {
          const receitasAtualizadas = await receitasService.listar().catch(() => null);
          if (receitasAtualizadas) setDataState((d) => (d ? { ...d, receitas: receitasAtualizadas } : d));
          atualizarResumoEmSegundoPlano();
        }
        return res.nota?.id;
      },

      async removerNota(id, removerReceitaJunto = false) {
        const deveRemover =
          typeof removerReceitaJunto === 'object' && removerReceitaJunto !== null
            ? Boolean(removerReceitaJunto.excluirReceita)
            : Boolean(removerReceitaJunto);
        await notasService.remover(id, { excluirReceita: deveRemover });
        setDataState((d) => {
          if (!d) return d;
          const nota = (d.notas || []).find((n) => String(n.id) === String(id));
          return {
            ...d,
            notas: (d.notas || []).filter((n) => String(n.id) !== String(id)),
            receitas:
              deveRemover && nota?.receitaId
                ? (d.receitas || []).filter((r) => String(r.id) !== String(nota.receitaId))
                : d.receitas,
          };
        });
        if (deveRemover) atualizarResumoEmSegundoPlano();
      },

      async registrarNota({ nota, registrarReceita, servicoId, origemRegistro }) {
        const res = await notasService.salvar({
          nota,
          registrarReceita,
          servicoId,
          origemRegistro,
        });
        upsertLocal('notas', { ...res.nota, isExemplo: false });
        if (res.receita) {
          upsertLocal('receitas', { ...res.receita, isExemplo: false });
        } else if (registrarReceita) {
          const receitasAtualizadas = await receitasService.listar().catch(() => null);
          if (receitasAtualizadas) setDataState((d) => (d ? { ...d, receitas: receitasAtualizadas } : d));
        }
        if (servicoId) {
          setDataState((d) =>
            d
              ? {
                  ...d,
                  servicos: (d.servicos || []).map((s) =>
                    String(s.id) === String(servicoId)
                      ? { ...s, situacao: 'concluido', dataConclusao: res.nota?.data || nota.data }
                      : s,
                  ),
                }
              : d,
          );
        }
        atualizarResumoEmSegundoPlano();
        return res.nota?.id;
      },

      async importarExtrato({ itens, conta, banco }) {
        const res = await importacoesService.importar({ itens, conta, banco });
        const [receitasAtualizadas, despesasAtualizadas, importacoesAtualizadas] = await Promise.all([
          receitasService.listar().catch(() => null),
          despesasService.listar().catch(() => null),
          importacoesService.listar().catch(() => null),
        ]);
        setDataState((d) => {
          if (!d) return d;
          return {
            ...d,
            receitas: receitasAtualizadas || [...(res.receitas || []), ...(d.receitas || [])],
            despesas: despesasAtualizadas || [...(res.despesas || []), ...(d.despesas || [])],
            importacoes: importacoesAtualizadas || (res.importacao ? [res.importacao, ...(d.importacoes || [])] : d.importacoes),
          };
        });
        atualizarResumoEmSegundoPlano();
        return res;
      },

      async marcarDasPago(key, info) {
        const salvo = await dasService.marcarPago(key, info);
        setDataState((d) =>
          d
            ? {
                ...d,
                dasPagamentos: {
                  ...(d.dasPagamentos || {}),
                  [key]: {
                    ...info,
                    id: salvo?.id ?? salvo?.ID_PAGAMENTO_DAS ?? info?.id ?? null,
                    isExemplo: false,
                  },
                },
              }
            : d,
        );
        atualizarResumoEmSegundoPlano();
      },

      async desmarcarDasPago(key) {
        await dasService.desmarcarPago(key);
        setDataState((d) => {
          if (!d) return d;
          const p = { ...(d.dasPagamentos || {}) };
          delete p[key];
          return { ...d, dasPagamentos: p };
        });
        atualizarResumoEmSegundoPlano();
      },

      async salvarDeclaracao(dec) {
        const salvo = await declaracoesService.salvar({ ...dec, isExemplo: false });
        setDataState((d) =>
          d
            ? {
                ...d,
                declaracoes: [salvo, ...(d.declaracoes || []).filter((x) => Number(x.ano) !== Number(salvo.ano))],
              }
            : d,
        );
        return salvo;
      },

      async definirOrientacao(id, valor) {
        setDataState((d) =>
          d ? { ...d, orientacoes: { ...(d.orientacoes || {}), [id]: valor } } : d,
        );
        return missoesService.salvar({
          tipo: 'orientacao',
          chaveItem: id,
          tipoRegistro: 'ORIENTACAO',
          valor: String(valor),
        });
      },

      async marcarChecklist(mk, item, valor) {
        const concluido = Boolean(valor);
        setDataState((d) =>
          d
            ? {
                ...d,
                checklist: {
                  ...(d.checklist || {}),
                  [mk]: { ...((d.checklist || {})[mk] || {}), [item]: concluido },
                },
              }
            : d,
        );
        return missoesService.salvar({
          tipo: 'checklist_mensal',
          codigo: item,
          competencia: mk,
          concluido,
        });
      },

      async marcarNotificacoesLidas(ids) {
        const listaIds = Array.isArray(ids) ? ids : [];
        setDataState((d) =>
          d
            ? {
                ...d,
                notificacoesLidas: Array.from(new Set([...(d.notificacoesLidas || []), ...listaIds])),
              }
            : d,
        );
        return Promise.all(
          listaIds.map((id) =>
            missoesService.salvar({
              tipo: 'orientacao',
              chaveItem: id,
              tipoRegistro: 'NOTIFICACAO_LIDA',
              valor: '1',
            }),
          ),
        );
      },

      async dispensarPasso(id) {
        setDataState((d) =>
          d
            ? {
                ...d,
                proximosPassosDispensados: Array.from(new Set([...(d.proximosPassosDispensados || []), id])),
              }
            : d,
        );
        return missoesService.salvar({
          tipo: 'orientacao',
          chaveItem: id,
          tipoRegistro: 'PASSO_DISPENSADO',
          valor: '1',
        });
      },

      async restaurarPasso(id) {
        setDataState((d) =>
          d
            ? {
                ...d,
                proximosPassosDispensados: (d.proximosPassosDispensados || []).filter((item) => item !== id),
              }
            : d,
        );
        return missoesService.salvar({
          tipo: 'orientacao',
          chaveItem: id,
          tipoRegistro: 'PASSO_DISPENSADO',
          valor: '0',
        });
      },

      async salvarPreferencias(p) {
        const atual = dataRef.current?.preferencias || {};
        return persistirPreferencias({
          preferencias: {
            ...atual,
            ...p,
            avisos: { ...(atual.avisos || {}), ...(p.avisos || {}) },
          },
        });
      },

      async salvarEmpresa(c) {
        const atualizada = await empresasService.salvar(c);
        setDataState((d) => (d ? { ...d, company: { ...d.company, ...atualizada } } : d));
        const s = repository.getSessao();
        setSessao({
          ...s,
          nome: atualizada?.nome || s?.nome || '',
          empresa: { ...(s.empresa || {}), ...atualizada },
        });
        atualizarResumoEmSegundoPlano();
        return atualizada;
      },

      async registrarLead(lead) {
        const salvo = await leadsService.criar(lead);
        upsertLocal('leads', { ...salvo, isExemplo: false });
        return salvo;
      },

      async salvarPrecoCerto(dados) {
        const calculado = montarPrecoSalvo({ ...dados }, todayISO());
        const salvo = await precosService.salvar({ ...calculado, id: dados.id || undefined, isExemplo: false });
        await syncSavedItem('precosSalvos', salvo, () => precosService.listar());
        if (!dataRef.current?.preferencias?.jaSalvouPrecoCerto) {
          persistirPreferencias({
            preferencias: { ...(dataRef.current?.preferencias || {}), jaSalvouPrecoCerto: true },
          }).catch(() => {});
        }
        return salvo;
      },

      async duplicarPrecoCerto(id) {
        const lista = dataRef.current?.precosSalvos || [];
        const orig = lista.find((x) => String(x.id) === String(id));
        if (!orig) return null;
        const matsClone = (orig.itensMaterial || orig.materiais || []).map((m) => ({ ...m }));
        const calculado = montarPrecoSalvo(
          {
            ...orig,
            id: undefined,
            nome: `${orig.nome} (cópia)`,
            itensMaterial: matsClone,
            materiais: matsClone,
          },
          todayISO(),
        );
        const copia = await precosService.salvar({ ...calculado, id: undefined, isExemplo: false });
        await syncSavedItem('precosSalvos', copia, () => precosService.listar());
        return copia;
      },

      async removerPrecoCerto(id) {
        await precosService.remover(id);
        removeLocal('precosSalvos', id);
      },
    };
  }, [setSessao, setDataState, carregar, sessao, atualizarResumoEmSegundoPlano]);

  const derived = useMemo(() => {
    if (!data) return null;
    return derive(data);
  }, [data, publicConfigVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  const usoStats = useMemo(() => extrairUsoDerivado(data), [data]);

  const value = useMemo(
    () => ({
      sessao,
      verificandoSessao,
      publicConfigMeta,
      publicConfigVersion,
      publicConfigStatus,
      publicConfigErro,
      recarregarPublicConfig,
      resumoApi,
      usoStats,
      data,
      derived,
      status,
      erro,
      recarregar: () => carregar(sessao),
      ...actions,
    }),
    [
      sessao,
      verificandoSessao,
      publicConfigMeta,
      publicConfigVersion,
      publicConfigStatus,
      publicConfigErro,
      recarregarPublicConfig,
      resumoApi,
      usoStats,
      data,
      derived,
      status,
      erro,
      actions,
      carregar,
    ],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);
