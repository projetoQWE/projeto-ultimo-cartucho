import React, { useEffect, useState } from 'react';
import { LuSearch, LuChevronLeft, LuChevronRight, LuShield, LuLock, LuWifi, LuWifiOff, LuDownload, LuTrash2, LuSettings, LuListChecks, LuKeyRound, LuEye, LuEyeOff, LuExternalLink } from 'react-icons/lu';
import { useOrion, ACOES, Nivel, padrao, baixar, tempoAtras, lerChaveGemini, salvarChaveGemini } from './estado';
import { perguntar, ErroIA } from './ia';
import { criarConta, entrar, esqueciSenha, trocarSenha, ErroNuvem } from './nuvem';
import { EmBreve, Orbita, Personagem } from './visuais';
import type { Tela } from './app';

type Cat = { id: string; nome: string; chaves: string; etapa?: number };
const CATS: Cat[] = [
  { id: 'inteligencia', nome: 'Inteligência (chave do Gemini)', chaves: 'ia gemini chave api responder cérebro google' },
  { id: 'conta', nome: 'Conta', chaves: 'login entrar criar conta email senha sair visitante nuvem' },
  { id: 'seguranca', nome: 'Segurança', chaves: 'senha duas etapas sessões dispositivos recuperação', etapa: 2 },
  { id: 'aparencia', nome: 'Aparência', chaves: 'cor tema animações órbita personagem visual' },
  { id: 'voz', nome: 'Voz e áudio', chaves: 'voz feminina masculina microfone falar ouvir' },
  { id: 'personalidade', nome: 'Personalidade', chaves: 'nome assistente estilo profissional amigável didática criativa técnica modo rápido avançado' },
  { id: 'memoria', nome: 'Memória', chaves: 'lembrar memória automática apagar', etapa: 4 },
  { id: 'privacidade', nome: 'Privacidade', chaves: 'exportar dados apagar privacidade' },
  { id: 'permissoes', nome: 'Automação e permissões', chaves: 'permissões automático autorização ações revogar histórico' },
  { id: 'notificacoes', nome: 'Notificações', chaves: 'avisos alertas', etapa: 10 },
  { id: 'idiomas', nome: 'Idiomas', chaves: 'idioma língua inglês espanhol francês alemão japonês português' },
  { id: 'sincronizacao', nome: 'Sincronização', chaves: 'sincronizar nuvem dispositivos', etapa: 11 },
  { id: 'internet', nome: 'Internet', chaves: 'pesquisa automática busca google notícias atual' },
  { id: 'offline', nome: 'Modo offline', chaves: 'sem internet conexão offline' },
  { id: 'jogos', nome: 'Jogos', chaves: 'motor exportação estúdio', etapa: 8 },
  { id: 'arquivos', nome: 'Arquivos', chaves: 'pdf planilhas apresentações documentos', etapa: 5 },
  { id: 'armazenamento', nome: 'Armazenamento', chaves: 'espaço dados ocupado limpar' },
  { id: 'atualizacoes', nome: 'Atualizações', chaves: 'versão novidades notas' },
];

const PREVISTO: Record<string, string[]> = {
  seguranca: ['Autenticação em duas etapas', 'Lista de dispositivos e histórico de sessões', 'Encerrar sessões de longe', 'Recuperação de conta'],
  memoria: ['Consultar o que o Orion lembra', 'Editar e corrigir lembranças', 'Apagar lembranças', 'Desligar a memória automática'],
  notificacoes: ['Projetos e criações concluídas', 'Tarefas em segundo plano', 'Sincronização', 'Avisos importantes'],
  sincronizacao: ['Sincronização automática ou manual', 'Aviso de alterações pendentes', 'Conversas, memória, projetos, arquivos e configurações'],
  jogos: ['Qualidade da prévia', 'Formato de exportação padrão', 'Pasta padrão dos projetos'],
  arquivos: ['Criar PDFs, planilhas e apresentações', 'Abrir e editar arquivos', 'Organizar pastas'],
};

export function Alternador({ ligado, aoMudar, rotulo, desativado }: { ligado: boolean; aoMudar: (v: boolean) => void; rotulo: string; desativado?: boolean }) {
  return (
    <button role="switch" aria-checked={ligado} aria-label={rotulo} disabled={desativado} className={'alternador ' + (ligado ? 'ligado' : '')} onClick={() => aoMudar(!ligado)}><span /></button>
  );
}

