import React from 'react';

export function Orbita({ tamanho = 160 }: { tamanho?: number }) {
  return (
    <svg className="orbita" width={tamanho} height={tamanho} viewBox="0 0 200 200" role="img" aria-label="Órbita Orion">
      <defs>
        <radialGradient id="nucleo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e9fbff" />
          <stop offset="28%" stopColor="#7fe9ff" />
          <stop offset="62%" stopColor="var(--acc)" />
          <stop offset="100%" stopColor="var(--acc)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--acc)" stopOpacity=".45" />
          <stop offset="100%" stopColor="var(--acc)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="92" fill="url(#halo)" className="orb-halo" />
      <g className="anel anel1">
        <ellipse cx="100" cy="100" rx="86" ry="30" fill="none" stroke="var(--ciano)" strokeOpacity=".75" strokeWidth="1.6" transform="rotate(-24 100 100)" />
        <circle cx="178" cy="66" r="4" fill="var(--ciano)" />
      </g>
      <g className="anel anel2">
        <ellipse cx="100" cy="100" rx="80" ry="26" fill="none" stroke="var(--acc)" strokeOpacity=".9" strokeWidth="1.4" transform="rotate(38 100 100)" />
        <circle cx="38" cy="58" r="3.2" fill="#bdf6ff" />
      </g>
      <g className="anel anel3">
        <ellipse cx="100" cy="100" rx="70" ry="70" fill="none" stroke="var(--ciano)" strokeOpacity=".22" strokeWidth="1" strokeDasharray="3 7" />
      </g>
      <circle cx="100" cy="100" r="34" fill="url(#nucleo)" className="orb-nucleo" />
      <circle cx="100" cy="100" r="13" fill="#f2fdff" />
    </svg>
  );
}

export function Personagem({ tamanho = 160 }: { tamanho?: number }) {
  return (
    <svg className="personagem" width={tamanho} height={tamanho} viewBox="0 0 200 200" role="img" aria-label="Personagem virtual do Orion">
      <defs>
        <linearGradient id="casco" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d2b47" />
          <stop offset="1" stopColor="#0a1222" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="92" fill="var(--acc)" fillOpacity=".08" />
      <path d="M40 192c6-34 30-50 60-50s54 16 60 50z" fill="url(#casco)" stroke="var(--acc)" strokeOpacity=".6" />
      <path d="M78 150h44l-6 22H84z" fill="var(--acc)" fillOpacity=".35" />
      <line x1="100" y1="36" x2="100" y2="20" stroke="var(--ciano)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="100" cy="17" r="6" fill="var(--ciano)" className="antena" />
      <rect x="48" y="38" width="104" height="104" rx="44" fill="url(#casco)" stroke="var(--acc)" strokeOpacity=".7" strokeWidth="2" />
      <rect x="60" y="70" width="80" height="34" rx="17" fill="#04121f" stroke="var(--ciano)" strokeOpacity=".8" />
      <g className="olhos">
        <rect x="76" y="80" width="14" height="14" rx="7" fill="var(--ciano)" />
        <rect x="110" y="80" width="14" height="14" rx="7" fill="var(--ciano)" />
      </g>
      <path d="M86 120q14 8 28 0" stroke="var(--ciano)" strokeOpacity=".7" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="46" cy="90" r="9" fill="#0f1a2e" stroke="var(--acc)" />
      <circle cx="154" cy="90" r="9" fill="#0f1a2e" stroke="var(--acc)" />
    </svg>
  );
}

export function Avatar({ tamanho = 160, tipo }: { tamanho?: number; tipo: 'orbita' | 'personagem' }) {
  return tipo === 'personagem' ? <Personagem tamanho={tamanho} /> : <Orbita tamanho={tamanho} />;
}

export function Logo() {
  return (
    <div className="logo">
      <Orbita tamanho={34} />
      <span>Orion <b>AI</b></span>
    </div>
  );
}

export function EmBreve({ etapa }: { etapa: number }) {
  return <span className="em-breve">Em breve · etapa {etapa}</span>;
}

export function TelaEmBreve({ titulo, desc, etapa, itens, icone }: { titulo: string; desc: string; etapa: number; itens: string[]; icone: React.ReactNode }) {
  return (
    <div className="pagina">
      <header className="pag-topo">
        <div className="pag-icone">{icone}</div>
        <div>
          <h1>{titulo}</h1>
          <p className="sub">{desc}</p>
        </div>
      </header>
      <div className="cartao aviso-etapa">
        <EmBreve etapa={etapa} />
        <p>Esta parte ainda não funciona. Ela será construída na etapa {etapa} do plano, e só vai aparecer como pronta depois de testada.</p>
      </div>
      <h2 className="secao">O que vai ter aqui</h2>
      <ul className="lista-prevista">
        {itens.map(i => <li key={i}>{i}</li>)}
      </ul>
    </div>
  );
}
