// Login e salvamento na nuvem pelo Supabase (projeto do Léo).
// A chave abaixo é pública por natureza: ela só deixa entrar no que as regras do banco permitem.

export const SUPABASE_URL = 'https://hlvbooedfujrhewiuoqx.supabase.co';
export const SUPABASE_CHAVE = 'sb_publishable_kuMLNqH1PATexGUUdBKc7g_-sPUexTs';
export const SITE = 'https://zikaaburqueque-stack.github.io/projeto-/';

export type Sessao = { access_token: string; refresh_token: string; expira: number; id: string; email: string; nome: string };

const GUARDA = 'orion_sessao';

export function lerSessao(): Sessao | null {
  try { const s = localStorage.getItem(GUARDA); return s ? JSON.parse(s) : null; } catch { return null; }
}
function guardarSessao(s: Sessao | null) {
  try { if (s) localStorage.setItem(GUARDA, JSON.stringify(s)); else localStorage.removeItem(GUARDA); } catch { /* */ }
}

export class ErroNuvem extends Error {}

function traduzir(msg: string, status: number): string {
  const m = msg.toLowerCase();
  if (m.includes('invalid login credentials')) return 'E-mail ou senha errados.';
  if (m.includes('email not confirmed')) return 'Você ainda não confirmou o e-mail. Abra o e-mail que o Orion mandou e toque no link.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Esse e-mail já tem conta. Use "Entrar".';
  if (m.includes('password should be') || m.includes('weak')) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (m.includes('unable to validate email') || m.includes('invalid format') || m.includes('email address') && m.includes('invalid')) return 'Esse e-mail não parece válido.';
  if (m.includes('rate limit') || status === 429) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
  if (m.includes('signups not allowed')) return 'A criação de contas está desligada no servidor.';
  return msg ? `O servidor respondeu: ${msg}` : `Erro ${status} no servidor.`;
}

async function chamar(caminho: string, corpo?: unknown, token?: string, metodo = 'POST'): Promise<any> {
  let r: Response;
  try {
    r = await fetch(SUPABASE_URL + caminho, {
      method: metodo,
      headers: { apikey: SUPABASE_CHAVE, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  } catch { throw new ErroNuvem('Sem conexão com a internet.'); }
  const texto = await r.text();
  let j: any = {};
  try { j = texto ? JSON.parse(texto) : {}; } catch { /* */ }
  if (!r.ok) throw new ErroNuvem(traduzir(j.msg || j.error_description || j.message || j.error || '', r.status));
  return j;
}

function montar(j: any): Sessao {
  const u = j.user || {};
  return {
    access_token: j.access_token, refresh_token: j.refresh_token,
    expira: Date.now() + (Number(j.expires_in) || 3600) * 1000,
    id: u.id, email: u.email || '', nome: u.user_metadata?.nome || (u.email || '').split('@')[0],
  };
}

export async function criarConta(nome: string, email: string, senha: string): Promise<{ sessao: Sessao | null }> {
  const j = await chamar('/auth/v1/signup?redirect_to=' + encodeURIComponent(SITE), { email, password: senha, data: { nome } });
  if (j.access_token) { const s = montar(j); guardarSessao(s); return { sessao: s }; }
  return { sessao: null }; // precisa confirmar o e-mail
}

export async function entrar(email: string, senha: string): Promise<Sessao> {
  const j = await chamar('/auth/v1/token?grant_type=password', { email, password: senha });
  const s = montar(j); guardarSessao(s); return s;
}

export async function esqueciSenha(email: string) {
  await chamar('/auth/v1/recover?redirect_to=' + encodeURIComponent(SITE), { email });
}

export async function sair() {
  const s = lerSessao();
  guardarSessao(null);
  if (s) { try { await chamar('/auth/v1/logout', {}, s.access_token); } catch { /* já saiu deste aparelho */ } }
}

// Garante um token válido, renovando quando estiver perto de vencer.
export async function token(): Promise<Sessao | null> {
  const s = lerSessao();
  if (!s) return null;
  if (s.expira - Date.now() > 60_000) return s;
  try {
    const j = await chamar('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh_token });
    const n = montar(j); if (!n.id) { n.id = s.id; n.email = s.email; n.nome = s.nome; }
    guardarSessao(n); return n;
  } catch (e) {
    if (String((e as Error).message).includes('conexão')) return s;
    guardarSessao(null); return null;
  }
}

// O link do e-mail de confirmação volta para o Orion com o login no endereço (#access_token=...).
export async function lerRetornoDoEmail(): Promise<{ sessao: Sessao | null; tipo: string } | null> {
  const h = location.hash;
  if (!h.includes('access_token=') && !h.includes('error_description=')) return null;
  const p = new URLSearchParams(h.slice(1));
  history.replaceState(null, '', location.pathname + location.search);
  if (p.get('error_description')) throw new ErroNuvem(p.get('error_description')!.replace(/\+/g, ' '));
  const at = p.get('access_token')!;
  const u = await chamar('/auth/v1/user', undefined, at, 'GET');
  const s = montar({ access_token: at, refresh_token: p.get('refresh_token'), expires_in: p.get('expires_in'), user: u });
  guardarSessao(s);
  return { sessao: s, tipo: p.get('type') || '' };
}

export async function trocarSenha(nova: string) {
  const s = await token(); if (!s) throw new ErroNuvem('Entre na conta primeiro.');
  await chamar('/auth/v1/user', { password: nova }, s.access_token, 'PUT');
}

export async function baixarDados(): Promise<{ estado: any; atualizado: string } | null> {
  const s = await token(); if (!s) return null;
  const j = await chamar(`/rest/v1/dados_usuario?select=estado,atualizado&user_id=eq.${s.id}`, undefined, s.access_token, 'GET');
  return Array.isArray(j) && j[0] ? j[0] : null;
}

export async function enviarDados(estado: unknown): Promise<void> {
  const s = await token(); if (!s) return;
  let r: Response;
  try {
    r = await fetch(SUPABASE_URL + '/rest/v1/dados_usuario?on_conflict=user_id', {
      method: 'POST',
      headers: { apikey: SUPABASE_CHAVE, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: s.id, estado, atualizado: new Date().toISOString() }),
    });
  } catch { throw new ErroNuvem('Sem conexão com a internet.'); }
  if (!r.ok) throw new ErroNuvem(`Não consegui salvar na nuvem (erro ${r.status}).`);
}
