import React, { useEffect, useRef, useState } from 'react';
import { lerChaveGemini, Msg } from './estado';
import { perguntar, escolherModo, ErroIA, Turno, Parte } from './ia';
import { LuMic, LuMicOff, LuPaperclip, LuSend, LuX, LuSquare, LuSettings, LuGlobe, LuHistory, LuSquarePen, LuTrash2, LuGamepad2, LuFolder, LuZap, LuBrain, LuSparkles } from 'react-icons/lu';
import { useOrion, novoId, tempoAtras, Anexo, Conversa } from './estado';
import { Avatar } from './visuais';
import type { Tela } from './app';

const SEM_CHAVE = 'Para eu responder, coloque a sua chave do Gemini em Configurações → Inteligência. Sua mensagem ficou salva no histórico.';

type AnexoLocal = Anexo & { url?: string; tipo?: string; dados?: string };

function lerBase64(f: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] || '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(f);
  });
}

// Mostra a resposta com negrito, código e blocos de código, sem usar HTML vindo de fora.
function Inline({ t }: { t: string }) {
  const pedacos = t.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return <>{pedacos.map((p, i) => p.startsWith('**') && p.endsWith('**') && p.length > 4 ? <strong key={i}>{p.slice(2, -2)}</strong>
    : p.startsWith('`') && p.endsWith('`') && p.length > 2 ? <code key={i}>{p.slice(1, -1)}</code> : <React.Fragment key={i}>{p}</React.Fragment>)}</>;
}
export function Formatado({ texto }: { texto: string }) {
  const blocos = texto.split(/```/);
  return <>{blocos.map((b, i) => {
    if (i % 2 === 1) {
      const quebra = b.indexOf('\n');
      const codigo = quebra >= 0 && /^[\w+#-]*$/.test(b.slice(0, quebra).trim()) ? b.slice(quebra + 1) : b;
      return <pre key={i}><code>{codigo.replace(/\n$/, '')}</code></pre>;
    }
    return <div key={i} className="texto-livre">{b.split('\n').map((linha, j) => {
      const h = linha.match(/^#{1,4}\s+(.*)/);
      if (h) return <div key={j} className="md-titulo"><Inline t={h[1]} /></div>;
      const item = linha.match(/^\s*([-*•]|\d+[.)])\s+(.*)/);
      if (item) return <div key={j} className="md-item"><span className="md-marca">{/\d/.test(item[1]) ? item[1] : '•'}</span><span><Inline t={item[2]} /></span></div>;
      return <div key={j}>{linha ? <Inline t={linha} /> : '\u00a0'}</div>;
    })}</div>;
  })}</>;
}

function tamanhoBonito(b: number) {
  if (b < 1024) return b + ' B';
  if (b < 1024 * 1024) return (b / 1024).toFixed(0) + ' KB';
  return (b / 1024 / 1024).toFixed(1) + ' MB';
}

export function TelaConversa({ ir }: { ir: (t: Tela) => void }) {
  const { e, set, toast, confirmar } = useOrion();
  const [texto, setTexto] = useState('');
  const [anexos, setAnexos] = useState<AnexoLocal[]>([]);
  const [pensando, setPensando] = useState<string | null>(null);
  const parar = useRef<AbortController | null>(null);
  const [ouvindo, setOuvindo] = useState(false);
  const [historicoAberto, setHistoricoAberto] = useState(false);
  const rec = useRef<any>(null);
  const fim = useRef<HTMLDivElement>(null);
  const arquivo = useRef<HTMLInputElement>(null);

  const conversa = e.conversas.find(c => c.id === e.conversaAtual) || null;
  const recentes = [...e.projetos].sort((a, b) => b.editado - a.editado).slice(0, 4);

  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }); }, [conversa?.msgs.length, pensando]);

  const adicionar = (id: string, msgs: Msg[], titulo?: string) => set(s => {
    let lista = s.conversas;
    if (!lista.find(c => c.id === id)) lista = [{ id, titulo: (titulo || 'Conversa').slice(0, 48), msgs: [], editado: Date.now() }, ...lista];
    lista = lista.map(c => c.id === id ? { ...c, msgs: [...c.msgs, ...msgs], editado: Date.now() } : c);
    lista.sort((a, b) => b.editado - a.editado);
    return { ...s, conversas: lista, conversaAtual: id };
  });

  const enviar = async () => {
    const t = texto.trim();
    if ((!t && anexos.length === 0) || pensando) return;
    const id = conversa?.id || novoId();
    const anterior = conversa?.msgs || [];
    const msgU: Msg = { id: novoId(), de: 'usuario', texto: t, anexos: anexos.map(a => ({ nome: a.nome, tam: a.tam })), em: Date.now() };
    const enviados = anexos;
    adicionar(id, [msgU], t || anexos[0]?.nome);
    setTexto('');
    anexos.forEach(a => a.url && URL.revokeObjectURL(a.url));
    setAnexos([]);

    const chave = lerChaveGemini();
    if (!chave) { adicionar(id, [{ id: novoId(), de: 'sistema', texto: SEM_CHAVE, em: Date.now() }]); return; }

    const turnos: Turno[] = anterior.filter(m => (m.de === 'usuario' || m.de === 'orion') && m.texto).slice(-20)
      .map(m => ({ role: m.de === 'usuario' ? 'user' : 'model', parts: [{ text: m.texto }] }));
    const partes: Parte[] = [];
    const outros = enviados.filter(a => !a.dados).map(a => a.nome);
    let pedido = t;
    if (outros.length) pedido += `${pedido ? '\n\n' : ''}(Arquivos anexados que você ainda não consegue abrir: ${outros.join(', ')})`;
    if (pedido) partes.push({ text: pedido });
    enviados.filter(a => a.dados).forEach(a => partes.push({ inlineData: { mimeType: a.tipo!, data: a.dados! } }));
    if (!partes.some(p => 'text' in p)) partes.unshift({ text: 'O que você vê nesta imagem?' });
    turnos.push({ role: 'user', parts: partes });

    const ctrl = new AbortController();
    parar.current = ctrl;
    setPensando(id);
    try {
      const r = await perguntar({ chave, modo: escolherModo(e.modo, t), nome: e.nomeAssistente, estilo: e.estilo, turnos, sinal: ctrl.signal, internet: e.internet });
      adicionar(id, [{ id: novoId(), de: 'orion', texto: r.texto, em: Date.now(), modelo: r.modelo, fontes: r.fontes, semInternet: r.semInternet }]);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') adicionar(id, [{ id: novoId(), de: 'sistema', texto: 'Resposta interrompida.', em: Date.now() }]);
      else adicionar(id, [{ id: novoId(), de: 'sistema', texto: err instanceof ErroIA ? err.message : 'Algo deu errado ao falar com o Gemini.', em: Date.now() }]);
    } finally {
      setPensando(null);
      parar.current = null;
    }
  };

  const escolherArquivos = (lista: FileList | null) => {
    if (!lista) return;
    Array.from(lista).slice(0, 10).forEach(async f => {
      const img = /^image\/(png|jpeg|webp|heic|heif)$/.test(f.type) && f.size <= 4 * 1024 * 1024;
      const novo: AnexoLocal = { nome: f.name, tam: f.size, url: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined, tipo: f.type };
      if (img) { try { novo.dados = await lerBase64(f); } catch { /* fica só o nome */ } }
      setAnexos(a => [...a, novo].slice(0, 10));
    });
  };

  const microfone = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { toast('Este navegador não reconhece voz. No Chrome e no Edge funciona.'); return; }
    if (ouvindo) { rec.current?.stop(); return; }
    const r = new SR();
    r.lang = 'pt-BR';
    r.interimResults = true;
    r.continuous = false;
    const base = texto ? texto.trim() + ' ' : '';
    r.onresult = (ev: any) => {
      let falado = '';
      for (let i = 0; i < ev.results.length; i++) falado += ev.results[i][0].transcript;
      setTexto(base + falado);
    };
    r.onerror = (ev: any) => { toast(ev.error === 'not-allowed' ? 'O microfone não foi liberado.' : 'Não consegui ouvir. Tente de novo.'); };
    r.onend = () => setOuvindo(false);
    rec.current = r;
    setOuvindo(true);
    try { r.start(); } catch { setOuvindo(false); }
  };

  const novaConversa = () => { set(s => ({ ...s, conversaAtual: null })); setHistoricoAberto(false); };
  const abrir = (id: string) => { set(s => ({ ...s, conversaAtual: id })); setHistoricoAberto(false); };
  const apagar = async (c: Conversa) => {
    const ok = await confirmar({ titulo: 'Apagar conversa?', texto: `"${c.titulo}" será apagada deste aparelho.`, botao: 'Apagar', perigo: true });
    if (!ok) return;
    set(s => ({ ...s, conversas: s.conversas.filter(x => x.id !== c.id), conversaAtual: s.conversaAtual === c.id ? null : s.conversaAtual }));
  };

  const modos: { id: typeof e.modo; nome: string; icone: React.ReactNode }[] = [
    { id: 'auto', nome: 'Automático', icone: <LuSparkles /> },
    { id: 'rapido', nome: 'Rápido', icone: <LuZap /> },
    { id: 'avancado', nome: 'Avançado', icone: <LuBrain /> },
  ];

  return (
    <div className="conversa">
      <div className="conversa-topo">
        <button className="btn fantasma" onClick={() => setHistoricoAberto(true)} data-testid="abrir-historico"><LuHistory /> Histórico</button>
        <button className="btn fantasma" onClick={novaConversa}><LuSquarePen /> Nova conversa</button>
      </div>

      <div className="conversa-corpo">
        {!conversa ? (
          <div className="boas-vindas">
            <Avatar tipo={e.representacao} tamanho={150} />
            <h1 className="saudacao">Olá! Como posso ajudar?</h1>
            <p className="sub">Eu sou o {e.nomeAssistente}.{lerChaveGemini() ? '' : ' Para eu responder, coloque sua chave do Gemini em Configurações → Inteligência.'}</p>
            <div className="atalhos">
              <button className="atalho" onClick={() => ir('jogos')}><LuGamepad2 /><span>Criar jogos</span></button>
              <button className="atalho" onClick={() => ir('projetos')}><LuFolder /><span>Meus projetos</span></button>
            </div>
            <div className="duas-colunas">
              <section>
                <h2 className="secao">Projetos recentes</h2>
                {recentes.length === 0 ? <p className="vazio">Nenhum projeto ainda.</p> : (
                  <ul className="lista-simples">
                    {recentes.map(p => <li key={p.id}><button onClick={() => ir('projetos')}>{p.nome}<small>{tempoAtras(p.editado)}</small></button></li>)}
                  </ul>
                )}
              </section>
              <section>
                <h2 className="secao">Conversas</h2>
                {e.conversas.length === 0 ? <p className="vazio">Nenhuma conversa ainda.</p> : (
                  <ul className="lista-simples">
                    {e.conversas.slice(0, 4).map(c => <li key={c.id}><button onClick={() => abrir(c.id)}>{c.titulo}<small>{tempoAtras(c.editado)}</small></button></li>)}
                  </ul>
                )}
              </section>
            </div>
          </div>
        ) : (
          <div className="mensagens">
            {conversa.msgs.map(m => (
              <div key={m.id} className={'msg ' + m.de}>
                {m.de === 'sistema' && <div className="msg-rotulo">Aviso</div>}
                {m.de === 'orion' && <div className="msg-rotulo">{e.nomeAssistente}{m.modelo ? <small> · {m.modelo}</small> : null}</div>}
                {m.texto && (m.de === 'orion' ? <div className="msg-texto formatado"><Formatado texto={m.texto} /></div> : <div className="msg-texto">{m.texto}</div>)}
                {m.semInternet && <div className="sem-internet" title={m.semInternet}>Não consegui pesquisar na internet nesta resposta ({m.semInternet}).</div>}
                {m.fontes && m.fontes.length > 0 && (
                  <div className="fontes"><span className="fontes-rotulo"><LuGlobe /> Pesquisado na internet</span>
                    {m.fontes.map((f, i) => <a key={i} href={f.url} target="_blank" rel="noopener noreferrer" className="fonte">{f.titulo}</a>)}
                  </div>
                )}
                {m.de === 'sistema' && m.texto.includes('Configurações → Inteligência') && (
                  <button className="btn msg-btn" onClick={() => { location.hash = 'config'; sessionStorage.setItem('orion_abrir', 'inteligencia'); }}><LuSettings /> Abrir Inteligência</button>
                )}
                {m.anexos && m.anexos.length > 0 && (
                  <div className="msg-anexos">{m.anexos.map((a, i) => <span key={i} className="chip"><LuPaperclip />{a.nome}</span>)}</div>
                )}
              </div>
            ))}
            {pensando === conversa.id && <div className="msg orion pensando" aria-live="polite"><div className="msg-rotulo">{e.nomeAssistente}</div><span className="pontos"><i /><i /><i /></span> Pensando…</div>}
            <div ref={fim} />
          </div>
        )}
      </div>

      <div className="compositor-area">
        <div className="modos" role="radiogroup" aria-label="Modo de raciocínio">
          {modos.map(m => (
            <button key={m.id} role="radio" aria-checked={e.modo === m.id} className={'modo ' + (e.modo === m.id ? 'ativo' : '')} onClick={() => set(s => ({ ...s, modo: m.id }))}>
              {m.icone}{m.nome}
            </button>
          ))}
        </div>
        {anexos.length > 0 && (
          <div className="anexos">
            {anexos.map((a, i) => (
              <span key={i} className="chip anexo">
                {a.url ? <img src={a.url} alt="" /> : <LuPaperclip />}
                <span className="anexo-nome">{a.nome}</span><small>{tamanhoBonito(a.tam)}</small>
                <button aria-label={'Remover ' + a.nome} onClick={() => setAnexos(l => l.filter((_, j) => j !== i))}><LuX /></button>
              </span>
            ))}
          </div>
        )}
        <div className={'compositor ' + (ouvindo ? 'ouvindo' : '')}>
          <button className="icone-btn" aria-label="Enviar imagens e arquivos" onClick={() => arquivo.current?.click()}><LuPaperclip /></button>
          <input ref={arquivo} type="file" multiple hidden onChange={ev => { escolherArquivos(ev.target.files); ev.target.value = ''; }} data-testid="arquivo" />
          <textarea
            value={texto}
            placeholder={ouvindo ? 'Ouvindo…' : `Mensagem para o ${e.nomeAssistente}`}
            rows={1}
            onChange={ev => setTexto(ev.target.value)}
            onKeyDown={ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); enviar(); } }}
            aria-label="Mensagem"
          />
          <button className={'icone-btn ' + (ouvindo ? 'gravando' : '')} aria-label={ouvindo ? 'Parar de ouvir' : 'Falar'} onClick={microfone}>{ouvindo ? <LuMicOff /> : <LuMic />}</button>
          {pensando ? <button className="icone-btn enviar" aria-label="Parar resposta" onClick={() => parar.current?.abort()}><LuSquare /></button>
            : <button className="icone-btn enviar" aria-label="Enviar" onClick={enviar} disabled={!texto.trim() && anexos.length === 0}><LuSend /></button>}
        </div>
      </div>

      {historicoAberto && (
        <div className="gaveta-fundo" onClick={() => setHistoricoAberto(false)}>
          <aside className="gaveta" onClick={ev => ev.stopPropagation()} aria-label="Histórico de conversas">
            <div className="gaveta-topo">
              <h2>Histórico</h2>
              <button className="icone-btn" aria-label="Fechar" onClick={() => setHistoricoAberto(false)}><LuX /></button>
            </div>
            <button className="btn primario largo" onClick={novaConversa}><LuSquarePen /> Nova conversa</button>
            {e.conversas.length === 0 ? <p className="vazio">Nenhuma conversa ainda.</p> : (
              <ul className="historico">
                {e.conversas.map(c => (
                  <li key={c.id} className={c.id === e.conversaAtual ? 'atual' : ''}>
                    <button className="hist-abrir" onClick={() => abrir(c.id)}>
                      <span>{c.titulo}</span><small>{tempoAtras(c.editado)} · {Math.ceil(c.msgs.length / 2)} msg</small>
                    </button>
                    <button className="icone-btn" aria-label={'Apagar ' + c.titulo} onClick={() => apagar(c)}><LuTrash2 /></button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