function Linha({ titulo, desc, children }: { titulo: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="linha-config">
      <div><div className="lc-titulo">{titulo}</div>{desc && <div className="lc-desc">{desc}</div>}</div>
      <div className="lc-controle">{children}</div>
    </div>
  );
}

function vozes(): SpeechSynthesisVoice[] {
  try { return window.speechSynthesis?.getVoices() || []; } catch { return []; }
}

function Detalhe({ id, ir }: { id: string; ir: (t: Tela) => void }) {
  const { e, set, toast, confirmar } = useOrion();
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const a = () => setOnline(navigator.onLine);
    window.addEventListener('online', a); window.addEventListener('offline', a);
    return () => { window.removeEventListener('online', a); window.removeEventListener('offline', a); };
  }, []);
  const cat = CATS.find(c => c.id === id)!;

  if (PREVISTO[id]) {
    return (
      <>
        {cat.etapa && <div className="cartao aviso-etapa"><EmBreve etapa={cat.etapa} /><p>Estas opções ainda não funcionam. Elas serão construídas na etapa {cat.etapa}.</p></div>}
        <ul className="lista-prevista">{PREVISTO[id].map(x => <li key={x}>{x}</li>)}</ul>
      </>
    );
  }

  if (id === 'inteligencia') return <Inteligencia />;
  if (id === 'conta') return <Conta />;

  if (id === 'internet') {
    return (
      <>
        <Linha titulo="Pesquisar na internet" desc="O Orion pesquisa no Google quando a pergunta precisa de informação atual, e mostra os links usados.">
          <Alternador rotulo="Pesquisar na internet" ligado={e.internet} aoMudar={v => set(s => ({ ...s, internet: v }))} />
        </Linha>
        <p className="sub nota">A pesquisa gasta a cota gratuita do Gemini. Se ela não estiver disponível na sua chave, o Orion responde sem pesquisar.</p>
      </>
    );
  }

  if (id === 'aparencia') {
    const cores: { id: typeof e.cor; nome: string }[] = [{ id: 'azul', nome: 'Azul' }, { id: 'ciano', nome: 'Ciano' }, { id: 'roxo', nome: 'Roxo' }, { id: 'verde', nome: 'Verde' }];
    return (
      <>
        <Linha titulo="Tema" desc="O Orion usa o tema escuro."><span className="etiqueta">Escuro</span></Linha>
        <Linha titulo="Cor de destaque" desc="Muda botões, brilhos e a Órbita.">
          <div className="cores" role="radiogroup" aria-label="Cor de destaque">
            {cores.map(c => <button key={c.id} role="radio" aria-checked={e.cor === c.id} aria-label={c.nome} className={'cor cor-' + c.id + (e.cor === c.id ? ' ativa' : '')} onClick={() => set(s => ({ ...s, cor: c.id }))} />)}
          </div>
        </Linha>
        <Linha titulo="Animações" desc="Desligue para economizar bateria."><Alternador rotulo="Animações" ligado={e.animacoes} aoMudar={v => set(s => ({ ...s, animacoes: v }))} /></Linha>
        <div className="lc-titulo espaco">Como o assistente aparece</div>
        <div className="representacoes" role="radiogroup" aria-label="Representação do assistente">
          <button role="radio" aria-checked={e.representacao === 'orbita'} className={'repr ' + (e.representacao === 'orbita' ? 'ativa' : '')} onClick={() => set(s => ({ ...s, representacao: 'orbita' }))}><Orbita tamanho={90} /><span>Órbita Orion</span></button>
          <button role="radio" aria-checked={e.representacao === 'personagem'} className={'repr ' + (e.representacao === 'personagem' ? 'ativa' : '')} onClick={() => set(s => ({ ...s, representacao: 'personagem' }))}><Personagem tamanho={90} /><span>Personagem virtual</span></button>
        </div>
      </>
    );
  }

  if (id === 'voz') {
    const ouvir = () => {
      const ss = window.speechSynthesis;
      if (!ss) { toast('Este navegador não tem voz.'); return; }
      const u = new SpeechSynthesisUtterance(`Olá! Eu sou o ${e.nomeAssistente}. Esta é a minha voz ${e.voz}.`);
      u.lang = 'pt-BR';
      const pt = vozes().filter(v => v.lang.toLowerCase().startsWith('pt'));
      const fem = /(female|feminina|francisca|maria|luciana|vit[oó]ria|camila|joana|helena|thalita|leila|google português)/i;
      const masc = /(male|masculin|daniel|ant[oô]nio|felipe|ricardo|duarte|joaquim|donato|fabio|humberto|valerio|julio)/i;
      const escolhida = pt.find(v => (e.voz === 'feminina' ? fem : masc).test(v.name) && !(e.voz === 'feminina' && /male/i.test(v.name) && !/female/i.test(v.name)));
      if (escolhida) u.voice = escolhida;
      else if (pt[0]) { u.voice = pt[0]; toast(`Este aparelho não tem voz ${e.voz} em português; usei a que existe.`); }
      ss.cancel(); ss.speak(u);
    };
    return (
      <>
        <Linha titulo="Voz do assistente" desc="Usa as vozes do próprio aparelho.">
          <div className="segmentado">
            {(['feminina', 'masculina'] as const).map(v => <button key={v} className={e.voz === v ? 'ativo' : ''} aria-pressed={e.voz === v} onClick={() => set(s => ({ ...s, voz: v }))}>{v === 'feminina' ? 'Feminina' : 'Masculina'}</button>)}
          </div>
        </Linha>
        <Linha titulo="Ouvir exemplo"><button className="btn" onClick={ouvir}>Ouvir</button></Linha>
        <Linha titulo="Apertar para falar" desc="O botão de microfone da conversa já transforma sua fala em texto."><span className="etiqueta ok">Funciona</span></Linha>
        <Linha titulo="Conversa contínua" desc="Conversar como numa ligação."><EmBreve etapa={6} /></Linha>
        <Linha titulo="Respostas faladas e interromper"><EmBreve etapa={6} /></Linha>
      </>
    );
  }

  if (id === 'personalidade') {
    const estilos = [['adaptavel', 'Inteligente e adaptável'], ['profissional', 'Profissional'], ['amigavel', 'Amigável'], ['didatica', 'Didática'], ['criativa', 'Criativa'], ['tecnica', 'Técnica']];
    return (
      <>
        <Linha titulo="Nome do assistente" desc="Aparece na conversa.">
          <input className="campo" value={e.nomeAssistente} maxLength={24} onChange={ev => set(s => ({ ...s, nomeAssistente: ev.target.value }))} onBlur={() => set(s => ({ ...s, nomeAssistente: s.nomeAssistente.trim() || 'Orion' }))} aria-label="Nome do assistente" />
        </Linha>
        <Linha titulo="Personalidade" desc="Muda o jeito de responder.">
          <select className="campo" value={e.estilo} onChange={ev => set(s => ({ ...s, estilo: ev.target.value }))} aria-label="Personalidade">
            {estilos.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </select>
        </Linha>
        <Linha titulo="Modo de raciocínio padrão">
          <select className="campo" value={e.modo} onChange={ev => set(s => ({ ...s, modo: ev.target.value as typeof e.modo }))} aria-label="Modo de raciocínio padrão">
            <option value="auto">Automático</option><option value="rapido">Rápido</option><option value="avancado">Avançado</option>
          </select>
        </Linha>
        <Linha titulo="Especialistas personalizados"><EmBreve etapa={3} /></Linha>
      </>
    );
  }

  if (id === 'privacidade') {
    const exportar = () => baixar('meus-dados-orion.json', JSON.stringify(e, null, 2));
    const apagar = async () => {
      const ok = await confirmar({ titulo: 'Apagar todos os dados?', texto: 'Projetos, conversas, configurações e permissões deste aparelho serão apagados para sempre.', botao: 'Apagar tudo', perigo: true });
      if (!ok) return;
      set(() => padrao());
      salvarChaveGemini('');
      toast('Dados apagados');
    };
    return (
      <>
        <Linha titulo="Exportar meus dados" desc="Baixa tudo o que o Orion guardou neste aparelho."><button className="btn" onClick={exportar}><LuDownload /> Exportar</button></Linha>
        <Linha titulo="Apagar todos os dados" desc="Não dá para desfazer."><button className="btn perigo" onClick={apagar}><LuTrash2 /> Apagar</button></Linha>
        <Linha titulo="Excluir conta"><EmBreve etapa={2} /></Linha>
      </>
    );
  }

  if (id === 'permissoes') {
    return (
      <>
        <p className="sub">Escolha o que o Orion pode fazer sozinho e o que precisa da sua autorização, no geral ou em cada projeto.</p>
        <button className="btn primario" onClick={() => ir('permissoes')}><LuShield /> Abrir permissões</button>
      </>
    );
  }

  if (id === 'idiomas') {
    const outros = ['English', 'Español', 'Français', 'Deutsch', '日本語'];
    return (
      <>
        <Linha titulo="Português brasileiro"><span className="etiqueta ok">Em uso</span></Linha>
        {outros.map(o => <Linha key={o} titulo={o}><EmBreve etapa={2} /></Linha>)}
      </>
    );
  }

  if (id === 'offline') {
    return (
      <>
        <Linha titulo="Conexão agora">{online ? <span className="etiqueta ok"><LuWifi /> Conectado</span> : <span className="etiqueta"><LuWifiOff /> Sem internet</span>}</Linha>
        <p className="sub">Projetos, conversas e configurações ficam salvos neste aparelho e abrem mesmo sem internet.</p>
        <Linha titulo="Sincronizar quando voltar a conexão"><EmBreve etapa={11} /></Linha>
      </>
    );
  }

  if (id === 'armazenamento') {
    let bytes = 0;
    try { bytes = (localStorage.getItem('orion_v1') || '').length * 2; } catch { /* */ }
    return (
      <>
        <Linha titulo="Espaço usado neste aparelho"><b>{bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KB'}</b></Linha>
        <Linha titulo="Projetos"><b>{e.projetos.length}</b></Linha>
        <Linha titulo="Conversas"><b>{e.conversas.length}</b></Linha>
        <Linha titulo="Registros de ações"><b>{e.historico.length}</b></Linha>
      </>
    );
  }

  if (id === 'atualizacoes') {
    return (
      <>
        <Linha titulo="Versão"><b>0.4.0 · conta e nuvem</b></Linha>
        <div className="lc-titulo espaco">Novidades desta versão</div>
        <ul className="lista-prevista">
          <li>Conta com e-mail e senha; projetos e conversas salvos na nuvem</li>
          <li>Pesquisa na internet com a Busca Google, com os links usados (Configurações → Internet)</li>
          <li>O Orion responde usando a sua chave do Gemini (Configurações → Inteligência)</li>
          <li>Entender fotos anexadas, botão para parar a resposta</li>
          <li>Criar imagens e Marketplace foram retirados (dependiam de pagamento)</li>
          <li>Interface completa com menu lateral no computador e menu inferior no celular</li>
          <li>Órbita Orion e personagem virtual</li>
          <li>Projetos com pastas, favoritos, renomear, duplicar, exportar e excluir</li>
          <li>Permissões: automático, pedir autorização ou bloqueado, com histórico</li>
          <li>Microfone transforma fala em texto; anexar arquivos</li>
        </ul>
        <Linha titulo="Atualizações automáticas"><EmBreve etapa={11} /></Linha>
      </>
    );
  }
  return null;
}

function Conta() {
  const { sessao, nuvem, aoEntrar, aoSair, toast, confirmar } = useOrion();
  const [aba, setAba] = useState<'entrar' | 'criar'>('entrar');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [ver, setVer] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [novaSenha, setNovaSenha] = useState('');

  const enviar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setAviso(null);
    const em = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(em)) { setAviso({ ok: false, texto: 'Esse e-mail não parece válido.' }); return; }
    if (senha.length < 6) { setAviso({ ok: false, texto: 'A senha precisa ter pelo menos 6 caracteres.' }); return; }
    setOcupado(true);
    try {
      if (aba === 'criar') {
        const r = await criarConta(nome.trim() || em.split('@')[0], em, senha);
        if (r.sessao) { await aoEntrar(r.sessao); toast('Conta criada! Você entrou.'); }
        else { setAviso({ ok: true, texto: `Quase lá! Mandei um e-mail para ${em}. Abra e toque no link para confirmar. Depois volte aqui e toque em "Entrar".` }); setAba('entrar'); }
      } else {
        const s = await entrar(em, senha);
        await aoEntrar(s);
        toast('Você entrou!');
      }
      setSenha('');
    } catch (err) {
      setAviso({ ok: false, texto: err instanceof ErroNuvem ? err.message : 'Algo deu errado. Tente de novo.' });
    } finally { setOcupado(false); }
  };
  const esqueci = async () => {
    const em = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(em)) { setAviso({ ok: false, texto: 'Escreva o seu e-mail acima e toque de novo em "Esqueci a senha".' }); return; }
    setOcupado(true);
    try { await esqueciSenha(em); setAviso({ ok: true, texto: `Se existir uma conta com ${em}, chegou um e-mail com um link para entrar e trocar a senha.` }); }
    catch (err) { setAviso({ ok: false, texto: err instanceof ErroNuvem ? err.message : 'Não consegui mandar o e-mail.' }); }
    finally { setOcupado(false); }
  };
  const sairDaConta = async () => {
    const ok = await confirmar({ titulo: 'Sair da conta?', texto: 'Seus projetos e conversas continuam neste aparelho e na nuvem. Para ver de novo os dados da nuvem, é só entrar outra vez.', botao: 'Sair' });
    if (!ok) return;
    await aoSair(); toast('Você saiu da conta');
  };
  const mudarSenha = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (novaSenha.length < 6) { setAviso({ ok: false, texto: 'A senha precisa ter pelo menos 6 caracteres.' }); return; }
    setOcupado(true);
    try { await trocarSenha(novaSenha); setNovaSenha(''); setAviso({ ok: true, texto: 'Senha trocada!' }); }
    catch (err) { setAviso({ ok: false, texto: err instanceof ErroNuvem ? err.message : 'Não consegui trocar a senha.' }); }
    finally { setOcupado(false); }
  };

  if (sessao) {
    const status = { desligada: 'Desligada', baixando: 'Buscando seus dados…', salvando: 'Salvando…', salvo: nuvem.em ? `Salvo ${tempoAtras(nuvem.em)}` : 'Salvo', erro: nuvem.erro || 'Erro' }[nuvem.fase];
    return (
      <>
        <div className="cartao conta-cartao">
          <div className="avatar-usuario grande">{(sessao.nome || sessao.email).slice(0, 1).toUpperCase()}</div>
          <div><b>{sessao.nome}</b><small>{sessao.email}</small></div>
        </div>
        <Linha titulo="Salvar na nuvem" desc="Projetos, conversas, permissões e configurações. A chave do Gemini não vai para a nuvem.">
          <span className={'etiqueta ' + (nuvem.fase === 'erro' ? 'alerta' : nuvem.fase === 'salvo' ? 'ok' : '')} data-testid="status-nuvem">{status}</span>
        </Linha>
        <div className="lc-titulo espaco">Trocar a senha</div>
        <form className="campo-chave" onSubmit={mudarSenha}>
          <input className="campo" type="password" value={novaSenha} onChange={ev => setNovaSenha(ev.target.value)} placeholder="Nova senha (6 ou mais)" aria-label="Nova senha" autoComplete="new-password" />
          <button className="btn" type="submit" disabled={ocupado || !novaSenha}>Trocar</button>
        </form>
        {aviso && <div className={'resultado ' + (aviso.ok ? 'ok' : 'erro')} role="status">{aviso.texto}</div>}
        <div className="botoes-linha"><button className="btn perigo" onClick={sairDaConta}>Sair da conta</button></div>
        <p className="sub nota">Entrar com Google ou Apple vem depois.</p>
      </>
    );
  }

  return (
    <>
      <p className="sub">Com uma conta, seus projetos e conversas ficam salvos na nuvem e aparecem em qualquer aparelho em que você entrar.</p>
      <div className="segmentado abas-conta" role="tablist">
        <button role="tab" aria-selected={aba === 'entrar'} className={aba === 'entrar' ? 'ativo' : ''} onClick={() => { setAba('entrar'); setAviso(null); }}>Entrar</button>
        <button role="tab" aria-selected={aba === 'criar'} className={aba === 'criar' ? 'ativo' : ''} onClick={() => { setAba('criar'); setAviso(null); }}>Criar conta</button>
      </div>
      <form className="form-conta" onSubmit={enviar}>
        {aba === 'criar' && <label>Seu nome<input className="campo" value={nome} onChange={ev => setNome(ev.target.value)} maxLength={40} autoComplete="name" /></label>}
        <label>E-mail<input className="campo" type="email" value={email} onChange={ev => setEmail(ev.target.value)} autoComplete="email" autoCapitalize="off" inputMode="email" /></label>
        <label>Senha
          <span className="senha-linha">
            <input className="campo" type={ver ? 'text' : 'password'} value={senha} onChange={ev => setSenha(ev.target.value)} autoComplete={aba === 'criar' ? 'new-password' : 'current-password'} />
            <button type="button" className="icone-btn" aria-label={ver ? 'Esconder senha' : 'Mostrar senha'} onClick={() => setVer(v => !v)}>{ver ? <LuEyeOff /> : <LuEye />}</button>
          </span>
        </label>
        <button className="btn primario largo" type="submit" disabled={ocupado}>{ocupado ? 'Aguarde…' : aba === 'criar' ? 'Criar conta' : 'Entrar'}</button>
        {aba === 'entrar' && <button type="button" className="btn fantasma" onClick={esqueci} disabled={ocupado}>Esqueci a senha</button>}
      </form>
      {aviso && <div className={'resultado ' + (aviso.ok ? 'ok' : 'erro')} role="status">{aviso.texto}</div>}
      <p className="sub nota">Sem conta, tudo continua funcionando, só que salvo apenas neste aparelho. Entrar com Google ou Apple vem depois.</p>
    </>
  );
}

