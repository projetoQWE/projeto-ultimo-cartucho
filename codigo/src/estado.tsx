import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Sessao, lerSessao, lerRetornoDoEmail, baixarDados, enviarDados, sair as sairNuvem, ErroNuvem } from './nuvem';

export type TipoProjeto = 'jogo' | 'imagem' | 'codigo' | 'documento';
export type Projeto = { id: string; nome: string; tipo: TipoProjeto; favorito: boolean; criado: number; editado: number; pastas: string[] };
export type Anexo = { nome: string; tam: number };
export type Msg = { id: string; de: 'usuario' | 'sistema' | 'orion'; texto: string; anexos?: Anexo[]; em: number; modelo?: string; fontes?: { titulo: string; url: string }[]; semInternet?: string };
export type Conversa = { id: string; titulo: string; msgs: Msg[]; editado: number };
export type Nivel = 'auto' | 'pedir' | 'bloqueado';
export type Registro = { em: number; texto: string };

export type Estado = {
  versao: 1;
  nomeAssistente: string;
  estilo: string;
  voz: 'feminina' | 'masculina';
  modo: 'auto' | 'rapido' | 'avancado';
  cor: 'azul' | 'ciano' | 'roxo' | 'verde';
  animacoes: boolean;
  representacao: 'orbita' | 'personagem';
  internet: boolean;
  projetos: Projeto[];
  conversas: Conversa[];
  conversaAtual: string | null;
  permissoes: Record<string, Nivel>;
  permProjeto: Record<string, Record<string, Nivel>>;
  historico: Registro[];
};

export type Acao = { id: string; nome: string; desc: string; irreversivel: boolean; padrao: Nivel };

export const ACOES: Acao[] = [
  { id: 'salvar', nome: 'Salvar alterações', desc: 'Salvar mudanças nos seus projetos', irreversivel: false, padrao: 'auto' },
  { id: 'criar', nome: 'Criar arquivos e pastas', desc: 'Criar arquivos novos dentro de um projeto', irreversivel: false, padrao: 'auto' },
  { id: 'editar', nome: 'Editar código e elementos', desc: 'Mudar código, mapas, personagens e itens', irreversivel: false, padrao: 'auto' },
  { id: 'pesquisar', nome: 'Pesquisar na internet', desc: 'Buscar informações atualizadas', irreversivel: false, padrao: 'auto' },
  { id: 'tarefas', nome: 'Tarefas em segundo plano', desc: 'Começar trabalhos longos sozinho', irreversivel: false, padrao: 'pedir' },
  { id: 'exportar', nome: 'Exportar projetos', desc: 'Baixar o projeto como arquivo', irreversivel: false, padrao: 'pedir' },
  { id: 'excluir', nome: 'Excluir arquivos ou projetos', desc: 'Apagar algo para sempre', irreversivel: true, padrao: 'pedir' },
  { id: 'publicar', nome: 'Publicar na Comunidade', desc: 'Mostrar uma criação para outras pessoas', irreversivel: true, padrao: 'pedir' },
  { id: 'compartilhar', nome: 'Compartilhar e convidar', desc: 'Criar links e chamar colaboradores', irreversivel: true, padrao: 'pedir' },
];

export const PASTAS_JOGO = ['projeto', 'personagens', 'inimigos', 'mapas', 'animacoes', 'imagens', 'sons', 'efeitos', 'codigo', 'exportacoes'];
export const PASTAS: Record<TipoProjeto, string[]> = {
  jogo: PASTAS_JOGO,
  imagem: ['originais', 'editadas', 'personagens', 'cenarios', 'objetos'],
  codigo: ['codigo', 'testes', 'docs'],
  documento: ['documentos', 'planilhas', 'apresentacoes'],
};

const CHAVE = 'orion_v1';
const CHAVE_GEMINI = 'orion_chave_gemini';

// A chave do Gemini fica separada do resto, só neste aparelho, e nunca entra no "Exportar meus dados".
export function lerChaveGemini(): string {
  try { return localStorage.getItem(CHAVE_GEMINI) || ''; } catch { return ''; }
}
export function salvarChaveGemini(k: string) {
  try { if (k) localStorage.setItem(CHAVE_GEMINI, k); else localStorage.removeItem(CHAVE_GEMINI); } catch { /* */ }
}

export const padrao = (): Estado => ({
  versao: 1,
  nomeAssistente: 'Orion',
  estilo: 'adaptavel',
  voz: 'feminina',
  modo: 'auto',
  cor: 'azul',
  animacoes: true,
  representacao: 'orbita',
  internet: true,
  projetos: [],
  conversas: [],
  conversaAtual: null,
  permissoes: Object.fromEntries(ACOES.map(a => [a.id, a.padrao])),
  permProjeto: {},
  historico: [],
});

