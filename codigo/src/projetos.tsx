import React, { useState } from 'react';
import { LuFolder, LuGamepad2, LuImage, LuCode, LuFileText, LuStar, LuCopy, LuPencil, LuDownload, LuTrash2, LuPlus, LuSearch, LuChevronRight } from 'react-icons/lu';
import { useOrion, novoId, tempoAtras, baixar, PASTAS, Projeto, TipoProjeto } from './estado';
import { EmBreve } from './visuais';
import type { Tela } from './app';

export const NOME_TIPO: Record<TipoProjeto, string> = { jogo: 'Jogo', imagem: 'Imagens', codigo: 'Código', documento: 'Documentos' };
export const ICONE_TIPO: Record<TipoProjeto, React.ReactNode> = { jogo: <LuGamepad2 />, imagem: <LuImage />, codigo: <LuCode />, documento: <LuFileText /> };

export function useCriarProjeto() {
  const { set, toast, executar } = useOrion();
  return async (nome: string, tipo: TipoProjeto) => {
    const n = nome.trim() || (tipo === 'jogo' ? 'Meu jogo' : 'Novo projeto');
    let criado = false;
    await executar('criar', `Criar o projeto "${n}" com as pastas padrão.`, () => {
      const agora = Date.now();
      const p: Projeto = { id: novoId(), nome: n, tipo, favorito: false, criado: agora, editado: agora, pastas: PASTAS[tipo] };
      set(s => ({ ...s, projetos: [p, ...s.projetos] }));
      criado = true;
    });
    if (criado) toast(`Projeto "${n}" criado`);
    return criado;
  };
}

function NovoProjeto({ tipoFixo, aoCriar }: { tipoFixo?: TipoProjeto; aoCriar?: () => void }) {
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<TipoProjeto>(tipoFixo || 'jogo');
  const criar = useCriarProjeto();
  return (
    <form className="novo-projeto" onSubmit={async ev => { ev.preventDefault(); if (await criar(nome, tipo)) { setNome(''); aoCriar?.(); } }}>
      <input value={nome} onChange={ev => setNome(ev.target.value)} placeholder="Nome do projeto" aria-label="Nome do projeto" maxLength={60} />
      {!tipoFixo && (
        <select value={tipo} onChange={ev => setTipo(ev.target.value as TipoProjeto)} aria-label="Tipo do projeto">
          {(Object.keys(NOME_TIPO) as TipoProjeto[]).map(t => <option key={t} value={t}>{NOME_TIPO[t]}</option>)}
        </select>
      )}
      <button className="btn primario" type="submit"><LuPlus /> Criar</button>
    </form>
  );
}