function Inteligencia() {
  const { toast, confirmar, e } = useOrion();
  const [guardada, setGuardada] = useState(lerChaveGemini());
  const [nova, setNova] = useState('');
  const [ver, setVer] = useState(false);
  const [testando, setTestando] = useState(false);
  const [resultado, setResultado] = useState<{ ok: boolean; texto: string } | null>(null);

  const testar = async (k: string) => {
    setTestando(true); setResultado(null);
    try {
      const r = await perguntar({ chave: k, modo: 'rapido', nome: e.nomeAssistente, estilo: 'adaptavel', turnos: [{ role: 'user', parts: [{ text: 'Diga apenas: Estou funcionando!' }] }] });
      setResultado({ ok: true, texto: `Funcionando! Resposta do ${r.modelo}: "${r.texto.slice(0, 80)}"` });
    } catch (err) {
      setResultado({ ok: false, texto: err instanceof ErroIA ? err.message : 'Não consegui testar agora.' });
    } finally { setTestando(false); }
  };
  const salvar = async () => {
    const k = nova.trim();
    if (!k) return;
    salvarChaveGemini(k); setGuardada(k); setNova(''); setVer(false);
    toast('Chave guardada neste aparelho');
    await testar(k);
  };
  const remover = async () => {
    const ok = await confirmar({ titulo: 'Remover a chave?', texto: 'O Orion para de responder neste aparelho até você colocar uma chave de novo.', botao: 'Remover', perigo: true });
    if (!ok) return;
    salvarChaveGemini(''); setGuardada(''); setResultado(null);
    toast('Chave removida');
  };

  return (
    <>
      <p className="sub">É a chave que liga o "cérebro" do Orion. Ela fica guardada <b>só neste aparelho</b>, nunca vai para o GitHub e não entra no "Exportar meus dados".</p>
      <Linha titulo="Situação">
        {guardada ? <span className="etiqueta ok"><LuKeyRound /> Chave guardada (…{guardada.slice(-4)})</span> : <span className="etiqueta">Sem chave</span>}
      </Linha>
      <div className="lc-titulo espaco">{guardada ? 'Trocar a chave' : 'Colar a chave'}</div>
      <form className="campo-chave" onSubmit={ev => { ev.preventDefault(); salvar(); }}>
        <input className="campo" type={ver ? 'text' : 'password'} value={nova} onChange={ev => setNova(ev.target.value)} placeholder="Cole aqui a chave do Gemini" aria-label="Chave do Gemini" autoComplete="off" autoCapitalize="off" spellCheck={false} />
        <button type="button" className="icone-btn" aria-label={ver ? 'Esconder chave' : 'Mostrar chave'} onClick={() => setVer(v => !v)}>{ver ? <LuEyeOff /> : <LuEye />}</button>
        <button type="submit" className="btn primario" disabled={!nova.trim() || testando}>Salvar</button>
      </form>
      {guardada && (
        <div className="botoes-linha">
          <button className="btn" onClick={() => testar(guardada)} disabled={testando}>{testando ? 'Testando…' : 'Testar a chave'}</button>
          <button className="btn perigo" onClick={remover}><LuTrash2 /> Remover</button>
        </div>
      )}
      {testando && <p className="sub">Testando…</p>}
      {resultado && <div className={'resultado ' + (resultado.ok ? 'ok' : 'erro')} role="status">{resultado.texto}</div>}
      <div className="lc-titulo espaco">Não tem chave?</div>
      <p className="sub">Crie uma grátis no Google AI Studio, em "Get API key".</p>
      <a className="btn" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer"><LuExternalLink /> Abrir Google AI Studio</a>
      <p className="sub nota">No plano gratuito, o Google tem um limite de mensagens por dia e pode usar as conversas para melhorar os produtos dele. Só coloque a chave em aparelhos seus.</p>
    </>
  );
}

