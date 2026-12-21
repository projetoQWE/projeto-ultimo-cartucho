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

// Modelos que costumam aceitar a pesquisa no Google no plano gratuito, tentados quando o principal recusa.
// Quando o Google diz que a cota acabou, não adianta tentar outros modelos: só gastaria mais cota.
const COTA_PESQUISA = 'a cota de pesquisa do Google acabou por agora';
const RESERVA_PESQUISA = ['gemini-2.5-flash-lite', 'gemini-2.5-flash'];

export async function perguntar(opts: { chave: string; modo: 'rapido' | 'avancado'; nome: string; estilo: string; turnos: Turno[]; sinal?: AbortSignal; internet?: boolean }): Promise<{ texto: string; modelo: string; fontes: Fonte[]; pesquisou: boolean; semInternet?: string }> {
  const instrucao =
    `Você é ${opts.nome}, o assistente do Orion AI, um app que conversa, pesquisa, programa, entende fotos e ajuda a criar jogos. ` +
    'Responda sempre em português do Brasil, com clareza e sem enrolar. ' +
    (ESTILOS[opts.estilo] || ESTILOS.adaptavel) +
    ' Se não souber algo, diga que não sabe. Você não gera nem desenha imagens; se pedirem, explique isso com gentileza e ofereça descrever a imagem em palavras ou escrever um pedido (prompt) para outra ferramenta.';
  const sobreInternet = (situacao: 'ligada' | 'falhou' | 'desligada') => ({
    ligada: ' Você pode pesquisar na internet com a Busca Google: use quando a pergunta precisar de informação atual (notícias, preços, placares, datas, clima, lançamentos).',
    falhou: ' Nesta resposta a pesquisa na internet não funcionou. Se a pergunta precisar de informação atual, diga que não conseguiu pesquisar agora e que o que você sabe pode estar desatualizado. Não diga que a pesquisa está desligada.',
    desligada: ' O usuário desligou a pesquisa na internet nas configurações; se precisar de informação atual, avise que ela pode estar desatualizada e que dá para ligar em Configurações → Internet.',
  })[situacao];

  type Tentativa = { ok: true; texto: string; modelo: string; fontes: Fonte[] } | { ok: false; recusouPesquisa: boolean; erro: ErroIA | null; motivo?: string };

  const tentar = async (modelo: string, situacao: 'ligada' | 'falhou' | 'desligada'): Promise<Tentativa> => {
    const comPesquisa = situacao === 'ligada';
    let r: Response;
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': opts.chave },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: instrucao + sobreInternet(situacao) }] }, contents: opts.turnos, ...(comPesquisa ? { tools: [{ google_search: {} }] } : {}) }),
        signal: opts.sinal,
      });
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') throw e;
      throw new ErroIA('Sem conexão com a internet, ou o Gemini não respondeu.', 'rede');
    }
    if (r.status === 404) return { ok: false, recusouPesquisa: false, erro: new ErroIA(`O modelo ${modelo} não está disponível.`, 'outro') };
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg: string = j?.error?.message || '';
      if (r.status === 400 && /api key|API_KEY/i.test(msg)) throw new ErroIA('A chave do Gemini não é válida. Confira em Configurações → Inteligência.', 'chave');
      if (comPesquisa && (r.status === 429 || r.status === 400 || (r.status === 403 && /search|ground|tool/i.test(msg))))
        return { ok: false, recusouPesquisa: true, erro: null, motivo: r.status === 429 ? COTA_PESQUISA : (msg || `erro ${r.status}`).slice(0, 140) };
      if (r.status === 429) throw new ErroIA('A cota gratuita do Gemini acabou por agora. Espere um pouco e tente de novo.', 'cota');
      if (r.status === 401 || r.status === 403) throw new ErroIA('A chave do Gemini foi recusada. Confira em Configurações → Inteligência.', 'chave');
      return { ok: false, recusouPesquisa: false, erro: new ErroIA(msg ? `O Gemini respondeu com erro: ${msg}` : `O Gemini respondeu com erro ${r.status}.`, 'outro') };
    }
    const texto = (j?.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || '').join('').trim();
    if (!texto) {
      const motivo = j?.promptFeedback?.blockReason || j?.candidates?.[0]?.finishReason;
      throw new ErroIA(motivo ? 'O Gemini não quis responder essa mensagem.' : 'O Gemini não devolveu resposta.', 'outro');
    }
    const vistos = new Set<string>();
    const fontes: Fonte[] = [];
    for (const c of j?.candidates?.[0]?.groundingMetadata?.groundingChunks || []) {
      const url = c?.web?.uri; if (typeof url !== 'string' || !/^https:\/\//.test(url) || vistos.has(url)) continue;
      vistos.add(url); fontes.push({ titulo: String(c.web.title || new URL(url).hostname).slice(0, 80), url });
    }
    return { ok: true, texto, modelo, fontes: fontes.slice(0, 6) };
  };

  let ultimo: ErroIA | null = null;
  let motivo: string | undefined;

  // 1) Com pesquisa: o modelo do modo escolhido e, se ele recusar a pesquisa, os modelos reserva.
  if (opts.internet) {
    const fila = [...new Set([...MODELOS[opts.modo], ...RESERVA_PESQUISA])];
    for (const modelo of fila) {
      const t = await tentar(modelo, 'ligada');
      if (t.ok) return { texto: t.texto, modelo: t.modelo, fontes: t.fontes, pesquisou: true };
      if (t.recusouPesquisa) { motivo = t.motivo; if (motivo === COTA_PESQUISA) break; } else if (t.erro) ultimo = t.erro;
    }
  }
  // 2) Sem pesquisa.
  for (const modelo of MODELOS[opts.modo]) {
    const t = await tentar(modelo, opts.internet ? 'falhou' : 'desligada');
    if (t.ok) return { texto: t.texto, modelo: t.modelo, fontes: [], pesquisou: false, semInternet: opts.internet ? (motivo || 'a pesquisa não respondeu') : undefined };
    if (t.erro) ultimo = t.erro;
  }
  throw ultimo || new ErroIA('Não consegui falar com o Gemini.', 'outro');
}
