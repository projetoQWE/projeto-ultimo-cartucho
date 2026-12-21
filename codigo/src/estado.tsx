import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

export type TipoProjeto = 'jogo' | 'imagem' | 'codigo' | 'documento';
export type Projeto = { id: string; nome: string; tipo: TipoProjeto; favorito: boolean; criado: number; editado: number; pastas: string[] };
export type Anexo = { nome: string; tam: number };
export type Msg = { id: string; de: 'usuario' | 'sistema' | 'orion'; texto: string; anexos?: Anexo[]; em: number; modelo?: string; fontes?: { titulo: string; url: string }[] };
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
  { id: 'imagens', nome: 'Gerar imagens', desc: 'Criar imagens (gasta a cota diária)', irreversivel: false, padrao: 'pedir' },
  { id: 'tarefas', nome: 'Tarefas em segundo plano', desc: 'Começar trabalhos longos sozinho', irreversivel: false, padrao: 'pedir' },
  { id: 'exportar', nome: 'Exportar projetos', desc: 'Baixar o projeto como arquivo', irreversivel: false, padrao: 'pedir' },
  { id: 'excluir', nome: 'Excluir arquivos ou projetos', desc: 'Apagar algo para sempre', irreversivel: true, padrao: 'pedir' },
  { id: 'publicar', nome: 'Publicar na Comunidade', desc: 'Mostrar uma criação para outras pessoas', irreversivel: true, padrao: 'pedir' },
  { id: 'compartilhar', nome: 'Compartilhar e convidar', desc: 'Criar links e chamar colaboradores', irreversivel: true, padrao: 'pedir' },
  { id: 'comprar', nome: 'Comprar no Marketplace', desc: 'Gastar dinheiro em recursos', irreversivel: true, padrao: 'pedir' },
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

type Ctx = {
  e: Estado;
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
    <Contexto.Provider value={{ e, set, toast, confirmar, nivel, executar, registrar }}>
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
