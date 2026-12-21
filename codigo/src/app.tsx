import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LuMessageSquare, LuGamepad2, LuFolder, LuSettings, LuUsers, LuShield, LuListChecks, LuEllipsis, LuX, LuSquarePen } from 'react-icons/lu';
import { ProvedorOrion, useOrion } from './estado';
import { Logo, TelaEmBreve } from './visuais';
import { TelaConversa } from './conversa';
import { TelaProjetos, TelaJogos } from './projetos';
import { TelaConfig, TelaPermissoes } from './config';

export type Tela = 'conversa' | 'jogos' | 'projetos' | 'config' | 'permissoes' | 'tarefas' | 'comunidade';

const ITENS: { id: Tela; nome: string; icone: React.ReactNode }[] = [
  { id: 'conversa', nome: 'Conversar', icone: <LuMessageSquare /> },
  { id: 'jogos', nome: 'Criar jogos', icone: <LuGamepad2 /> },
  { id: 'projetos', nome: 'Meus projetos', icone: <LuFolder /> },
  { id: 'config', nome: 'Configurações', icone: <LuSettings /> },
  { id: 'comunidade', nome: 'Comunidade', icone: <LuUsers /> },
];
const EXTRAS: { id: Tela; nome: string; icone: React.ReactNode }[] = [
  { id: 'permissoes', nome: 'Permissões', icone: <LuShield /> },
  { id: 'tarefas', nome: 'Tarefas', icone: <LuListChecks /> },
];
const INFERIOR: Tela[] = ['conversa', 'jogos', 'projetos', 'config'];
const NOMES_CURTOS: Partial<Record<Tela, string>> = { conversa: 'Conversar', jogos: 'Jogos', projetos: 'Projetos', config: 'Ajustes' };

function lerTela(): Tela {
  const h = location.hash.replace('#', '') as Tela;
  return [...ITENS, ...EXTRAS].some(i => i.id === h) ? h : 'conversa';
}

function App() {
  const { set, sessao, nuvem } = useOrion();
  const nomeUsuario = sessao ? (sessao.nome || sessao.email) : 'Visitante';
  const abrirConta = () => { try { sessionStorage.setItem('orion_abrir', 'conta'); } catch { /* */ } setRev(r => r + 1); ir('config'); };
  const [rev, setRev] = useState(0);
  const [tela, setTela] = useState<Tela>(lerTela);
  const [mais, setMais] = useState(false);

  useEffect(() => {
    const f = () => setTela(lerTela());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  const ir = (t: Tela) => {
    setMais(false);
    if (location.hash !== '#' + t) location.hash = t; else setTela(t);
    document.querySelector('.principal')?.scrollTo(0, 0);
  };

  let conteudo: React.ReactNode;
  switch (tela) {
    case 'jogos': conteudo = <TelaJogos ir={ir} />; break;
    case 'projetos': conteudo = <TelaProjetos />; break;
    case 'config': conteudo = <TelaConfig key={rev} ir={ir} />; break;
    case 'permissoes': conteudo = <TelaPermissoes />; break;
    case 'tarefas': conteudo = <TelaEmBreve titulo="Tarefas" desc="Trabalhos longos que continuam sozinhos." etapa={10} icone={<LuListChecks />} itens={['Executar tarefas na conversa ou em segundo plano', 'Acompanhar o progresso', 'Pausar, cancelar e retomar', 'Várias tarefas ao mesmo tempo', 'Aviso quando terminar']} />; break;
    case 'comunidade': conteudo = <TelaEmBreve titulo="Comunidade" desc="Compartilhe suas criações." etapa={13} icone={<LuUsers />} itens={['Publicações, comentários e curtidas', 'Perfis e seguidores', 'Galeria de projetos e jogos publicados', 'Pesquisa de pessoas e projetos', 'Denúncias e moderação', 'Configurações de privacidade']} />; break;
    default: conteudo = <TelaConversa ir={ir} />;
  }

  return (
    <div className="app">
      <aside className="lateral" aria-label="Menu">
        <Logo />
        <button className="btn primario largo" onClick={() => { set(s => ({ ...s, conversaAtual: null })); ir('conversa'); }}><LuSquarePen /> Nova conversa</button>
        <nav>
          {ITENS.map(i => <button key={i.id} className={'nav-item ' + (tela === i.id ? 'ativo' : '')} aria-current={tela === i.id ? 'page' : undefined} onClick={() => ir(i.id)}>{i.icone}<span>{i.nome}</span></button>)}
          <div className="nav-divisor" />
          {EXTRAS.map(i => <button key={i.id} className={'nav-item ' + (tela === i.id ? 'ativo' : '')} aria-current={tela === i.id ? 'page' : undefined} onClick={() => ir(i.id)}>{i.icone}<span>{i.nome}</span></button>)}
        </nav>
        <button className="usuario" onClick={abrirConta} data-testid="usuario-lateral">
          <div className="avatar-usuario">{nomeUsuario.slice(0, 1).toUpperCase()}</div>
          <div><b>{nomeUsuario}</b><small>{sessao ? (nuvem.fase === 'erro' ? 'Erro ao salvar na nuvem' : 'Salvo na nuvem') : 'Toque para entrar'}</small></div>
        </button>
      </aside>

      <header className="topo-celular">
        <Logo />
        <button className="etiqueta usuario-topo" onClick={abrirConta} data-testid="usuario-topo">{nomeUsuario}</button>
      </header>

      <main className="principal">{conteudo}</main>

      <nav className="inferior" aria-label="Menu inferior">
        {INFERIOR.map(id => {
          const i = ITENS.find(x => x.id === id)!;
          return <button key={id} className={tela === id ? 'ativo' : ''} aria-current={tela === id ? 'page' : undefined} onClick={() => ir(id)}>{i.icone}<span>{NOMES_CURTOS[id]}</span></button>;
        })}
        <button className={!INFERIOR.includes(tela) ? 'ativo' : ''} onClick={() => setMais(true)} aria-haspopup="dialog"><LuEllipsis /><span>Mais</span></button>
      </nav>

      {mais && (
        <div className="gaveta-fundo" onClick={() => setMais(false)}>
          <div className="folha" role="dialog" aria-label="Mais opções" onClick={ev => ev.stopPropagation()}>
            <div className="gaveta-topo"><h2>Mais</h2><button className="icone-btn" aria-label="Fechar" onClick={() => setMais(false)}><LuX /></button></div>
            {[...ITENS.filter(i => !INFERIOR.includes(i.id)), ...EXTRAS].map(i => (
              <button key={i.id} className={'nav-item ' + (tela === i.id ? 'ativo' : '')} onClick={() => ir(i.id)}>{i.icone}<span>{i.nome}</span></button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('raiz')!).render(<ProvedorOrion><App /></ProvedorOrion>);