export function TelaProjetos() {
  const { e, set, toast, executar } = useOrion();
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<'todos' | 'favoritos' | TipoProjeto>('todos');
  const [renomeando, setRenomeando] = useState<string | null>(null);
  const [novoNome, setNovoNome] = useState('');
  const [aberto, setAberto] = useState<string | null>(null);

  const lista = e.projetos
    .filter(p => filtro === 'todos' || (filtro === 'favoritos' ? p.favorito : p.tipo === filtro))
    .filter(p => p.nome.toLowerCase().includes(busca.trim().toLowerCase()))
    .sort((a, b) => b.editado - a.editado);

  const mudar = (id: string, f: (p: Projeto) => Projeto) => set(s => ({ ...s, projetos: s.projetos.map(p => p.id === id ? f(p) : p) }));

  const duplicar = (p: Projeto) => executar('criar', `Duplicar o projeto "${p.nome}".`, () => {
    const agora = Date.now();
    set(s => ({ ...s, projetos: [{ ...p, id: novoId(), nome: p.nome + ' (cópia)', favorito: false, criado: agora, editado: agora }, ...s.projetos] }));
    toast('Projeto duplicado');
  }, p.id);
  const exportar = (p: Projeto) => executar('exportar', `Baixar o projeto "${p.nome}" como arquivo.`, () => {
    baixar((p.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 _-]/g, '').trim() || 'projeto') + '.orion.json', JSON.stringify({ formato: 'orion-projeto', versao: 1, projeto: p }, null, 2));
  }, p.id);
  const excluir = (p: Projeto) => executar('excluir', `Excluir o projeto "${p.nome}".`, () => {
    set(s => {
      const pp = { ...s.permProjeto }; delete pp[p.id];
      return { ...s, projetos: s.projetos.filter(x => x.id !== p.id), permProjeto: pp };
    });
    toast('Projeto excluído');
  }, p.id);
  const salvarNome = (p: Projeto) => {
    const n = novoNome.trim();
    setRenomeando(null);
    if (!n || n === p.nome) return;
    executar('salvar', `Renomear "${p.nome}" para "${n}".`, () => mudar(p.id, x => ({ ...x, nome: n, editado: Date.now() })), p.id);
  };

  const filtros: { id: typeof filtro; nome: string }[] = [
    { id: 'todos', nome: 'Todos' }, { id: 'favoritos', nome: 'Favoritos' }, { id: 'jogo', nome: 'Jogos' },
    { id: 'imagem', nome: 'Imagens' }, { id: 'codigo', nome: 'Código' }, { id: 'documento', nome: 'Documentos' },
  ];

  return (
    <div className="pagina">
      <header className="pag-topo">
        <div className="pag-icone"><LuFolder /></div>
        <div><h1>Meus projetos</h1><p className="sub">Salvos neste aparelho. A nuvem e a sincronização chegam nas etapas 2 e 11.</p></div>
      </header>
      <NovoProjeto />
      <div className="barra-ferramentas">
        <label className="busca"><LuSearch /><input value={busca} onChange={ev => setBusca(ev.target.value)} placeholder="Pesquisar projetos" aria-label="Pesquisar projetos" /></label>
        <div className="filtros">
          {filtros.map(f => <button key={f.id} className={'filtro ' + (filtro === f.id ? 'ativo' : '')} onClick={() => setFiltro(f.id)}>{f.nome}</button>)}
        </div>
      </div>
      {lista.length === 0 ? (
        <p className="vazio">{e.projetos.length === 0 ? 'Você ainda não tem projetos. Crie o primeiro acima.' : 'Nenhum projeto com esse filtro.'}</p>
      ) : (
        <div className="grade-projetos">
          {lista.map(p => (
            <article key={p.id} className={'cartao-projeto tipo-' + p.tipo}>
              <div className="capa">{ICONE_TIPO[p.tipo]}</div>
              <div className="info">
                {renomeando === p.id ? (
                  <input autoFocus className="renomear" value={novoNome} onChange={ev => setNovoNome(ev.target.value)}
                    onBlur={() => salvarNome(p)} onKeyDown={ev => { if (ev.key === 'Enter') salvarNome(p); if (ev.key === 'Escape') setRenomeando(null); }} aria-label="Novo nome" />
                ) : <h3>{p.nome}</h3>}
                <small>{NOME_TIPO[p.tipo]} · editado {tempoAtras(p.editado)}</small>
              </div>
              <button className={'icone-btn estrela ' + (p.favorito ? 'ligada' : '')} aria-label={p.favorito ? 'Tirar dos favoritos' : 'Favoritar'} aria-pressed={p.favorito}
                onClick={() => mudar(p.id, x => ({ ...x, favorito: !x.favorito }))}><LuStar /></button>
              <div className="acoes">
                <button className="icone-btn" aria-label="Renomear" title="Renomear" onClick={() => { setRenomeando(p.id); setNovoNome(p.nome); }}><LuPencil /></button>
                <button className="icone-btn" aria-label="Duplicar" title="Duplicar" onClick={() => duplicar(p)}><LuCopy /></button>
                <button className="icone-btn" aria-label="Exportar" title="Exportar" onClick={() => exportar(p)}><LuDownload /></button>
                <button className="icone-btn perigo" aria-label="Excluir" title="Excluir" onClick={() => excluir(p)}><LuTrash2 /></button>
                <button className="icone-btn" aria-label="Ver pastas" title="Ver pastas" aria-expanded={aberto === p.id} onClick={() => setAberto(a => a === p.id ? null : p.id)}><LuChevronRight className={aberto === p.id ? 'girado' : ''} /></button>
              </div>
              {aberto === p.id && (
                <ul className="pastas">{p.pastas.map(x => <li key={x}><LuFolder /> {x}/</li>)}</ul>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function TelaJogos({ ir }: { ir: (t: Tela) => void }) {
  const { e } = useOrion();
  const jogos = e.projetos.filter(p => p.tipo === 'jogo');
  const editores = ['Mapas', 'Personagens', 'Inimigos', 'Chefes', 'Animações', 'Itens', 'Habilidades', 'Mecânicas', 'Código', 'Prévia jogável', 'Testes'];
  return (
    <div className="pagina">
      <header className="pag-topo">
        <div className="pag-icone"><LuGamepad2 /></div>
        <div><h1>Criar jogos</h1><p className="sub">Jogos 2D primeiro. O 3D fica para uma etapa futura.</p></div>
      </header>
      <h2 className="secao">Novo projeto de jogo</h2>
      <p className="sub">Já funciona: cria o projeto com as pastas do jogo (personagens, mapas, sons…).</p>
      <NovoProjeto tipoFixo="jogo" aoCriar={() => ir('projetos')} />
      <h2 className="secao">Como criar</h2>
      <div className="grade-cartoes">
        <div className="cartao modo-jogo"><h3>Criação automática</h3><p>Você descreve a ideia e a IA desenvolve o jogo.</p><EmBreve etapa={8} /></div>
        <div className="cartao modo-jogo"><h3>Criação colaborativa</h3><p>Você e a IA constroem juntos, pedindo mudanças na conversa.</p><EmBreve etapa={8} /></div>
      </div>
      <h2 className="secao">Estúdio Visual <EmBreve etapa={9} /></h2>
      <div className="grade-editores">{editores.map(x => <div key={x} className="editor-tile">{x}</div>)}</div>
      <h2 className="secao">Exportação <EmBreve etapa={8} /></h2>
      <p className="sub">Navegador, computador, APK para Android e projeto completo em ZIP.</p>
      {jogos.length > 0 && (<><h2 className="secao">Seus jogos</h2><ul className="lista-simples">{jogos.map(j => <li key={j.id}><button onClick={() => ir('projetos')}>{j.nome}<small>{tempoAtras(j.editado)}</small></button></li>)}</ul></>)}
    </div>
  );
}

export function TelaImagens({ ir }: { ir: (t: Tela) => void }) {
  const recursos = ['Gerar imagens por descrição', 'Editar fotografias', 'Transformar estilos visuais', 'Criar personagens', 'Criar cenários', 'Criar objetos', 'Artes para jogos'];
  return (
    <div className="pagina">
      <header className="pag-topo">
        <div className="pag-icone"><LuImage /></div>
        <div><h1>Criar imagens</h1><p className="sub">Por descrição ou a partir das suas fotos.</p></div>
      </header>
      <div className="cartao aviso-etapa">
        <EmBreve etapa={7} />
        <p>A geração de imagens precisa de um serviço de IA na nuvem e ainda não está ligada.</p>
        <div className="campo-desativado"><input disabled placeholder="Descreva a imagem que você quer…" aria-label="Descrição da imagem (em breve)" /><button className="btn" disabled>Gerar</button></div>
      </div>
      <h2 className="secao">O que vai dar para fazer</h2>
      <ul className="lista-prevista">{recursos.map(r => <li key={r}>{r}</li>)}</ul>
      <h2 className="secao">Organizar em projetos</h2>
      <p className="sub">Já funciona: crie um projeto de imagens para guardar suas criações.</p>
      <NovoProjeto tipoFixo="imagem" aoCriar={() => ir('projetos')} />
    </div>
  );
}
