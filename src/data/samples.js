/** Arquivos de exemplo para testar as importações sem ter um arquivo real em mãos. */
import { todayISO, addDays } from '@/lib/dates';

export function sampleNFSeXML() {
  const d = todayISO();
  return `<?xml version="1.0" encoding="UTF-8"?>
<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.00">
  <infNFSe Id="NFS35503080000000000000000000000000000000000000000">
    <xLocEmi>São Paulo</xLocEmi>
    <xLocPrestacao>São Paulo</xLocPrestacao>
    <nNFSe>142</nNFSe>
    <dhProc>${d}T10:42:00-03:00</dhProc>
    <DPS versao="1.00">
      <infDPS Id="DPS000000000000000000000000000000000000000000">
        <dhEmi>${d}T10:40:00-03:00</dhEmi>
        <dCompet>${d}</dCompet>
        <toma>
          <CNPJ>33445566000148</CNPJ>
          <xNome>Café do Ponto</xNome>
        </toma>
        <serv>
          <cServ>
            <xDescServ>Criação de cardápio digital e artes para redes sociais</xDescServ>
          </cServ>
        </serv>
        <valores>
          <vServPrest><vServ>450.00</vServ></vServPrest>
        </valores>
      </infDPS>
    </DPS>
  </infNFSe>
</NFSe>`;
}

export function sampleOFX() {
  const t = todayISO();
  const dt = (iso) => iso.replace(/-/g, '') + '120000';
  const tx = [
    [addDays(t, -9), '1200.00', 'PIX RECEBIDO DRA CAMILA ROCHA', 'EX001'],
    [addDays(t, -8), '-124.00', 'ASSINATURA SOFTWARE DESIGN', 'EX002'],
    [addDays(t, -6), '-38.50', 'UBER *VIAGEM', 'EX003'],
    [addDays(t, -4), '800.00', 'PIX RECEBIDO STUDIO PILATES', 'EX004'],
    [addDays(t, -2), '-89.90', 'PAPELARIA CENTRAL', 'EX005'],
  ];
  return `OFXHEADER:100
DATA:OFXSGML
VERSION:102
ENCODING:USASCII
CHARSET:1252

<OFX>
<SIGNONMSGSRSV1><SONRS><STATUS><CODE>0<SEVERITY>INFO</STATUS><DTSERVER>${dt(t)}<LANGUAGE>POR<FI><ORG>Banco Exemplo<FID>000</FI></SONRS></SIGNONMSGSRSV1>
<BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>BRL<BANKACCTFROM><BANKID>000<ACCTID>12345-6<ACCTTYPE>CHECKING</BANKACCTFROM>
<BANKTRANLIST>
${tx
  .map(([d, v, m, id]) => `<STMTTRN><TRNTYPE>${v.startsWith('-') ? 'DEBIT' : 'CREDIT'}<DTPOSTED>${dt(d)}<TRNAMT>${v}<FITID>${id}<MEMO>${m}</STMTTRN>`)
  .join('\n')}
</BANKTRANLIST>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`;
}

export function sampleCSV() {
  const t = todayISO();
  const br = (iso) => iso.split('-').reverse().join('/');
  return `Data;Histórico;Valor
${br(addDays(t, -7))};Pix recebido - Mercadinho Bom Preço;350,00
${br(addDays(t, -5))};Compra - Loja de informática;-219,90
${br(addDays(t, -3))};Pix recebido - Ana Paula Ferreira;280,00
${br(addDays(t, -1))};Tarifa de manutenção;-12,90`;
}

