// Função do Supabase: lê uma frase de lançamento e devolve os campos, usando o Gemini (plano gratuito).
// A chave fica no segredo GEMINI_API_KEY. O Supabase só deixa passar quem está logado (verify_jwt).
import { exigirUsuario, limparResposta, montarCorpoGemini, validarPedido } from './logica.js';

const ORIGEM = 'https://feliperocha850.github.io';
const MODELO_PADRAO = 'gemini-3.5-flash-lite';

const cabecalhos = {
  'Access-Control-Allow-Origin': ORIGEM,
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
};

function responder(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...cabecalhos, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabecalhos });
  if (req.method !== 'POST') return responder(405, { erro: 'metodo' });

  const logado = await exigirUsuario(req.headers.get('Authorization'), {
    url: Deno.env.get('SUPABASE_URL') ?? '',
    chave: Deno.env.get('SUPABASE_ANON_KEY') ?? '',
  });
  if (!logado) return responder(401, { erro: 'nao_autorizado' });

  let corpo: unknown = null;
  try { corpo = await req.json(); } catch (_) { /* cai na validação */ }
  const v = validarPedido(corpo);
  if (!v.ok) return responder(400, { erro: 'pedido_invalido' });

  const chave = Deno.env.get('GEMINI_API_KEY');
  if (!chave) return responder(502, { erro: 'indisponivel' });
  const modelo = Deno.env.get('GEMINI_MODEL') || MODELO_PADRAO;

  try {
    const r = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelo) + ':generateContent',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
        body: JSON.stringify(montarCorpoGemini(v.pedido)),
      },
    );
    if (r.status === 429) return responder(429, { erro: 'limite' });
    if (!r.ok) return responder(502, { erro: 'indisponivel' });
    const dados = await r.json();
    const texto = dados?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    return responder(200, { campos: limparResposta(texto, v.pedido) });
  } catch (_) {
    return responder(502, { erro: 'indisponivel' });
  }
});
