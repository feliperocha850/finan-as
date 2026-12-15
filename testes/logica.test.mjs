import test from 'node:test';
import assert from 'node:assert';
import { validarPedido, montarCorpoGemini, limparResposta, exigirUsuario } from '../supabase/functions/interpretar-lancamento/logica.js';

const pedido = {
  texto: 'gastei 45 no mercado ontem',
  hoje: '2026-12-15',
  categorias: [{ id: 'alimentacao', nome: 'Alimentação' }, { id: 'outros', nome: 'Outros' }],
  cartoes: ['Nubank'],
};

test('validarPedido aceita um pedido correto', () => {
  const r = validarPedido(pedido);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.pedido.texto, pedido.texto);
});

test('validarPedido rejeita texto de 301 caracteres', () => {
  assert.strictEqual(validarPedido({ ...pedido, texto: 'a'.repeat(301) }).ok, false);
});

test('validarPedido rejeita texto vazio', () => {
  assert.strictEqual(validarPedido({ ...pedido, texto: '   ' }).ok, false);
});

test('validarPedido rejeita data fora de AAAA-MM-DD', () => {
  assert.strictEqual(validarPedido({ ...pedido, hoje: '15/12/2026' }).ok, false);
});

test('validarPedido rejeita corpo nulo', () => {
  assert.strictEqual(validarPedido(null).ok, false);
});

test('validarPedido rejeita mais de 50 categorias', () => {
  const muitas = Array.from({ length: 51 }, (_, i) => ({ id: 'c' + i, nome: 'C' + i }));
  assert.strictEqual(validarPedido({ ...pedido, categorias: muitas }).ok, false);
});

test('limparResposta troca categoria e forma desconhecidas', () => {
  const r = limparResposta('{"tipo":"saida","valor":45,"categoriaId":"mercado-xyz","forma":"boleto"}', pedido);
  assert.strictEqual(r.categoriaId, 'outros');
  assert.strictEqual(r.forma, 'debito');
  assert.strictEqual(r.valor, '45,00');
  assert.strictEqual(r.data, pedido.hoje);
  assert.strictEqual(r.parcelas, 1);
});

test('limparResposta descarta valor negativo ou não numérico', () => {
  assert.strictEqual(limparResposta('{"tipo":"saida","valor":-5}', pedido).valor, '');
  assert.strictEqual(limparResposta('{"tipo":"saida","valor":"abc"}', pedido).valor, '');
});

test('limparResposta só mantém cartão no crédito e limita parcelas', () => {
  const pix = limparResposta('{"tipo":"saida","valor":10,"forma":"pix","cartao":"Nubank"}', pedido);
  assert.strictEqual(pix.cartao, '');
  const cred = limparResposta('{"tipo":"saida","valor":10,"forma":"credito","cartao":"Nubank","parcelas":99}', pedido);
  assert.strictEqual(cred.cartao, 'Nubank');
  assert.strictEqual(cred.parcelas, 1);
});

test('limparResposta aceita valor em texto com vírgula', () => {
  assert.strictEqual(limparResposta('{"tipo":"saida","valor":"1234,5"}', pedido).valor, '1234,50');
});

test('limparResposta devolve campos vazios para JSON quebrado', () => {
  const r = limparResposta('isto não é json', pedido);
  assert.strictEqual(r.tipo, '');
  assert.strictEqual(r.valor, '');
});

test('montarCorpoGemini leva frase, data e ids das categorias', () => {
  const corpo = montarCorpoGemini(pedido);
  const texto = corpo.contents[0].parts[0].text;
  assert.ok(texto.includes(pedido.texto));
  assert.ok(texto.includes('2026-12-15'));
  assert.ok(texto.includes('alimentacao') && texto.includes('outros'));
  assert.strictEqual(corpo.generationConfig.responseMimeType, 'application/json');
});

const amb = { url: 'https://exemplo.supabase.co', chave: 'chave-publica' };

test('exigirUsuario recusa pedido sem cabeçalho Authorization, sem chamar a rede', async () => {
  let chamadas = 0;
  const http = async () => { chamadas++; return { ok: true }; };
  assert.strictEqual(await exigirUsuario(null, amb, http), false);
  assert.strictEqual(await exigirUsuario('', amb, http), false);
  assert.strictEqual(chamadas, 0);
});

test('exigirUsuario aceita quando o Supabase confirma o usuário', async () => {
  let pedido;
  const http = async (url, opcoes) => { pedido = { url, opcoes }; return { ok: true }; };
  assert.strictEqual(await exigirUsuario('Bearer abc.def.ghi', amb, http), true);
  assert.strictEqual(pedido.url, 'https://exemplo.supabase.co/auth/v1/user');
  assert.strictEqual(pedido.opcoes.headers.Authorization, 'Bearer abc.def.ghi');
  assert.strictEqual(pedido.opcoes.headers.apikey, 'chave-publica');
});

test('exigirUsuario recusa chave pública usada como se fosse usuário', async () => {
  const http = async () => ({ ok: false, status: 403 });
  assert.strictEqual(await exigirUsuario('Bearer sb_publishable_xyz', amb, http), false);
});

test('exigirUsuario recusa quando a rede falha ou o ambiente está incompleto', async () => {
  const cai = async () => { throw new Error('rede'); };
  assert.strictEqual(await exigirUsuario('Bearer abc', amb, cai), false);
  assert.strictEqual(await exigirUsuario('Bearer abc', { url: '', chave: '' }, async () => ({ ok: true })), false);
});
