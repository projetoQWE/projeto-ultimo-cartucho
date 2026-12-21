import { chromium } from 'playwright';
const url = 'file://' + process.cwd() + '/dist/index.html';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let falhas = 0, ok = 0;
const check = (c, nome) => { if (c) { ok++; } else { falhas++; console.log('FALHOU:', nome); } };
async function sessao(nome, opts) {
  const ctx = await b.newContext({ ...opts, acceptDownloads: true });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', e => erros.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await p.goto(url);
  return { ctx, p, erros };
}
const overflow = p => p.evaluate(() => { const m = document.querySelector('.principal'); return m.scrollWidth - m.clientWidth; });

// ---------- COMPUTADOR ----------
{
  const { p, erros, ctx } = await sessao('pc', { viewport: { width: 1366, height: 800 } });
  check(await p.locator('.saudacao').innerText() === 'Olá! Como posso ajudar?', 'saudação');
  check(await p.locator('.lateral').isVisible(), 'menu lateral visível no PC');
  check(!(await p.locator('.inferior').isVisible()), 'menu inferior escondido no PC');
  check(await p.locator('.boas-vindas svg.orbita').count() === 1, 'órbita na tela inicial');
  // conversa
  await p.locator('textarea').fill('Quero fazer um jogo de pirata');
  await p.locator('[data-testid=arquivo]').setInputFiles({ name: 'mapa.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a', 'hex') });
  check(await p.locator('.chip.anexo').count() === 1, 'anexo aparece');
  await p.locator('textarea').press('Enter');
  check(await p.locator('.msg.usuario').count() === 1, 'mensagem enviada');
  check((await p.locator('.msg.sistema').innerText()).includes('etapa 3'), 'aviso honesto de IA não ligada');
  check(await p.locator('.msg.usuario .chip').count() === 1, 'anexo na mensagem');
  await p.getByTestId('abrir-historico').click();
  check(await p.locator('.historico li').count() === 1, 'histórico lista conversa');
  await p.locator('.gaveta .btn.primario').click();
  check(await p.locator('.saudacao').count() === 1, 'nova conversa volta à saudação');
  // modo
  await p.getByRole('radio', { name: 'Avançado' }).click();
  await p.reload();
  check(await p.getByRole('radio', { name: 'Avançado' }).getAttribute('aria-checked') === 'true', 'modo salvo após recarregar');
  check(await p.locator('.boas-vindas .lista-simples li').count() >= 1, 'conversa salva aparece na inicial');
  // projetos
  await p.locator('.lateral').getByText('Meus projetos').click();
  await p.getByLabel('Nome do projeto').fill('Teste Pirata');
  await p.locator('.novo-projeto button[type=submit]').click();
  check(await p.locator('.cartao-projeto').count() === 1, 'projeto criado (criar = automático)');
  await p.getByLabel('Ver pastas').click();
  check(await p.locator('.pastas li').count() === 10, '10 pastas do jogo');
  await p.getByLabel('Favoritar').click();
  check(await p.locator('.estrela.ligada').count() === 1, 'favoritar');
  await p.getByLabel('Renomear').click();
  await p.getByLabel('Novo nome').fill('Ilha Pirata');
  await p.getByLabel('Novo nome').press('Enter');
  check(await p.locator('.cartao-projeto h3').innerText() === 'Ilha Pirata', 'renomear');
  await p.getByLabel('Duplicar').click();
  check(await p.locator('.cartao-projeto').count() === 2, 'duplicar');
  await p.locator('.filtro', { hasText: 'Favoritos' }).click();
  check(await p.locator('.cartao-projeto').count() === 1, 'filtro favoritos');
  await p.locator('.filtro', { hasText: 'Todos' }).click();
  await p.getByLabel('Pesquisar projetos').fill('cópia');
  check(await p.locator('.cartao-projeto').count() === 1, 'pesquisa de projetos');
  await p.getByLabel('Pesquisar projetos').fill('');
  // exportar pede autorização
  await p.getByLabel('Exportar').first().click();
  check(await p.locator('.modal').isVisible(), 'exportar pede autorização');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('.modal .btn.primario').click()]);
  check(dl.suggestedFilename().endsWith('.orion.json'), 'download do projeto: ' + dl.suggestedFilename());
  // excluir: cancelar e depois autorizar
  await p.getByLabel('Excluir').first().click();
  await p.locator('.modal .btn', { hasText: 'Cancelar' }).click();
  check(await p.locator('.cartao-projeto').count() === 2, 'cancelar exclusão mantém');
  await p.getByLabel('Excluir').first().click();
  await p.locator('.modal .btn.perigo').click();
  check(await p.locator('.cartao-projeto').count() === 1, 'excluir com autorização');
  // permissões
  await p.locator('.lateral').getByText('Permissões').click();
  const linhaExcluir = p.locator('.perm-linha', { hasText: 'Excluir arquivos' });
  check(await linhaExcluir.getByRole('button', { name: 'Automático' }).isDisabled(), 'irreversível não pode ser automático');
  await linhaExcluir.getByRole('button', { name: 'Bloqueado' }).click();
  const linhaExp = p.locator('.perm-linha', { hasText: 'Exportar projetos' });
  await p.getByLabel('Valer para').selectOption({ label: 'Projeto: Ilha Pirata' });
  await linhaExp.getByRole('button', { name: 'Automático' }).click();
  check(await linhaExp.getByRole('button', { name: 'Automático' }).getAttribute('aria-pressed') === 'true', 'regra por projeto');
  check(await p.locator('.historico-acoes li').count() >= 5, 'histórico de ações registra');
  await p.locator('.lateral').getByText('Meus projetos').click();
  await p.getByLabel('Excluir').click();
  check(await p.locator('.modal').count() === 0 && await p.locator('.cartao-projeto').count() === 1, 'excluir bloqueado não apaga');
  check((await p.locator('.toast').allInnerTexts()).some(t => t.includes('Bloqueado')), 'aviso de bloqueado');
  const [dl2] = await Promise.all([p.waitForEvent('download', { timeout: 3000 }), p.getByLabel('Exportar').click()]);
  check(!!dl2 && await p.locator('.modal').count() === 0, 'exportar automático no projeto (sem pedir)');
  await p.locator('.lateral').getByText('Permissões').click();
  await p.getByRole('button', { name: 'Revogar permissões' }).click();
  await p.locator('.modal .btn.primario').click();
  check(await p.locator('.perm-linha', { hasText: 'Pesquisar na internet' }).getByRole('button', { name: 'Pedir' }).getAttribute('aria-pressed') === 'true', 'revogar volta a pedir');
  // configurações
  await p.locator('.lateral').getByText('Configurações').click();
  await p.getByLabel('Pesquisar configurações').fill('feminina');
  check(await p.locator('.config-item').count() === 1, 'pesquisa nas configurações');
  await p.getByLabel('Pesquisar configurações').fill('');
  await p.locator('.config-item', { hasText: 'Aparência' }).click();
  await p.getByRole('radio', { name: 'Roxo' }).click();
  check(await p.evaluate(() => document.documentElement.dataset.cor) === 'roxo', 'cor de destaque');
  await p.getByRole('switch', { name: 'Animações' }).click();
  check(await p.evaluate(() => document.documentElement.classList.contains('sem-animacao')), 'desligar animações');
  await p.getByRole('radio', { name: /Personagem virtual/ }).click();
  await p.locator('.config-item', { hasText: 'Personalidade' }).click();
  await p.getByLabel('Nome do assistente').fill('Astra');
  await p.locator('.lateral').getByText('Conversar').click();
  await p.waitForSelector('.boas-vindas');
  check(await p.locator('.boas-vindas svg.personagem').count() === 1, 'personagem virtual na inicial: ' + await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('orion_v1')); return s.representacao + ' conv=' + s.conversaAtual + ' bv=' + document.querySelectorAll('.boas-vindas').length; }));
  check((await p.locator('textarea').getAttribute('placeholder')).includes('Astra'), 'nome do assistente aplicado');
  for (const t of ['jogos', 'imagens', 'comunidade', 'marketplace', 'tarefas']) {
    await p.evaluate(h => location.hash = h, t);
    await p.waitForTimeout(80);
    check(await p.locator('.pagina h1').count() === 1, 'tela ' + t + ' abre');
  }
  await p.evaluate(() => location.hash = 'config');
  await p.locator('.config-item', { hasText: 'Privacidade' }).click();
  await p.getByRole('button', { name: 'Apagar' }).click();
  await p.locator('.modal .btn.perigo').click();
  await p.reload();
  check(await p.evaluate(() => JSON.parse(localStorage.getItem('orion_v1')).projetos.length) === 0, 'apagar todos os dados');
  check(erros.length === 0, 'sem erros no PC: ' + erros.join(' | '));
  await ctx.close();
}

