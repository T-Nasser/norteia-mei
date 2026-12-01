import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { repository } from './repository';
import { createDemoData, createEmptyData, createDemoPrecosSalvos, DEMO_COMPANY } from './mock';
import { derive } from './selectors';
import { montarPrecoSalvo } from '@/features/precoCerto/calcPrecoCerto';
import { uid } from '@/lib/format';
import { todayISO } from '@/lib/dates';
import { sanitizeBackupPayload, sanitizeSvgSignaturePath } from '@/lib/security';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  // Restaura a sessão persistida para manter o usuário autenticado ao recarregar a página
  const [sessao, setSessaoState] = useState(() => repository.getSessao());
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | loading | ready | error
  const [erro, setErro] = useState(null);
  const saveTimer = useRef(null);
  const dataRef = useRef(null);

  const setSessao = useCallback((s) => {
    repository.setSessao(s);
    setSessaoState(s);
  }, []);

  const carregar = useCallback(async (s = sessao) => {
    if (!s?.logado || !s?.onboardingConcluido) { setStatus('idle'); return; }
    setStatus('loading');
    setErro(null);
    try {
      let d = await repository.carregarDados(s.modo);
      if (!d) {
        d = s.modo === 'demo' ? createDemoData(s.empresa ? { ...DEMO_COMPANY, ...s.empresa } : DEMO_COMPANY) : createEmptyData(s.empresa || {});
        await repository.salvarDados(s.modo, d);
      } else {
        let mudou = false;
        let novoD = { ...d };
        if (!Array.isArray(d.precosSalvos)) {
          novoD.precosSalvos = s.modo === 'demo' ? createDemoPrecosSalvos() : [];
          mudou = true;
        }
        if (!Array.isArray(d.recibos)) {
          novoD.recibos = s.modo === 'demo' ? createDemoData().recibos : [];
          mudou = true;
        }
        if (mudou) {
          d = novoD;
          await repository.salvarDados(s.modo, d);
        }
      }
      dataRef.current = d;
      setData(d);
      setStatus('ready');
      repository.registrarUso('dia');
    } catch (e) {
      setErro(e.message);
      setStatus('error');
    }
  }, [sessao]);

  useEffect(() => { carregar(sessao); }, [sessao?.logado, sessao?.onboardingConcluido, sessao?.modo]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onUnauthorized = () => {
      clearTimeout(saveTimer.current);
      dataRef.current = null;
      setData(null);
      repository.limparRastrosSessao();
      setSessaoState({ logado: false, email: '', onboardingConcluido: false, modo: 'real', empresa: null });
    };
    window.addEventListener('norteia:unauthorized', onUnauthorized);
    return () => window.removeEventListener('norteia:unauthorized', onUnauthorized);
  }, []);

  /** Atualização imutável + gravação com pequeno atraso (agrupa várias mudanças). */
  const update = useCallback((recipe) => {
    setData((prev) => {
      const next = recipe(prev);
      dataRef.current = next;
      clearTimeout(saveTimer.current);
      const modo = repository.getSessao()?.modo;
      saveTimer.current = setTimeout(() => repository.salvarDados(modo, next), 150);
      return next;
    });
  }, []);

  const actions = useMemo(() => {
    const upsert = (col, item) =>
      update((d) => {
        const exists = d[col].some((x) => x.id === item.id);
        return { ...d, [col]: exists ? d[col].map((x) => (x.id === item.id ? { ...x, ...item } : x)) : [item, ...d[col]] };
      });
    const remove = (col, id) => update((d) => ({ ...d, [col]: d[col].filter((x) => x.id !== id) }));

    return {
      /* Sessão */
      entrar(email, options = {}) {
        const s = repository.getSessao();
        setSessao({
          ...(s || {}),
          logado: true,
          email,
          manterConectado: Boolean(options?.manterConectado),
          onboardingConcluido: true,
          modo: 'real',
        });
      },
      criarConta(email) {
        setSessao({ logado: true, email, onboardingConcluido: false, modo: 'real' });
      },
      sair() {
        clearTimeout(saveTimer.current);
        dataRef.current = null;
        setData(null);
        repository.limparRastrosSessao();
        setSessaoState({ logado: false, email: '', onboardingConcluido: false, modo: 'real', empresa: null });
      },
      async concluirOnboarding(empresa, escolhaInicial = 'real') {
        const usarExemplo = escolhaInicial === 'exemplo' || escolhaInicial === 'demo';
        const s = { ...repository.getSessao(), onboardingConcluido: true, modo: 'real', empresa };
        const d = usarExemplo ? createDemoData({ ...DEMO_COMPANY, ...empresa }) : createEmptyData(empresa);
        await repository.salvarDados('real', d);
        setSessao(s);
      },
      limparDadosExemplo() {
        update((d) => {
          if (!d) return d;
          const nextDas = {};
          for (const [k, val] of Object.entries(d.dasPagamentos || {})) {
            if (!val?.isExemplo) {
              nextDas[k] = val;
            }
          }
          return {
            ...d,
            clientes: (d.clientes || []).filter((x) => !x?.isExemplo),
            receitas: (d.receitas || []).filter((x) => !x?.isExemplo),
            despesas: (d.despesas || []).filter((x) => !x?.isExemplo),
            notas: (d.notas || []).filter((x) => !x?.isExemplo),
            recibos: (d.recibos || []).filter((x) => !x?.isExemplo),
            servicos: (d.servicos || []).filter((x) => !x?.isExemplo),
            declaracoes: (d.declaracoes || []).filter((x) => !x?.isExemplo),
            precosSalvos: (d.precosSalvos || []).filter((x) => !x?.isExemplo),
            importacoes: (d.importacoes || []).filter((x) => !x?.isExemplo),
            leads: (d.leads || []).filter((x) => !x?.isExemplo),
            dasPagamentos: nextDas,
          };
        });
      },
      async excluirConta() {
        await repository.apagarTudo();
        setData(null);
        setSessao(null);
      },
      async restaurarBackup(obj) {
        const safeObj = sanitizeBackupPayload(obj);
        const d = { ...createEmptyData(safeObj.dados.company), ...safeObj.dados };
        update(() => d);
      },

      /* Coleções */
      upsert,
      remove,
      salvarReceita(r) {
        const item = { comprovanteId: null, notaId: null, origem: 'nao_sei', situacao: 'recebida', formaPagamento: 'PIX', ...r, isExemplo: false, id: r.id || uid('r') };
        upsert('receitas', item);
        if (!r.id) repository.registrarUso('lancamentos');
        return item;
      },
      salvarDespesa(r) {
        const item = { comprovanteId: null, origem: 'nao_sei', situacao: 'paga', ...r, isExemplo: false, id: r.id || uid('d') };
        upsert('despesas', item);
        if (!r.id) repository.registrarUso('lancamentos');
        return item;
      },
      salvarCliente(c) {
        const item = { tipo: 'pessoa', doc: '', email: '', telefone: '', cidade: '', ...c, isExemplo: false, id: c.id || uid('c') };
        upsert('clientes', item);
        return item;
      },
      salvarServico(s) {
        const item = { ...s, isExemplo: false, id: s.id || uid('s') };
        upsert('servicos', item);
        return item;
      },
      /* Recibos (Seção 3 e 7) */
      salvarRecibo(payload) {
        let salvo = null;
        if (!payload) return null;
        const recibo = payload.recibo ? payload.recibo : payload;
        const registrarReceita =
          payload.registrarReceita !== undefined
            ? payload.registrarReceita
            : recibo.registrarReceita !== undefined
            ? recibo.registrarReceita
            : true;
        const servicoId = payload.servicoId || recibo.servicoId || null;

        update((d) => {
          const lista = Array.isArray(d.recibos) ? d.recibos : [];
          const agora = todayISO();
          const exists = recibo.id && lista.some((x) => x.id === recibo.id);

          let numero = recibo.numero;
          if (!numero) {
            const maior = lista.reduce((max, r) => Math.max(max, Number(r.numero) || 0), 0);
            numero = maior + 1;
          }

          let receitaId = recibo.receitaId || null;
          let nextReceitas = d.receitas || [];

          if (registrarReceita && !receitaId) {
            receitaId = uid('r');
            const novaReceita = {
              id: receitaId,
              data: recibo.data || agora,
              valor: Number(recibo.valor) || 0,
              descricao: recibo.descricao || `Recibo #${String(numero).padStart(4, '0')}`,
              clienteId: recibo.clienteId || null,
              situacao: 'recebida',
              origem: 'nao_sei',
              formaPagamento: recibo.formaPagamento || 'PIX',
              reciboId: recibo.id || null,
              comprovanteId: null,
              isExemplo: false,
            };
            nextReceitas = [novaReceita, ...nextReceitas];
          }

          const safeVetor =
            recibo.assinaturaTipo === 'desenhada'
              ? sanitizeSvgSignaturePath(recibo.assinaturaCanvas || recibo.assinatura?.vetor || '')
              : '';
          const usaDesenhada = Boolean(safeVetor);

          const item = {
            situacao: 'emitido',
            motivoCancelamento: null,
            formaPagamento: 'Pix',
            tipo: 'total',
            pronomeRecebimento: 'recebi',
            historicoEnvios: [],
            createdAt: agora,
            ...recibo,
            assinaturaTipo: usaDesenhada ? 'desenhada' : 'nome',
            assinaturaCanvas: safeVetor,
            assinatura: {
              tipo: usaDesenhada ? 'desenhada' : 'digitada',
              vetor: safeVetor || null,
              imagem: null,
            },
            isExemplo: false,
            id: recibo.id || uid('rec'),
            numero,
            receitaId,
            updatedAt: agora,
          };

          if (receitaId && nextReceitas !== d.receitas) {
            nextReceitas = nextReceitas.map((r) => (r.id === receitaId ? { ...r, reciboId: item.id } : r));
          }

          salvo = item;
          const nextRecibos = exists
            ? lista.map((x) => (x.id === item.id ? item : x))
            : [item, ...lista];

          let nextServicos = d.servicos || [];
          if (servicoId) {
            nextServicos = nextServicos.map((s) => (s.id === servicoId ? { ...s, situacao: 'concluido', dataConclusao: item.data } : s));
          }

          return {
            ...d,
            recibos: nextRecibos,
            receitas: nextReceitas,
            servicos: nextServicos,
          };
        });
        return salvo;
      },
      cancelarRecibo(id, motivo = '', opcoes = {}) {
        update((d) => {
          const lista = Array.isArray(d.recibos) ? d.recibos : [];
          const alvo = lista.find((r) => r.id === id);
          const estornar =
            typeof opcoes === 'object' && opcoes.estornarReceita !== undefined
              ? opcoes.estornarReceita
              : true;

          let nextReceitas = d.receitas || [];
          if (estornar && alvo?.receitaId) {
            nextReceitas = nextReceitas.filter((r) => r.id !== alvo.receitaId);
          }

          return {
            ...d,
            recibos: lista.map((r) =>
              r.id === id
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
      },
      duplicarRecibo(id) {
        let copia = null;
        update((d) => {
          const lista = Array.isArray(d.recibos) ? d.recibos : [];
          const orig = lista.find((x) => x.id === id);
          if (!orig) return d;
          const maior = lista.reduce((max, r) => Math.max(max, Number(r.numero) || 0), 0);
          const agora = todayISO();
          copia = {
            ...orig,
            isExemplo: false,
            id: uid('rec'),
            numero: maior + 1,
            situacao: 'emitido',
            motivoCancelamento: null,
            data: agora,
            receitaId: null,
            historicoEnvios: [],
            createdAt: agora,
            updatedAt: agora,
          };
          return {
            ...d,
            recibos: [copia, ...lista],
          };
        });
        return copia;
      },
      registrarEnvioRecibo(id, canal) {
        const agora = new Date().toISOString();
        update((d) => ({
          ...d,
          recibos: (d.recibos || []).map((r) =>
            r.id === id
              ? {
                  ...r,
                  envio: { tipo: canal, dataHora: agora },
                  historicoEnvios: [
                    ...(r.historicoEnvios || []),
                    { canal, data: todayISO(), dataHora: agora },
                  ],
                  updatedAt: todayISO(),
                }
              : r,
          ),
        }));
      },
      /** Registra nota importada; opcionalmente lança a receita e guarda arquivo comprovante. */
      salvarNotaImportada({ nota, registrarReceita, file }) {
        const notaId = uid('n');
        let comprovanteId = null;
        if (file) {
          comprovanteId = uid('arq');
          repository.salvarArquivo(comprovanteId, file);
        }
        const receitaId = registrarReceita ? uid('r') : null;
        update((d) => {
          const item = {
            ...nota,
            isExemplo: false,
            id: notaId,
            situacao: 'emitida',
            origemRegistro: nota.origemRegistro || 'xml',
            receitaId,
            comprovanteId,
          };
          const nextNotas = [item, ...(d.notas || [])];
          let nextReceitas = d.receitas;
          if (registrarReceita) {
            nextReceitas = [
              {
                id: receitaId,
                data: nota.data,
                valor: Number(nota.valor) || 0,
                descricao: nota.descricao || `Nota #${nota.numero}`,
                clienteId: nota.clienteId || null,
                situacao: 'recebida',
                origem: 'nao_sei',
                notaId,
                comprovanteId,
                isExemplo: false,
              },
              ...d.receitas,
            ];
          }
          return {
            ...d,
            notas: nextNotas,
            receitas: nextReceitas,
          };
        });
        if (nota.origemRegistro === 'xml') repository.registrarUso('importacoesXML');
        return notaId;
      },
      removerNota(id, removerReceitaJunto = false) {
        update((d) => {
          const nota = (d.notas || []).find((n) => n.id === id);
          const nextNotas = (d.notas || []).filter((n) => n.id !== id);
          const deveRemover =
            typeof removerReceitaJunto === 'object' && removerReceitaJunto !== null
              ? Boolean(removerReceitaJunto.excluirReceita)
              : Boolean(removerReceitaJunto);
          let nextReceitas = d.receitas;
          if (deveRemover && nota?.receitaId) {
            nextReceitas = (d.receitas || []).filter((r) => r.id !== nota.receitaId);
          }
          return {
            ...d,
            notas: nextNotas,
            receitas: nextReceitas,
          };
        });
      },
      /** Registra nota (compatibilidade anterior) */
      registrarNota({ nota, registrarReceita, servicoId, origemRegistro }) {
        const notaId = uid('n');
        const receitaId = registrarReceita ? uid('r') : null;
        update((d) => {
          const next = { ...d, notas: [{ ...nota, isExemplo: false, id: notaId, situacao: 'emitida', origemRegistro, receitaId }, ...d.notas] };
          if (registrarReceita) {
            next.receitas = [{ id: receitaId, data: nota.data, valor: nota.valor, descricao: nota.descricao || `Nota ${nota.numero}`, clienteId: nota.clienteId, situacao: 'recebida', origem: 'nao_sei', notaId, comprovanteId: null, isExemplo: false }, ...d.receitas];
          }
          if (servicoId) next.servicos = d.servicos.map((s) => (s.id === servicoId ? { ...s, situacao: 'concluido', dataConclusao: nota.data } : s));
          return next;
        });
        if (origemRegistro === 'importada' || origemRegistro === 'xml') repository.registrarUso('importacoesXML');
        return notaId;
      },
      importarExtrato({ itens, conta, banco }) {
        update((d) => {
          const rec = [];
          const desp = [];
          for (const t of itens) {
            const base = { id: uid(t.valor > 0 ? 'r' : 'd'), data: t.data, valor: Math.abs(t.valor), descricao: t.descricao, origem: conta, comprovanteId: null, extratoId: t.id, isExemplo: false };
            if (t.valor > 0) rec.push({ ...base, clienteId: null, situacao: 'recebida', notaId: null });
            else desp.push({ ...base, categoria: t.categoria || 'Outros', situacao: 'paga' });
          }
          return {
            ...d,
            receitas: [...rec, ...d.receitas],
            despesas: [...desp, ...d.despesas],
            importacoes: [{ id: uid('imp'), tipo: 'extrato', data: todayISO(), banco, conta, entradas: rec.length, saidas: desp.length, ids: itens.map((i) => i.id), isExemplo: false }, ...(d.importacoes || [])],
          };
        });
        repository.registrarUso('importacoesExtrato');
      },
      marcarDasPago(key, info) {
        update((d) => ({ ...d, dasPagamentos: { ...d.dasPagamentos, [key]: { ...info, isExemplo: false } } }));
        repository.registrarUso('dasPagos');
      },
      desmarcarDasPago(key) {
        update((d) => {
          const p = { ...d.dasPagamentos };
          delete p[key];
          return { ...d, dasPagamentos: p };
        });
      },
      salvarDeclaracao(dec) {
        update((d) => ({ ...d, declaracoes: [{ ...dec, isExemplo: false }, ...d.declaracoes.filter((x) => x.ano !== dec.ano)] }));
      },
      definirOrientacao(id, valor) {
        update((d) => ({ ...d, orientacoes: { ...d.orientacoes, [id]: valor } }));
      },
      marcarChecklist(mk, item, valor) {
        update((d) => ({ ...d, checklist: { ...d.checklist, [mk]: { ...(d.checklist?.[mk] || {}), [item]: valor } } }));
      },
      marcarNotificacoesLidas(ids) {
        update((d) => ({ ...d, notificacoesLidas: Array.from(new Set([...(d.notificacoesLidas || []), ...ids])) }));
      },
      dispensarPasso(id) {
        update((d) => ({ ...d, proximosPassosDispensados: [...(d.proximosPassosDispensados || []), id] }));
      },
      restaurarPasso(id) {
        update((d) => ({
          ...d,
          proximosPassosDispensados: (d.proximosPassosDispensados || []).filter((item) => item !== id),
        }));
      },
      salvarPreferencias(p) {
        update((d) => ({ ...d, preferencias: { ...d.preferencias, ...p, avisos: { ...d.preferencias?.avisos, ...(p.avisos || {}) } } }));
      },
      salvarEmpresa(c) {
        update((d) => ({ ...d, company: { ...d.company, ...c } }));
        const s = repository.getSessao();
        setSessao({ ...s, empresa: { ...(s.empresa || {}), ...c } });
      },
      registrarLead(lead) {
        update((d) => ({ ...d, leads: [{ ...lead, isExemplo: false, id: uid('lead'), data: todayISO() }, ...(d.leads || [])] }));
      },
      salvarPrecoCerto(dados) {
        const id = dados.id || uid('pc');
        const item = { ...montarPrecoSalvo({ ...dados, id }, todayISO()), isExemplo: false };
        update((d) => {
          const lista = Array.isArray(d.precosSalvos) ? d.precosSalvos : [];
          const exists = lista.some((x) => x.id === item.id);
          const nextLista = exists
            ? lista.map((x) => (x.id === item.id ? { ...x, ...item } : x))
            : [item, ...lista];
          return {
            ...d,
            precosSalvos: nextLista,
            preferencias: { ...(d.preferencias || {}), jaSalvouPrecoCerto: true },
          };
        });
        return item;
      },
      duplicarPrecoCerto(id) {
        let copia = null;
        update((d) => {
          const lista = Array.isArray(d.precosSalvos) ? d.precosSalvos : [];
          const orig = lista.find((x) => x.id === id);
          if (!orig) return d;
          copia = {
            ...montarPrecoSalvo(
              {
                ...orig,
                id: uid('pc'),
                nome: `${orig.nome} (cópia)`,
                materiais: (orig.materiais || []).map((m) => ({ ...m })),
              },
              todayISO(),
            ),
            isExemplo: false,
          };
          return {
            ...d,
            precosSalvos: [copia, ...lista],
          };
        });
        return copia;
      },
      removerPrecoCerto(id) {
        update((d) => ({
          ...d,
          precosSalvos: (d.precosSalvos || []).filter((x) => x.id !== id),
        }));
      },
    };
  }, [update, setSessao]);

  const derived = useMemo(() => (data ? derive(data) : null), [data]);

  const value = useMemo(() => ({ sessao, data, derived, status, erro, recarregar: () => carregar(sessao), ...actions }), [sessao, data, derived, status, erro, actions, carregar]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);

