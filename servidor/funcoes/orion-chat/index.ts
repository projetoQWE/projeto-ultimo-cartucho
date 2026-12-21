// Orion AI — função do servidor (Supabase Edge Function "orion-chat")
// Recebe a conversa do app, pergunta ao Gemini e devolve a resposta.
// A chave fica no segredo GEMINI_API_KEY do Supabase; o app nunca vê a chave.

const MODELOS: Record<string, string[]> = {
  rapido: ["gemini-3.5-flash-lite", "gemini-2.5-flash-lite"],
  avancado: ["gemini-3.5-flash", "gemini-2.5-flash"],
};
const ESTILOS: Record<string, string> = {
  adaptavel: "Adapte o tom à situação.",
  profissional: "Use um tom profissional.",
  amigavel: "Use um tom amigável e próximo.",
  didatica: "Explique passo a passo, de forma didática.",
  criativa: "Seja criativo e cheio de ideias.",
  tecnica: "Seja técnico e preciso.",
};
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const LIMITE_POR_HORA = 30;
const contagem = new Map<string, { n: number; desde: number }>();

function resposta(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return resposta({ erro: "Use POST." }, 405);

  const chave = Deno.env.get("GEMINI_API_KEY");
  if (!chave) return resposta({ erro: "A chave GEMINI_API_KEY não foi guardada nos segredos do Supabase." }, 500);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
  const agora = Date.now();
  const c = contagem.get(ip);
  if (c && agora - c.desde < 3600_000) {
    if (c.n >= LIMITE_POR_HORA) return resposta({ erro: "Limite de mensagens por hora atingido. Tente mais tarde." }, 429);
    c.n++;
  } else contagem.set(ip, { n: 1, desde: agora });

  let dados: { mensagens?: { de: string; texto: string }[]; modo?: string; nome?: string; estilo?: string };
  try { dados = await req.json(); } catch { return resposta({ erro: "Pedido inválido." }, 400); }

  const mensagens = (dados.mensagens || []).filter((m) => m && typeof m.texto === "string" && m.texto.trim()).slice(-20);
  if (mensagens.length === 0) return resposta({ erro: "Mensagem vazia." }, 400);

  const nome = String(dados.nome || "Orion").slice(0, 24);
  const modo = dados.modo === "avancado" ? "avancado" : "rapido";
  const instrucao =
    `Você é ${nome}, o assistente do Orion AI. Responda sempre em português do Brasil, com clareza. ` +
    (ESTILOS[dados.estilo || ""] || ESTILOS.adaptavel) +
    " Se não souber algo, diga que não sabe.";

  const contents = mensagens.map((m) => ({
    role: m.de === "usuario" ? "user" : "model",
    parts: [{ text: m.texto.slice(0, 8000) }],
  }));

  let ultimoErro = "";
  for (const modelo of MODELOS[modo]) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": chave },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: instrucao }] }, contents }),
    });
    if (r.status === 404) { ultimoErro = `Modelo ${modelo} não encontrado.`; continue; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (r.status === 429) return resposta({ erro: "A cota gratuita do Gemini acabou por agora. Tente mais tarde." }, 429);
      ultimoErro = j?.error?.message || `Erro ${r.status} do Gemini.`;
      continue;
    }
    const texto = (j?.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || "").join("").trim();
    if (!texto) return resposta({ erro: "O Gemini não devolveu resposta para essa mensagem." }, 502);
    return resposta({ texto, modelo });
  }
  return resposta({ erro: ultimoErro || "Não consegui falar com o Gemini." }, 502);
});
