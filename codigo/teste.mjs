import { chromium } from 'playwright';
const url = process.env.URL || ('file://' + process.cwd() + '/dist/index.html');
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
  check(await p.getByText('Criar imagens').count() === 0, 'sem criar imagens no PC');
  check(await p.getByText('Marketplace').count() === 0, 'sem Marketplace no PC');
  await p.evaluate(() => location.hash = 'marketplace'); await p.waitForTimeout(80);
  check(await p.locator('.saudacao').count() === 1, 'link antigo do Marketplace volta para a conversa');
  await p.evaluate(() => location.hash = 'conversa'); await p.waitForTimeout(80);
  await p.evaluate(() => location.hash = 'imagens'); await p.waitForTimeout(80);
  check(await p.locator('.saudacao').count() === 1, 'link antigo de imagens volta para a conversa');
  await p.evaluate(() => location.hash = 'conversa'); await p.waitForTimeout(80);
  // conversa
  await p.locator('textarea').fill('Quero fazer um jogo de pirata');
  await p.locator('[data-testid=arquivo]').setInputFiles({ name: 'mapa.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a', 'hex') });
  await p.waitForSelector('.chip.anexo', { timeout: 3000 }).catch(() => {});
  check(await p.locator('.chip.anexo').count() === 1, 'anexo aparece');
  await p.locator('textarea').press('Enter');
  check(await p.locator('.msg.usuario').count() === 1, 'mensagem enviada');
  check((await p.locator('.msg.sistema').innerText()).includes('Inteligência'), 'sem chave: avisa onde colocar');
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
  for (const t of ['jogos', 'comunidade', 'tarefas']) {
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
  check(await p.locator('.folha').getByText('Criar imagens').count() === 0 && await p.locator('.folha').getByText('Marketplace').count() === 0, 'imagens e Marketplace fora do menu');
  await p.locator('.gaveta-fundo').tap({ position: { x: 10, y: 10 } });
  await p.locator('.inferior').getByText('Ajustes').tap();
  check(await p.locator('.config-detalhe').isHidden(), 'lista de configurações primeiro');
  await p.locator('.config-item', { hasText: 'Voz e áudio' }).tap();
  check(await p.locator('.config-lista').isHidden() && await p.locator('.config-detalhe').isVisible(), 'detalhe abre');
  check(await overflow(p) <= 0, 'sem rolagem lateral nas configurações');
  await p.getByRole('button', { name: 'Voltar' }).tap();
  check(await p.locator('.config-lista').isVisible(), 'voltar');
  for (const t of ['jogos', 'permissoes', 'comunidade', 'tarefas', 'conversa']) {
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

// ---------- IA (Gemini simulado) ----------
{
  const { p, erros, ctx } = await sessao('ia', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  let modo = 'ok', pedidos = [];
  await p.route('https://generativelanguage.googleapis.com/**', async r => {
    const corpo0 = r.request().postDataJSON() || {}; const u = r.request().url(); pedidos.push({ u, corpo: r.request().postDataJSON(), chave: r.request().headers()['x-goog-api-key'] });
    if (modo === 'lento') { await new Promise(x => setTimeout(x, 3000)); }
    if (modo === '404' && u.includes('3.5')) return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    if (modo === 'chave') return r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: { message: 'API key not valid. Please pass a valid API key.' } }) });
    if (modo === 'cotaBusca' && corpo0.tools) return r.fulfill({ status: 429, contentType: 'application/json', body: '{}' });
    if (modo === 'cota') return r.fulfill({ status: 429, contentType: 'application/json', body: '{}' });
    const corpo = r.request().postDataJSON();
    if (modo === 'semBusca' && corpo.tools) return r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Search grounding is not supported.' } }) });
    if (modo === 'buscaSo25' && corpo.tools && !u.includes('2.5')) return r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Search grounding is not supported for this model.' } }) });
    const gm = corpo.tools ? { groundingMetadata: { groundingChunks: [{ web: { uri: 'https://exemplo.com/noticia', title: 'exemplo.com' } }, { web: { uri: 'javascript:alert(1)', title: 'mau' } }] } } : {};
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Olá! Sou o **Orion**.\n- item um\n```js\nconsole.log(1)\n```' }] }, ...gm }] }) });
  });
  // sem chave
  await p.locator('textarea').fill('Oi');
  await p.locator('textarea').press('Enter');
  check(await p.locator('.msg-btn').count() === 1, 'botão Abrir Inteligência');
  await p.locator('.msg-btn').tap();
  await p.waitForSelector('.campo-chave');
  check(await p.getByLabel('Chave do Gemini').getAttribute('type') === 'password', 'chave escondida');
  await p.getByLabel('Chave do Gemini').fill('CHAVE-TESTE-1234');
  await p.locator('.campo-chave button[type=submit]').tap();
  await p.waitForSelector('.resultado');
  check((await p.locator('.resultado').innerText()).includes('Funcionando'), 'testar chave funciona');
  check(pedidos.at(-1).chave === 'CHAVE-TESTE-1234', 'chave vai no cabeçalho para o Google');
  check(await p.locator('.etiqueta.ok').innerText().then(x => x.includes('1234')), 'mostra só o final da chave');
  // exportar dados não leva a chave
  const dados = await p.evaluate(() => localStorage.getItem('orion_v1'));
  check(!dados.includes('CHAVE-TESTE'), 'chave fora dos dados exportáveis');
  // conversa
  await p.evaluate(() => location.hash = 'conversa');
  await p.waitForSelector('textarea');
  await p.locator('textarea').fill('Oi de novo');
  await p.locator('textarea').press('Enter');
  await p.waitForSelector('.msg.orion:not(.pensando)');
  check(await p.locator('.msg.orion strong').innerText() === 'Orion', 'negrito na resposta');
  check(await p.locator('.msg.orion pre').count() === 1, 'bloco de código na resposta');
  check(pedidos.at(-1).u.includes('flash-lite'), 'mensagem curta usa modo rápido');
  check(pedidos.at(-1).corpo.contents.length >= 2, 'manda o histórico da conversa');
  check(!!pedidos.at(-1).corpo.tools, 'pesquisa na internet ligada');
  check(await p.locator('.msg.orion .fonte').count() === 1, 'mostra só links seguros das fontes');
  check(await p.locator('.msg.orion .fonte').first().getAttribute('href') === 'https://exemplo.com/noticia', 'link da fonte certo');
  await p.locator('textarea').fill('crie um código em javascript para um jogo');
  await p.locator('textarea').press('Enter');
  await p.waitForFunction(() => document.querySelectorAll('.msg.orion:not(.pensando)').length === 2);
  check(!pedidos.at(-1).u.includes('lite'), 'pedido de código usa modo avançado');
  // imagem
  await p.locator('[data-testid=arquivo]').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a0000', 'hex') });
  await p.waitForSelector('.chip.anexo');
  await p.waitForTimeout(200);
  await p.locator('.icone-btn.enviar').tap();
  await p.waitForFunction(() => document.querySelectorAll('.msg.orion:not(.pensando)').length === 3);
  check(pedidos.at(-1).corpo.contents.at(-1).parts.some(x => x.inlineData && x.inlineData.mimeType === 'image/png'), 'imagem vai para o Gemini');
  // pesquisa não aceita -> responde sem pesquisar
  modo = 'semBusca';
  const antes = await p.locator('.msg.orion:not(.pensando)').count();
  await p.locator('textarea').fill('qual a notícia de hoje'); await p.locator('textarea').press('Enter');
  await p.waitForFunction(n => document.querySelectorAll('.msg.orion:not(.pensando)').length === n + 1, antes);
  check(!pedidos.at(-1).corpo.tools, 'sem pesquisa, tenta de novo e responde');
  check((await p.locator('.msg.orion:not(.pensando)').last().locator('.sem-internet').count()) === 1, 'avisa que não conseguiu pesquisar');
  check(!pedidos.at(-1).corpo.systemInstruction.parts[0].text.includes('desligou'), 'não diz que a pesquisa está desligada');
  modo = 'buscaSo25';
  const antes2 = await p.locator('.msg.orion:not(.pensando)').count();
  await p.locator('textarea').fill('placar de hoje'); await p.locator('textarea').press('Enter');
  await p.waitForFunction(n => document.querySelectorAll('.msg.orion:not(.pensando)').length === n + 1, antes2);
  check(pedidos.at(-1).u.includes('2.5') && !!pedidos.at(-1).corpo.tools, 'usa modelo reserva que aceita pesquisa');
  check((await p.locator('.msg.orion:not(.pensando)').last().locator('.fonte').count()) === 1, 'resposta com fontes pelo modelo reserva');
  // cota de pesquisa acabou: não tenta outros modelos com pesquisa
  modo = 'cotaBusca';
  const n0 = pedidos.length, antes3 = await p.locator('.msg.orion:not(.pensando)').count();
  await p.locator('textarea').fill('notícia de hoje'); await p.locator('textarea').press('Enter');
  await p.waitForFunction(n => document.querySelectorAll('.msg.orion:not(.pensando)').length === n + 1, antes3);
  check(pedidos.length - n0 === 2, 'cota de pesquisa: só 2 pedidos (1 com pesquisa, 1 sem)');
  // 404 -> modelo reserva
  modo = '404';
  await p.locator('textarea').fill('teste reserva'); await p.locator('textarea').press('Enter');
  await p.waitForFunction(() => document.querySelectorAll('.msg.orion:not(.pensando)').length === 7);
  check((await p.locator('.msg.orion:not(.pensando)').last().innerText()).includes('2.5'), 'usa modelo reserva se o novo não existir');
  // chave inválida
  modo = 'chave';
  await p.locator('textarea').fill('x'); await p.locator('textarea').press('Enter');
  await p.waitForFunction(() => [...document.querySelectorAll('.msg.sistema')].some(m => m.textContent.includes('não é válida')));
  ok++;
  modo = 'cota';
  await p.locator('textarea').fill('y'); await p.locator('textarea').press('Enter');
  await p.waitForFunction(() => [...document.querySelectorAll('.msg.sistema')].some(m => m.textContent.includes('cota')));
  ok++;
  // parar
  modo = 'lento';
  await p.locator('textarea').fill('demora'); await p.locator('textarea').press('Enter');
  await p.waitForSelector('.pensando');
  await p.getByLabel('Parar resposta').tap();
  await p.waitForFunction(() => [...document.querySelectorAll('.msg.sistema')].some(m => m.textContent.includes('interrompida')));
  check(await p.locator('.pensando').count() === 0, 'parar resposta');
  check(await overflow(p) <= 0, 'resposta com código não estica a tela');
  // remover chave
  await p.evaluate(() => { sessionStorage.setItem('orion_abrir', 'inteligencia'); location.hash = 'config'; });
  await p.waitForSelector('.campo-chave');
  await p.locator('.botoes-linha .btn.perigo').tap();
  await p.locator('.modal .btn.perigo').tap();
  check(await p.evaluate(() => localStorage.getItem('orion_chave_gemini')) === null, 'remover chave');
  check(erros.filter(x => !x.startsWith('Failed to load resource')).length === 0, 'sem erros na IA: ' + erros.join(' | '));
  await ctx.close();
}

