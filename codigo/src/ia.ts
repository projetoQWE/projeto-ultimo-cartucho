// Conversa com o Gemini direto do aparelho, usando a chave que o próprio usuário guardou.

export const MODELOS: Record<'rapido' | 'avancado', string[]> = {
  rapido: ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite'],
  avancado: ['gemini-3.5-flash', 'gemini-2.5-flash'],
};

const ESTILOS: Record<string, string> = {
  adaptavel: 'Adapte o tom à situação: profissional, amigável, didático, criativo ou técnico, conforme o pedido.',
  profissional: 'Use um tom profissional.',
  amigavel: 'Use um tom amigável e próximo.',
  didatica: 'Explique passo a passo, de forma didática.',
  criativa: 'Seja criativo e cheio de ideias.',
  tecnica: 'Seja técnico e preciso.',
};

export type Parte = { text: string } | { inlineData: { mimeType: string; data: string } };
export type Turno = { role: 'user' | 'model'; parts: Parte[] };

export class ErroIA extends Error {
  constructor(msg: string, public tipo: 'chave' | 'cota' | 'rede' | 'outro') { super(msg); }
}

// Modo automático: pedidos longos ou de programação, jogos e planejamento vão para o modelo avançado.
export function escolherModo(modo: 'auto' | 'rapido' | 'avancado', texto: string): 'rapido' | 'avancado' {
  if (modo !== 'auto') return modo;
  const t = texto.toLowerCase();
  if (t.length > 280) return 'avancado';
  if (/(c[oó]digo|program|fun[cç][aã]o|javascript|python|html|css|bug|erro|jogo|game|planej|plano|arquitet|analis|compar|explique|passo a passo|cronograma)/.test(t)) return 'avancado';
  return 'rapido';
}

export type Fonte = { titulo: string; url: string };

export async function perguntar(opts: { chave: string; modo: 'rapido' | 'avancado'; nome: string; estilo: string; turnos: Turno[]; sinal?: AbortSignal; internet?: boolean }): Promise<{ texto: string; modelo: string; fontes: Fonte[]; pesquisou: boolean }> {
  let internet = !!opts.internet;
  const instrucao =
    `Você é ${opts.nome}, o assistente do Orion AI, um app que conversa, pesquisa, programa, entende fotos e ajuda a criar jogos. ` +
    'Responda sempre em português do Brasil, com clareza e sem enrolar. ' +
    (ESTILOS[opts.estilo] || ESTILOS.adaptavel) +
    ' Se não souber algo, diga que não sabe. Você não gera nem desenha imagens; se pedirem, explique isso com gentileza e ofereça descrever a imagem em palavras ou escrever um pedido (prompt) para outra ferramenta.';
  const sobreInternet = (on: boolean) => on
    ? ' Você pode pesquisar na internet com a Busca Google: use quando a pergunta precisar de informação atual (notícias, preços, placares, datas, clima, lançamentos).'
    : ' A pesquisa na internet está desligada; se precisar de informação atual, avise que ela pode estar desatualizada.';

  let ultimo: ErroIA | null = null;
  const fila = [...MODELOS[opts.modo]];
  for (let i = 0; i < fila.length; i++) {
    const modelo = fila[i];
    let r: Response;
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': opts.chave },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: instrucao + sobreInternet(internet) }] }, contents: opts.turnos, ...(internet ? { tools: [{ google_search: {} }] } : {}) }),
        signal: opts.sinal,
      });
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') throw e;
      throw new ErroIA('Sem conexão com a internet, ou o Gemini não respondeu.', 'rede');
    }
    if (r.status === 404) { ultimo = new ErroIA(`O modelo ${modelo} não está disponível.`, 'outro'); continue; }
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg: string = j?.error?.message || '';
      // Se a pesquisa não for aceita (ou a cota dela acabou), tenta de novo sem pesquisa.
      if (internet && (r.status === 429 || (r.status === 400 && !/api key|API_KEY/i.test(msg)) || r.status === 403 && /search|ground|tool/i.test(msg))) { internet = false; i--; continue; }
      if (r.status === 429) throw new ErroIA('A cota gratuita do Gemini acabou por agora. Espere um pouco e tente de novo.', 'cota');
      if (r.status === 400 && /api key|API_KEY/i.test(msg)) throw new ErroIA('A chave do Gemini não é válida. Confira em Configurações → Inteligência.', 'chave');
      if (r.status === 401 || r.status === 403) throw new ErroIA('A chave do Gemini foi recusada. Confira em Configurações → Inteligência.', 'chave');
      ultimo = new ErroIA(msg ? `O Gemini respondeu com erro: ${msg}` : `O Gemini respondeu com erro ${r.status}.`, 'outro');
      continue;
    }
    const texto = (j?.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || '').join('').trim();
    if (!texto) {
      const motivo = j?.promptFeedback?.blockReason || j?.candidates?.[0]?.finishReason;
      throw new ErroIA(motivo === 'SAFETY' || motivo ? 'O Gemini não quis responder essa mensagem.' : 'O Gemini não devolveu resposta.', 'outro');
    }
    const vistos = new Set<string>();
    const fontes: Fonte[] = [];
    for (const c of j?.candidates?.[0]?.groundingMetadata?.groundingChunks || []) {
      const url = c?.web?.uri; if (typeof url !== 'string' || !/^https:\/\//.test(url) || vistos.has(url)) continue;
      vistos.add(url); fontes.push({ titulo: String(c.web.title || new URL(url).hostname).slice(0, 80), url });
    }
    return { texto, modelo, fontes: fontes.slice(0, 6), pesquisou: internet };
  }
  throw ultimo || new ErroIA('Não consegui falar com o Gemini.', 'outro');
}
