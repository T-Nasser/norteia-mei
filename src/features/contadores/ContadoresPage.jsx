import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Building2, MessageCircle, Globe, MapPin, Megaphone, ShieldCheck, CheckCircle2,
} from 'lucide-react';
import { Banner, Modal, Field, ProvisionalNote } from '@/components/ui';
import { useUI } from '@/components/UIContext';
import { useToast } from '@/components/Toast';
import { CONTADORES } from '@/data/contadores';
import { stagger, rise } from '@/lib/motion';

export function ContadoresPage() {
  const { abrirLeadContador } = useUI();
  const { toast } = useToast();
  const location = useLocation();

  const [filtroCidade, setFiltroCidade] = useState('');
  const [apenasOnline, setApenasOnline] = useState(false);
  const [anunciarAberto, setAnunciarAberto] = useState(false);

  // Formulário "Quero anunciar" (simulado)
  const [nome, setNome] = useState('');
  const [crc, setCrc] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [cidade, setCidade] = useState('');
  const [anuncioEnviado, setAnuncioEnviado] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('anunciar') === '1') setAnunciarAberto(true);
  }, [location.search]);

  const cidades = useMemo(
    () => Array.from(new Set(CONTADORES.map((c) => c.cidade))).sort(),
    [],
  );

  const lista = useMemo(
    () =>
      CONTADORES.filter((c) => {
        if (filtroCidade && c.cidade !== filtroCidade) return false;
        if (apenasOnline && !c.online) return false;
        return true;
      }).sort((a, b) => Number(b.patrocinado) - Number(a.patrocinado)),
    [filtroCidade, apenasOnline],
  );

  const enviarAnuncio = (e) => {
    e.preventDefault();
    setAnuncioEnviado(true);
    toast('Cadastro de interesse recebido (simulado).');
  };

  return (
    <motion.div variants={stagger(0.04)} initial="hidden" animate="show" className="space-y-6">
      <motion.div variants={rise} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-aux text-ink3">Orientação › Contadores</p>
          <h1 className="text-page font-semibold text-ink mt-0.5">Contadores para o seu MEI</h1>
          <p className="text-body text-ink2 mt-0.5">
            Orientamos e organizamos, mas não substituímos contabilidade. Quando precisar, converse com um profissional.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => abrirLeadContador({ motivo: 'limite' })}
            className="btn btn-primary"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Falar com um contador</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAnuncioEnviado(false);
              setAnunciarAberto(true);
            }}
            className="btn btn-secondary"
          >
            <Megaphone className="w-4 h-4 text-accent" />
            <span>Quero anunciar</span>
          </button>
        </div>
      </motion.div>

      <motion.div variants={rise}>
        <Banner tone="info" title="Transparência e privacidade">
          Os perfis com o selo <strong>Patrocinado</strong> apoiam o funcionamento gratuito da plataforma. Nenhum dado da sua conta é enviado a contadores sem o seu consentimento explícito.
        </Banner>
      </motion.div>

      {/* Filtros */}
      <motion.div variants={rise} className="card p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="w-full sm:w-64">
          <Field label="Filtrar por cidade" htmlFor="cnt-cid">
            <select id="cnt-cid" value={filtroCidade} onChange={(e) => setFiltroCidade(e.target.value)} className="input">
              <option value="">Todas as cidades</option>
              {cidades.map((cid) => (
                <option key={cid} value={cid}>{cid}</option>
              ))}
            </select>
          </Field>
        </div>

        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none pb-2">
          <input
            type="checkbox"
            checked={apenasOnline}
            onChange={(e) => setApenasOnline(e.target.checked)}
            className="w-4 h-4 accent-accent"
          />
          <span className="text-body text-ink">Mostrar apenas quem atende online</span>
        </label>
      </motion.div>

      {/* Grade de cartões de contadores */}
      <motion.div variants={rise} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 items-stretch">
        {lista.map((c) => (
          <article
            key={c.id}
            className={`card card-hover p-6 flex flex-col justify-between gap-4 ${
              c.patrocinado ? 'ring-1 ring-accent/35' : ''
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="icon-tile">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-card font-semibold text-ink">{c.nome}</h2>
                    <p className="text-aux text-ink3 num">{c.crc}</p>
                  </div>
                </div>
                {c.patrocinado && (
                  <span className="rounded-full bg-sunken px-2.5 py-0.5 text-[11px] font-medium text-ink3 shrink-0">
                    Patrocinado
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-aux text-ink2">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-ink3" /> {c.cidade}
                </span>
                {c.online && (
                  <span className="inline-flex items-center gap-1 text-pos">
                    <Globe className="w-3.5 h-3.5" /> Atende online
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {c.especialidades.map((esp) => (
                  <span key={esp} className="rounded-ctl bg-sunken px-2.5 py-1 text-aux text-ink2">
                    {esp}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-line flex items-center gap-2">
              <a
                href={`https://wa.me/${c.whatsapp}?text=${encodeURIComponent('Olá, vi seu perfil no Norteia MEI e gostaria de conversar.')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm flex-1"
              >
                <MessageCircle className="w-4 h-4 text-pos" />
                <span>WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => abrirLeadContador({ contador: c })}
                className="btn btn-primary btn-sm flex-1"
              >
                Pedir contato
              </button>
            </div>
          </article>
        ))}
      </motion.div>

      <motion.div variants={rise}>
        <ProvisionalNote>
          Perfis de exemplo para demonstração. Antes de comercializar o espaço patrocinado, conferir as normas de publicidade do Conselho Federal de Contabilidade (CFC).
        </ProvisionalNote>
      </motion.div>

      {/* Modal "Quero anunciar" */}
      <Modal
        open={anunciarAberto}
        onClose={() => setAnunciarAberto(false)}
        title="Quero anunciar no Norteia MEI"
        subtitle="Espaço discreto para contadores que atendem MEIs por preço acessível."
      >
        {anuncioEnviado ? (
          <div className="space-y-4">
            <div className="rounded-card bg-pos-soft p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-pos shrink-0 mt-0.5" />
              <div className="text-body text-ink">
                <p className="font-semibold">Interesse registrado com sucesso</p>
                <p className="text-ink2 mt-0.5">
                  Este formulário é simulado nesta versão. Quando o espaço patrocinado for aberto, entraremos em contato.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <button type="button" onClick={() => setAnunciarAberto(false)} className="btn btn-primary">
                Fechar
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={enviarAnuncio} className="space-y-4">
            <Field label="Nome ou escritório" htmlFor="an-nome">
              <input
                id="an-nome"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Nome completo ou razão social"
                className="input"
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Número do CRC" htmlFor="an-crc">
                <input
                  id="an-crc"
                  required
                  value={crc}
                  onChange={(e) => setCrc(e.target.value)}
                  placeholder="Ex.: CRC-SP 000000/O-0"
                  className="input num"
                />
              </Field>
              <Field label="Cidade" htmlFor="an-cid">
                <input
                  id="an-cid"
                  required
                  value={cidade}
                  onChange={(e) => setCidade(e.target.value)}
                  placeholder="Ex.: São Paulo"
                  className="input"
                />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="E-mail" htmlFor="an-email">
                <input
                  id="an-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contato@contabilidade.com.br"
                  className="input"
                />
              </Field>
              <Field label="WhatsApp" htmlFor="an-whats">
                <input
                  id="an-whats"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="(11) 99999-0000"
                  className="input"
                />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAnunciarAberto(false)} className="btn btn-secondary">
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary">
                Enviar interesse
              </button>
            </div>
          </form>
        )}
      </Modal>
    </motion.div>
  );
}