// ---------- CONTA E NUVEM (Supabase simulado) ----------
{
  const { p, erros, ctx } = await sessao('conta', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const SB = 'https://hlvbooedfujrhewiuoqx.supabase.co';
  let enviados = [], confirmar = true;
  const usuario = { id: '11111111-1111-1111-1111-111111111111', email: 'leo@exemplo.com', user_metadata: { nome: 'Léo' } };
  const sessaoOk = { access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user: usuario };
  await p.route(SB + '/**', async r => {
    const u = r.request().url(), m = r.request().method(), h = r.request().headers();
    const json = (st, b) => r.fulfill({ status: st, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
    if (h.apikey !== 'sb_publishable_kuMLNqH1PATexGUUdBKc7g_-sPUexTs') return json(401, { message: 'sem chave' });
    if (u.includes('/auth/v1/signup')) return confirmar ? json(200, { id: usuario.id, email: usuario.email }) : json(200, sessaoOk);
    if (u.includes('grant_type=password')) { const b = r.request().postDataJSON(); return b.password === 'certa123' ? json(200, sessaoOk) : json(400, { error_description: 'Invalid login credentials' }); }
    if (u.includes('/auth/v1/user')) return json(200, usuario);
    if (u.includes('/auth/v1/logout')) return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    if (u.includes('/rest/v1/dados_usuario') && m === 'GET') return json(200, [{ estado: { projetos: [{ id: 'nuvem1', nome: 'Jogo da Nuvem', tipo: 'jogo', favorito: false, criado: 1, editado: Date.now() - 1000, pastas: ['mapas'] }] }, atualizado: new Date().toISOString() }]);
    if (u.includes('/rest/v1/dados_usuario') && m === 'POST') { enviados.push({ corpo: r.request().postDataJSON(), auth: h.authorization }); return r.fulfill({ status: 201, headers: { 'access-control-allow-origin': '*' } }); }
    return json(404, {});
  });
  check(await p.getByTestId('usuario-topo').innerText() === 'Visitante', 'começa como visitante');
  await p.getByTestId('usuario-topo').tap();
  await p.waitForSelector('.form-conta');
  check(true, 'toque no nome abre a conta');
  // criar conta (precisa confirmar e-mail)
  await p.getByRole('tab', { name: 'Criar conta' }).tap();
  await p.getByLabel('Seu nome').fill('Léo');
  await p.getByLabel('E-mail').fill('leo@exemplo.com');
  await p.getByLabel('Senha', { exact: true }).fill('certa123');
  await p.locator('.form-conta button[type=submit]').tap();
  await p.waitForSelector('.resultado');
  check((await p.locator('.resultado').innerText()).includes('Mandei um e-mail'), 'criar conta pede confirmação do e-mail');
  // senha errada
  await p.getByLabel('Senha', { exact: true }).fill('errada1');
  await p.locator('.form-conta button[type=submit]').tap();
  await p.waitForFunction(() => document.querySelector('.resultado')?.textContent.includes('errados'));
  check(true, 'senha errada avisa em português');
  // local antes de entrar
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('orion_v1') || 'null'); });
  // entrar
  await p.getByLabel('Senha', { exact: true }).fill('certa123');
  await p.locator('.form-conta button[type=submit]').tap();
  await p.waitForSelector('.conta-cartao');
  check(await p.getByTestId('usuario-topo').innerText() === 'Léo', 'nome aparece no lugar de Visitante');
  await p.waitForFunction(() => document.querySelector('[data-testid=status-nuvem]')?.textContent.startsWith('Salvo'), null, { timeout: 8000 });
  check(enviados.length >= 1 && enviados.at(-1).auth === 'Bearer tok', 'salva na nuvem com o login');
  check(enviados.at(-1).corpo.estado.projetos.some(x => x.id === 'nuvem1'), 'junta os projetos da nuvem');
  check(!JSON.stringify(enviados.at(-1).corpo).includes('CHAVE-TESTE'), 'chave do Gemini não vai para a nuvem');
  await p.evaluate(() => location.hash = 'projetos');
  await p.waitForSelector('.cartao-projeto');
  check((await p.locator('.cartao-projeto h3').allInnerTexts()).includes('Jogo da Nuvem'), 'projeto da nuvem aparece no aparelho');
  const antes = enviados.length;
  await p.getByLabel('Nome do projeto').fill('Novo na nuvem');
  await p.locator('.novo-projeto button[type=submit]').tap();
  await p.waitForFunction(n => true, antes); await p.waitForTimeout(2200);
  check(enviados.length > antes && enviados.at(-1).corpo.estado.projetos.some(x => x.nome === 'Novo na nuvem'), 'mudança vai sozinha para a nuvem');
  // sair
  await p.getByTestId('usuario-topo').tap();
  await p.waitForSelector('.conta-cartao');
  await p.getByRole('button', { name: 'Sair da conta' }).tap();
  await p.locator('.modal .btn.primario').tap();
  await p.waitForFunction(() => document.querySelector('[data-testid=usuario-topo]')?.textContent === 'Visitante');
  check(await p.evaluate(() => localStorage.getItem('orion_sessao')) === null, 'sair apaga o login do aparelho');
  check(await p.locator('.form-conta').count() === 1, 'depois de sair mostra o formulário');
  // volta do e-mail de confirmação
  await p.goto('about:blank');
  await p.goto(url + '#access_token=tok&refresh_token=ref&expires_in=3600&token_type=bearer&type=signup');
  await p.waitForFunction(() => document.querySelector('[data-testid=usuario-topo]')?.textContent === 'Léo', null, { timeout: 8000 });
  check(!(await p.evaluate(() => location.hash)).includes('access_token'), 'link do e-mail entra e limpa o endereço');
  check((await p.locator('.toast').allInnerTexts()).some(x => x.includes('confirmado')), 'avisa que o e-mail foi confirmado');
  check(await overflow(p) <= 0, 'conta sem rolagem lateral');
  check(erros.filter(x => !x.startsWith('Failed to load resource')).length === 0, 'sem erros na conta: ' + erros.join(' | '));
  await ctx.close();
}
await b.close();
console.log(`\n${ok} testes ok, ${falhas} falharam`);
