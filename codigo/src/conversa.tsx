import React, { useEffect, useRef, useState } from 'react';
import { LuMic, LuMicOff, LuPaperclip, LuSend, LuX, LuHistory, LuSquarePen, LuTrash2, LuImage, LuGamepad2, LuFolder, LuZap, LuBrain, LuSparkles } from 'react-icons/lu';
import { useOrion, novoId, tempoAtras, Anexo, Conversa } from './estado';
import { Avatar } from './visuais';
import type { Tela } from './app';

const AVISO = 'Ainda não estou ligado a uma IA. A conversa de verdade chega na etapa 3 do plano. Sua mensagem ficou salva no histórico deste aparelho.';

function tamanhoBonito(b: number) {
  if (b < 1024) return b + ' B';
  if (b < 1024 * 1024) return (b / 1024).toFixed(0) + ' KB';
  return (b / 1024 / 1024).toFixed(1) + ' MB';
}

export function TelaConversa({ ir }: { ir: (t: Tela) => void }) {
  const { e, set, toast, confirmar } = useOrion();
  const [texto, setTexto] = useState('');
  const [anexos, setAnexos] = useState<(Anexo & { url?: string })[]>([]);
  const [ouvindo, setOuvindo] = useState(false);
  const [historicoAberto, setHistoricoAberto] = useState(false);
  const rec = useRef<any>(null);
  const fim = useRef<HTMLDivElement>(null);
  const arquivo = useRef<HTMLInputElement>(null);

  const conversa = e.conversas.find(c => c.id === e.conversaAtual) || null;
  const recentes = [...e.projetos].sort((a, b) => b.editado - a.editado).slice(0, 4);

  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }); }, [conversa?.msgs.length]);

  const enviar = () => {
    const t = texto.trim();
    if (!t && anexos.length === 0) return;
    const agora = Date.now();
    const msgU = { id: novoId(), de: 'usuario' as const, texto: t, anexos: anexos.map(a => ({ nome: a.nome, tam: a.tam })), em: agora };
    const msgS = { id: novoId(), de: 'sistema' as const, texto: AVISO, em: agora + 1 };
    set(s => {
      let lista = s.conversas;
      let id = s.conversaAtual;
      if (!id || !lista.find(c => c.id === id)) {
        id = novoId();
        const nova: Conversa = { id, titulo: (t || anexos[0]?.nome || 'Conversa').slice(0, 48), msgs: [], editado: agora };
        lista = [nova, ...lista];
      }
      lista = lista.map(c => c.id === id ? { ...c, msgs: [...c.msgs, msgU, msgS], editado: agora } : c);
      lista.sort((a, b) => b.editado - a.editado);
      return { ...s, conversas: lista, conversaAtual: id };
    });
    setTexto('');
    anexos.forEach(a => a.url && URL.revokeObjectURL(a.url));
    setAnexos([]);
  };

  const escolherArquivos = (lista: FileList | null) => {
    if (!lista) return;
    const novos = Array.from(lista).map(f => ({ nome: f.name, tam: f.size, url: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined }));
    setAnexos(a => [...a, ...novos].slice(0, 10));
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
            <p className="sub">Eu sou o {e.nomeAssistente}. Ainda estou em construção: esta é a etapa 1.</p>
            <div className="atalhos">
              <button className="atalho" onClick={() => ir('imagens')}><LuImage /><span>Criar imagens</span></button>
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
                {m.de === 'sistema' && <div className="msg-rotulo">Aviso do sistema</div>}
                {m.texto && <div className="msg-texto">{m.texto}</div>}
                {m.anexos && m.anexos.length > 0 && (
                  <div className="msg-anexos">{m.anexos.map((a, i) => <span key={i} className="chip"><LuPaperclip />{a.nome}</span>)}</div>
                )}
              </div>
            ))}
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
          <button className="icone-btn enviar" aria-label="Enviar" onClick={enviar} disabled={!texto.trim() && anexos.length === 0}><LuSend /></button>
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
