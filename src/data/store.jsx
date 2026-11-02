import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { repository } from './repository';
import { createDemoData, createEmptyData, createDemoPrecosSalvos, DEMO_COMPANY } from './mock';
import { derive } from './selectors';
import { montarPrecoSalvo } from '@/features/precoCerto/calcPrecoCerto';
import { uid } from '@/lib/format';
import { todayISO } from '@/lib/dates';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  // Garante que todo novo acesso ao site comece deslogado na tela de login (/entrar)
  const [sessao, setSessaoState] = useState(() => {
    const salvo = repository.getSessao();
    const inicial = { ...(salvo || {}), logado: false };
    repository.setSessao(inicial);
    return inicial;
  });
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
      } else if (!Array.isArray(d.precosSalvos)) {
        d = {
          ...d,
          precosSalvos: s.modo === 'demo' ? createDemoPrecosSalvos() : [],
        };
        await repository.salvarDados(s.modo, d);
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
      entrar(email) {
        const s = repository.getSessao();
        const mesmoUsuario = s?.email && s.email.toLowerCase() === email.toLowerCase();
        setSessao({
          ...(s || {}),
          logado: true,
          email,
          onboardingConcluido: true,
          modo: mesmoUsuario && s?.modo ? s.modo : 'demo',
        });
      },
      criarConta(email) {
        setSessao({ logado: true, email, onboardingConcluido: false, modo: 'real' });
      },
      verDemonstracao() {
        setSessao({ logado: true, email: DEMO_COMPANY.email, onboardingConcluido: true, modo: 'demo', empresa: null });
      },
      sair() {
        const s = repository.getSessao();
        setData(null);
        setSessao(s ? { ...s, logado: false } : null);
      },
      async concluirOnboarding(empresa, modo) {
        const s = { ...repository.getSessao(), onboardingConcluido: true, modo, empresa };
        const d = modo === 'demo' ? createDemoData({ ...DEMO_COMPANY, ...empresa }) : createEmptyData(empresa);
        await repository.salvarDados(modo, d);
        setSessao(s);
      },
      async trocarModo(modo) {
        const s = repository.getSessao();
        if (s.modo === modo) return;
        const existente = await repository.carregarDados(modo);
        if (!existente) {
          const empresa = s.empresa || dataRef.current?.company;
          const d = modo === 'demo' ? createDemoData({ ...DEMO_COMPANY, ...(empresa || {}) }) : createEmptyData(empresa || {});
          await repository.salvarDados(modo, d);
        }
        setSessao({ ...s, modo });
      },
      async excluirConta() {
        await repository.apagarTudo();
        setData(null);
        setSessao(null);
      },
      async restaurarBackup(obj) {
        if (!obj || obj.app !== 'norteia-mei' || !obj.dados?.company) throw new Error('Este arquivo não é uma cópia de segurança do Norteia MEI.');
        const d = { ...createEmptyData(obj.dados.company), ...obj.dados };
        update(() => d);
      },

      /* Coleções */
      upsert,
      remove,
      salvarReceita(r) {
        const item = { comprovanteId: null, notaId: null, origem: 'nao_sei', situacao: 'recebida', ...r, id: r.id || uid('r') };
        upsert('receitas', item);
        if (!r.id) repository.registrarUso('lancamentos');
        return item;
      },
      salvarDespesa(r) {
        const item = { comprovanteId: null, origem: 'nao_sei', situacao: 'paga', ...r, id: r.id || uid('d') };
        upsert('despesas', item);
        if (!r.id) repository.registrarUso('lancamentos');
        return item;
      },
      salvarCliente(c) {
        const item = { tipo: 'pessoa', doc: '', email: '', telefone: '', cidade: '', ...c, id: c.id || uid('c') };
        upsert('clientes', item);
        return item;
      },
      salvarServico(s) {
        const item = { ...s, id: s.id || uid('s') };
        upsert('servicos', item);
        return item;
      },
      /** Registra nota importada/manual; opcionalmente lança a receita e atualiza o serviço ligado. */
      registrarNota({ nota, registrarReceita, servicoId, origemRegistro }) {
        const notaId = uid('n');
        const receitaId = registrarReceita ? uid('r') : null;
        update((d) => {
          const next = { ...d, notas: [{ ...nota, id: notaId, situacao: 'emitida', origemRegistro, receitaId }, ...d.notas] };
          if (registrarReceita) {
            next.receitas = [{ id: receitaId, data: nota.data, valor: nota.valor, descricao: nota.descricao || `Nota ${nota.numero}`, clienteId: nota.clienteId, situacao: 'recebida', origem: 'nao_sei', notaId, comprovanteId: null }, ...d.receitas];
          }
          if (servicoId) next.servicos = d.servicos.map((s) => (s.id === servicoId ? { ...s, situacao: 'concluido', dataConclusao: nota.data } : s));
          return next;
        });
        if (origemRegistro === 'importada') repository.registrarUso('importacoesXML');
        return notaId;
      },
      importarExtrato({ itens, conta, banco }) {
        update((d) => {
          const rec = [];
          const desp = [];
          for (const t of itens) {
            const base = { id: uid(t.valor > 0 ? 'r' : 'd'), data: t.data, valor: Math.abs(t.valor), descricao: t.descricao, origem: conta, comprovanteId: null, extratoId: t.id };
            if (t.valor > 0) rec.push({ ...base, clienteId: null, situacao: 'recebida', notaId: null });
            else desp.push({ ...base, categoria: t.categoria || 'Outros', situacao: 'paga' });
          }
          return {
            ...d,
            receitas: [...rec, ...d.receitas],
            despesas: [...desp, ...d.despesas],
            importacoes: [{ id: uid('imp'), tipo: 'extrato', data: todayISO(), banco, conta, entradas: rec.length, saidas: desp.length, ids: itens.map((i) => i.id) }, ...(d.importacoes || [])],
          };
        });
        repository.registrarUso('importacoesExtrato');
      },
      marcarDasPago(key, info) {
        update((d) => ({ ...d, dasPagamentos: { ...d.dasPagamentos, [key]: info } }));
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
        update((d) => ({ ...d, declaracoes: [dec, ...d.declaracoes.filter((x) => x.ano !== dec.ano)] }));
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
      salvarPreferencias(p) {
        update((d) => ({ ...d, preferencias: { ...d.preferencias, ...p, avisos: { ...d.preferencias?.avisos, ...(p.avisos || {}) } } }));
      },
      salvarEmpresa(c) {
        update((d) => ({ ...d, company: { ...d.company, ...c } }));
        const s = repository.getSessao();
        setSessao({ ...s, empresa: { ...(s.empresa || {}), ...c } });
      },
      registrarLead(lead) {
        update((d) => ({ ...d, leads: [{ ...lead, id: uid('lead'), data: todayISO() }, ...(d.leads || [])] }));
      },
      salvarPrecoCerto(dados) {
        const id = dados.id || uid('pc');
        const item = montarPrecoSalvo({ ...dados, id }, todayISO());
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
          copia = montarPrecoSalvo(
            {
              ...orig,
              id: uid('pc'),
              nome: `${orig.nome} (cópia)`,
              materiais: (orig.materiais || []).map((m) => ({ ...m })),
            },
            todayISO(),
          );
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

