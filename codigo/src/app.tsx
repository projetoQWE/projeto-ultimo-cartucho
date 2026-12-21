import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LuMessageSquare, LuGamepad2, LuImage, LuFolder, LuSettings, LuUsers, LuStore, LuShield, LuListChecks, LuEllipsis, LuX, LuSquarePen } from 'react-icons/lu';
import { ProvedorOrion, useOrion } from './estado';
import { Logo, TelaEmBreve } from './visuais';
import { TelaConversa } from './conversa';
import { TelaProjetos, TelaJogos, TelaImagens } from './projetos';
import { TelaConfig, TelaPermissoes } from './config';

export type Tela = 'conversa' | 'jogos' | 'imagens' | 'projetos' | 'config' | 'permissoes' | 'tarefas' | 'comunidade' | 'marketplace';

const ITENS: { id: Tela; nome: string; icone: React.ReactNode }[] = [
  { id: 'conversa', nome: 'Conversar', icone: <LuMessageSquare /> },
  { id: 'jogos', nome: 'Criar jogos', icone: <LuGamepad2 /> },
  { id: 'imagens', nome: 'Criar imagens', icone: <LuImage /> },
  { id: 'projetos', nome: 'Meus projetos', icone: <LuFolder /> },
  { id: 'config', nome: 'Configurações', icone: <LuSettings /> },
  { id: 'comunidade', nome: 'Comunidade', icone: <LuUsers /> },
  { id: 'marketplace', nome: 'Marketplace', icone: <LuStore /> },
];
const EXTRAS: { id: Tela; nome: string; icone: React.ReactNode }[] = [
  { id: 'permissoes', nome: 'Permissões', icone: <LuShield /> },
  { id: 'tarefas', nome: 'Tarefas', icone: <LuListChecks /> },
];
const INFERIOR: Tela[] = ['conversa', 'jogos', 'imagens', 'projetos'];
const NOMES_CURTOS: Partial<Record<Tela, string>> = { conversa: 'Conversar', jogos: 'Jogos', imagens: 'Imagens', projetos: 'Projetos' };

function lerTela(): Tela {
  const h = location.hash.replace('#', '') as Tela;
  return [...ITENS, ...EXTRAS].some(i => i.id === h) ? h : 'conversa';
}

function App() {
  const { set } = useOrion();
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
    case 'imagens': conteudo = <TelaImagens ir={ir} />; break;
    case 'projetos': conteudo = <TelaProjetos />; break;
    case 'config': conteudo = <TelaConfig ir={ir} />; break;
    case 'permissoes': conteudo = <TelaPermissoes />; break;
    case 'tarefas': conteudo = <TelaEmBreve titulo="Tarefas" desc="Trabalhos longos que continuam sozinhos." etapa={10} icone={<LuListChecks />} itens={['Executar tarefas na conversa ou em segundo plano', 'Acompanhar o progresso', 'Pausar, cancelar e retomar', 'Várias tarefas ao mesmo tempo', 'Aviso quando terminar']} />; break;
    case 'comunidade': conteudo = <TelaEmBreve titulo="Comunidade" desc="Compartilhe suas criações." etapa={13} icone={<LuUsers />} itens={['Publicações, comentários e curtidas', 'Perfis e seguidores', 'Galeria de projetos e jogos publicados', 'Pesquisa de pessoas e projetos', 'Denúncias e moderação', 'Configurações de privacidade']} />; break;
    case 'marketplace': conteudo = <TelaEmBreve titulo="Marketplace" desc="Recursos gratuitos e pagos para seus jogos." etapa={14} icone={<LuStore />} itens={['Personagens, sprites, animações e mapas', 'Cenários, armas, itens, efeitos e sons', 'Venda por criadores e recursos gratuitos', 'Avaliações e comentários', 'Perfil dos criadores', 'Moderação e denúncias', 'O Orion continua gratuito: comprar é opcional']} />; break;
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
        <div className="usuario">
          <div className="avatar-usuario">V</div>
          <div><b>Visitante</b><small>Login chega na etapa 2</small></div>
        </div>
      </aside>

      <header className="topo-celular">
        <Logo />
        <span className="etiqueta">Visitante</span>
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