export function TelaConfig({ ir }: { ir: (t: Tela) => void }) {
  const [busca, setBusca] = useState('');
  const [sel, setSel] = useState<string | null>(() => {
    try { const a = sessionStorage.getItem('orion_abrir'); sessionStorage.removeItem('orion_abrir'); return a; } catch { return null; }
  });
  const q = busca.trim().toLowerCase();
  const lista = CATS.filter(c => !q || (c.nome + ' ' + c.chaves).toLowerCase().includes(q));
  const cat = CATS.find(c => c.id === sel);
  return (
    <div className="pagina config">
      <header className="pag-topo">
        <div className="pag-icone"><LuSettings /></div>
        <div><h1>Configurações</h1><p className="sub">Tudo salvo neste aparelho.</p></div>
      </header>
      <div className={'config-grade ' + (sel ? 'com-detalhe' : '')}>
        <nav className="config-lista" aria-label="Categorias">
          <label className="busca"><LuSearch /><input value={busca} onChange={ev => setBusca(ev.target.value)} placeholder="Pesquisar configurações" aria-label="Pesquisar configurações" /></label>
          {lista.length === 0 && <p className="vazio">Nada encontrado.</p>}
          {lista.map(c => (
            <button key={c.id} className={'config-item ' + (sel === c.id ? 'ativo' : '')} onClick={() => setSel(c.id)}>
              <span>{c.nome}</span>{c.etapa ? <LuLock className="cadeado" aria-label="em breve" /> : null}<LuChevronRight />
            </button>
          ))}
        </nav>
        <section className="config-detalhe">
          {cat ? (
            <>
              <button className="btn fantasma voltar" onClick={() => setSel(null)}><LuChevronLeft /> Voltar</button>
              <h2>{cat.nome}</h2>
              <Detalhe id={cat.id} ir={ir} />
            </>
          ) : <p className="vazio">Escolha uma categoria.</p>}
        </section>
      </div>
    </div>
  );
}