function carregar(): Estado {
  try {
    const s = localStorage.getItem(CHAVE);
    if (s) {
      const e = JSON.parse(s);
      if (e && e.versao === 1) {
        const base = padrao();
        return { ...base, ...e, permissoes: { ...base.permissoes, ...e.permissoes } };
      }
    }
  } catch { /* sem armazenamento */ }
  return padrao();
}

export const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

type Confirmacao = { titulo: string; texto: string; botao: string; perigo?: boolean };

export type EstadoNuvem = { fase: 'desligada' | 'baixando' | 'salvando' | 'salvo' | 'erro'; em?: number; erro?: string };

// Junta os dados deste aparelho com os da nuvem sem perder projetos nem conversas.
function juntar(local: Estado, nuvem: Partial<Estado>): Estado {
  const base = { ...local, ...nuvem, conversaAtual: local.conversaAtual, versao: 1 as const };
  const porId = <T extends { id: string; editado: number }>(a: T[] = [], b: T[] = []) => {
    const m = new Map<string, T>();
    [...a, ...b].forEach(x => { const y = m.get(x.id); if (!y || x.editado > y.editado) m.set(x.id, x); });
    return [...m.values()].sort((x, y) => y.editado - x.editado);
  };
  const vistos = new Set<string>();
  const historico = [...(nuvem.historico || []), ...local.historico].filter(h => { const k = h.em + h.texto; if (vistos.has(k)) return false; vistos.add(k); return true; }).sort((a, b) => b.em - a.em).slice(0, 300);
  return { ...base, projetos: porId(local.projetos, nuvem.projetos), conversas: porId(local.conversas, nuvem.conversas), historico, permissoes: { ...local.permissoes, ...(nuvem.permissoes || {}) }, permProjeto: { ...local.permProjeto, ...(nuvem.permProjeto || {}) } };
}

type Ctx = {
  e: Estado;
  sessao: Sessao | null;
  nuvem: EstadoNuvem;
  aoEntrar: (s: Sessao) => Promise<void>;
  aoSair: () => Promise<void>;
  set: (f: (e: Estado) => Estado) => void;
  toast: (t: string) => void;
  confirmar: (c: Confirmacao) => Promise<boolean>;
  nivel: (acao: string, projetoId?: string) => Nivel;
  executar: (acao: string, descricao: string, fn: () => void, projetoId?: string) => Promise<boolean>;
  registrar: (t: string) => void;
};

const Contexto = createContext<Ctx>(null as unknown as Ctx);
export const useOrion = () => useContext(Contexto);