// ---------- CELULAR ----------
{
  const { p, erros, ctx } = await sessao('cel', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  check(!(await p.locator('.lateral').isVisible()), 'menu lateral escondido no celular');
  check(await p.locator('.inferior').isVisible(), 'menu inferior no celular');
  check(await overflow(p) <= 0, 'sem rolagem lateral na inicial');
  await p.locator('.inferior').getByText('Projetos').tap();
  await p.getByLabel('Nome do projeto').fill('Jogo no celular');
  await p.locator('.novo-projeto button[type=submit]').tap();
  check(await p.locator('.cartao-projeto').count() === 1, 'criar projeto no celular');
  check(await overflow(p) <= 0, 'sem rolagem lateral em projetos');
  await p.locator('.inferior').getByText('Mais').tap();
  check(await p.locator('.folha').isVisible(), 'folha "Mais" abre');
  await p.locator('.folha').getByText('Configurações').tap();
  check(await p.locator('.config-detalhe').isHidden(), 'lista de configurações primeiro');
  await p.locator('.config-item', { hasText: 'Voz e áudio' }).tap();
  check(await p.locator('.config-lista').isHidden() && await p.locator('.config-detalhe').isVisible(), 'detalhe abre');
  check(await overflow(p) <= 0, 'sem rolagem lateral nas configurações');
  await p.getByRole('button', { name: 'Voltar' }).tap();
  check(await p.locator('.config-lista').isVisible(), 'voltar');
  for (const t of ['jogos', 'imagens', 'permissoes', 'comunidade', 'marketplace', 'tarefas', 'conversa']) {
    await p.evaluate(h => location.hash = h, t);
    await p.waitForTimeout(80);
    check(await overflow(p) <= 0, 'sem rolagem lateral em ' + t);
  }
  // nada saindo da tela
  const fora = await p.evaluate(() => [...document.querySelectorAll('button, h1, .compositor')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).map(el => el.textContent.slice(0, 30)));
  check(fora.length === 0, 'elementos fora da tela: ' + fora.join(', '));
  check(erros.length === 0, 'sem erros no celular: ' + erros.join(' | '));
  await ctx.close();
}
await b.close();
console.log(`\n${ok} testes ok, ${falhas} falharam`);