export function TelaPermissoes() {
  const { e, set, registrar, confirmar, toast } = useOrion();
  const [escopo, setEscopo] = useState<string>('geral');
  const projeto = e.projetos.find(p => p.id === escopo);

  const valorGeral = (id: string) => e.permissoes[id];
  const valorProj = (id: string) => projeto ? e.permProjeto[projeto.id]?.[id] : undefined;

  const mudar = (acao: string, v: Nivel | 'herdar') => {
    const a = ACOES.find(x => x.id === acao)!;
    const nomeN = { auto: 'Automático', pedir: 'Pedir autorização', bloqueado: 'Bloqueado', herdar: 'Usar regra geral' }[v];
    if (!projeto) {
      if (v === 'herdar') return;
      set(s => ({ ...s, permissoes: { ...s.permissoes, [acao]: v } }));
      registrar(`Permissão geral: "${a.nome}" → ${nomeN}`);
    } else {
      set(s => {
        const atual = { ...(s.permProjeto[projeto.id] || {}) };
        if (v === 'herdar') delete atual[acao]; else atual[acao] = v;
        return { ...s, permProjeto: { ...s.permProjeto, [projeto.id]: atual } };
      });
      registrar(`Permissão em "${projeto.nome}": "${a.nome}" → ${nomeN}`);
    }
  };

  const revogar = async () => {
    const ok = await confirmar({ titulo: 'Revogar permissões?', texto: projeto ? `As regras próprias de "${projeto.nome}" serão apagadas e ele volta a usar a regra geral.` : 'Todas as ações voltam para "Pedir autorização" e as regras dos projetos são apagadas.', botao: 'Revogar' });
    if (!ok) return;
    if (projeto) {
      set(s => { const pp = { ...s.permProjeto }; delete pp[projeto.id]; return { ...s, permProjeto: pp }; });
      registrar(`Permissões de "${projeto.nome}" revogadas`);
    } else {
      set(s => ({ ...s, permissoes: Object.fromEntries(ACOES.map(a => [a.id, 'pedir'])), permProjeto: {} }));
      registrar('Todas as permissões revogadas');
    }
    toast('Permissões revogadas');
  };

  return (
    <div className="pagina">
      <header className="pag-topo">
        <div className="pag-icone"><LuShield /></div>
        <div><h1>Automação e permissões</h1><p className="sub">Você decide o que o {e.nomeAssistente} faz sozinho e o que precisa da sua autorização.</p></div>
      </header>
      <div className="barra-ferramentas">
        <label className="seletor">Valer para
          <select value={escopo} onChange={ev => setEscopo(ev.target.value)} aria-label="Valer para">
            <option value="geral">Todos os projetos (regra geral)</option>
            {e.projetos.map(p => <option key={p.id} value={p.id}>Projeto: {p.nome}</option>)}
          </select>
        </label>
        <button className="btn" onClick={revogar}>Revogar permissões</button>
      </div>
      <p className="sub legenda">Ações que não dá para desfazer nunca ficam automáticas: no máximo pedem sua autorização.</p>
      <div className="tabela-perm" role="table" aria-label="Permissões">
        {ACOES.map(a => {
          const vp = valorProj(a.id);
          const efetivo = projeto ? (vp || valorGeral(a.id)) : valorGeral(a.id);
          const opcoes: (Nivel | 'herdar')[] = projeto ? ['herdar', 'auto', 'pedir', 'bloqueado'] : ['auto', 'pedir', 'bloqueado'];
          const nomes = { herdar: 'Geral', auto: 'Automático', pedir: 'Pedir', bloqueado: 'Bloqueado' };
          const atual = projeto ? (vp || 'herdar') : efetivo;
          return (
            <div className="perm-linha" role="row" key={a.id}>
              <div className="perm-nome" role="cell">
                <b>{a.nome}</b>{a.irreversivel && <span className="etiqueta alerta">Irreversível</span>}
                <small>{a.desc}{projeto && !vp ? ` · agora: ${nomes[valorGeral(a.id)]}` : ''}</small>
              </div>
              <div className="segmentado" role="cell" aria-label={'Permissão para ' + a.nome}>
                {opcoes.map(o => (
                  <button key={o} disabled={o === 'auto' && a.irreversivel} aria-pressed={atual === o} className={(atual === o ? 'ativo ' : '') + 'n-' + o} onClick={() => mudar(a.id, o)} title={o === 'auto' && a.irreversivel ? 'Ações irreversíveis sempre pedem autorização' : undefined}>{nomes[o]}</button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <h2 className="secao"><LuListChecks /> Histórico de ações</h2>
      {e.historico.length === 0 ? <p className="vazio">Nenhuma ação registrada ainda.</p> : (
        <ul className="historico-acoes">
          {e.historico.slice(0, 60).map((h, i) => <li key={i}><span>{h.texto}</span><small>{tempoAtras(h.em)}</small></li>)}
        </ul>
      )}
    </div>
  );
}