export function ProvedorOrion({ children }: { children: React.ReactNode }) {
  const [e, setE] = useState<Estado>(carregar);
  const [toasts, setToasts] = useState<{ id: string; t: string }[]>([]);
  const [conf, setConf] = useState<(Confirmacao & { res: (b: boolean) => void }) | null>(null);
  const primeira = useRef(true);
  const [sessao, setSessao] = useState<Sessao | null>(lerSessao);
  const [nuvem, setNuvem] = useState<EstadoNuvem>({ fase: lerSessao() ? 'baixando' : 'desligada' });
  const pronto = useRef(false);
  const temporizador = useRef<number | undefined>(undefined);

  const sincronizar = async () => {
    pronto.current = false;
    setNuvem({ fase: 'baixando' });
    try {
      const d = await baixarDados();
      if (d && d.estado && typeof d.estado === 'object') setE(local => juntar(local, d.estado));
      pronto.current = true;
      setE(x => ({ ...x })); // força um envio com tudo junto
    } catch (err) {
      pronto.current = true;
      setNuvem({ fase: 'erro', erro: err instanceof ErroNuvem ? err.message : 'Não consegui falar com a nuvem.' });
    }
  };
  const aoEntrar = async (s: Sessao) => { setSessao(s); await sincronizar(); };
  const aoSair = async () => { pronto.current = false; await sairNuvem(); setSessao(null); setNuvem({ fase: 'desligada' }); };

  useEffect(() => {
    (async () => {
      try {
        const r = await lerRetornoDoEmail();
        if (r?.sessao) {
          setSessao(r.sessao);
          toast(r.tipo === 'recovery' ? 'Você entrou. Agora troque a sua senha em Configurações → Conta.' : 'E-mail confirmado! Você entrou na sua conta.');
          if (r.tipo === 'recovery') { try { sessionStorage.setItem('orion_abrir', 'conta'); } catch { /* */ } location.hash = 'config'; }
          await sincronizar();
          return;
        }
      } catch (err) { toast(err instanceof ErroNuvem ? err.message : 'O link do e-mail não funcionou.'); }
      if (lerSessao()) await sincronizar();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sessao || !pronto.current) return;
    window.clearTimeout(temporizador.current);
    setNuvem(n => ({ ...n, fase: 'salvando' }));
    temporizador.current = window.setTimeout(async () => {
      try { await enviarDados(e); setNuvem({ fase: 'salvo', em: Date.now() }); }
      catch (err) { setNuvem({ fase: 'erro', erro: err instanceof ErroNuvem ? err.message : 'Não consegui salvar na nuvem.' }); }
    }, 1500);
  }, [e, sessao]);

  useEffect(() => {
    if (primeira.current) { primeira.current = false; return; }
    try { localStorage.setItem(CHAVE, JSON.stringify(e)); } catch { /* cheio */ }
  }, [e]);

  useEffect(() => {
    document.documentElement.dataset.cor = e.cor;
    document.documentElement.classList.toggle('sem-animacao', !e.animacoes);
  }, [e.cor, e.animacoes]);

  const set = (f: (e: Estado) => Estado) => setE(f);
  const toast = (t: string) => {
    const id = novoId();
    setToasts(l => [...l, { id, t }]);
    setTimeout(() => setToasts(l => l.filter(x => x.id !== id)), 3200);
  };
  const confirmar = (c: Confirmacao) => new Promise<boolean>(res => setConf({ ...c, res }));
  const registrar = (t: string) => setE(s => ({ ...s, historico: [{ em: Date.now(), texto: t }, ...s.historico].slice(0, 300) }));
  const nivel = (acao: string, projetoId?: string): Nivel => {
    const a = ACOES.find(x => x.id === acao);
    let n: Nivel = (projetoId && e.permProjeto[projetoId]?.[acao]) || e.permissoes[acao] || a?.padrao || 'pedir';
    if (a?.irreversivel && n === 'auto') n = 'pedir';
    return n;
  };
  const executar = async (acao: string, descricao: string, fn: () => void, projetoId?: string) => {
    const n = nivel(acao, projetoId);
    const a = ACOES.find(x => x.id === acao);
    if (n === 'bloqueado') {
      toast(`Bloqueado pelas suas permissões: ${a?.nome ?? acao}`);
      registrar(`Bloqueado: ${descricao}`);
      return false;
    }
    if (n === 'pedir') {
      const ok = await confirmar({
        titulo: 'Autorizar ação?',
        texto: descricao + (a?.irreversivel ? ' Isso não pode ser desfeito.' : ''),
        botao: 'Autorizar',
        perigo: a?.irreversivel,
      });
      if (!ok) { registrar(`Recusado: ${descricao}`); return false; }
      fn();
      registrar(`Autorizado: ${descricao}`);
      return true;
    }
    fn();
    registrar(`Automático: ${descricao}`);
    return true;
  };

  return (
    <Contexto.Provider value={{ e, set, toast, confirmar, nivel, executar, registrar, sessao, nuvem, aoEntrar, aoSair }}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map(x => <div key={x.id} className="toast">{x.t}</div>)}
      </div>
      {conf && (
        <div className="modal-fundo" onClick={() => { conf.res(false); setConf(null); }}>
          <div className="modal" role="dialog" aria-modal="true" onClick={ev => ev.stopPropagation()}>
            <h3>{conf.titulo}</h3>
            <p>{conf.texto}</p>
            <div className="modal-botoes">
              <button className="btn" onClick={() => { conf.res(false); setConf(null); }}>Cancelar</button>
              <button className={'btn ' + (conf.perigo ? 'perigo' : 'primario')} onClick={() => { conf.res(true); setConf(null); }}>{conf.botao}</button>
            </div>
          </div>
        </div>
      )}
    </Contexto.Provider>
  );
}

export function tempoAtras(t: number) {
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return 'agora mesmo';
  const m = Math.floor(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `há ${d} dia${d > 1 ? 's' : ''}`;
  return new Date(t).toLocaleDateString('pt-BR');
}

export async function baixar(nome: string, conteudo: string) {
  const cl = (window as any).claude;
  if (cl?.use) {
    try {
      const d = await cl.use('downloads');
      if (d) { await d.save({ filename: nome, data: conteudo }); return; }
    } catch { return; }
  }
  const blob = new Blob([conteudo], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
