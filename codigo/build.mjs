import { build } from 'esbuild';
import fs from 'fs';
const r = await build({ entryPoints: ['src/app.tsx'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'error' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync('src/estilo.css', 'utf8');
const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#04060c">
<title>Orion AI</title>
<meta name="claude:search" content="Interface do Orion AI, um assistente de inteligência artificial com tema escuro preto, azul e ciano e a animação da Órbita Orion. Tem conversa com microfone e anexos, criação de jogos e imagens, painel de projetos, configurações e uma tela de permissões para escolher o que é automático e o que pede autorização. Parecido com um app de chat de IA com menu lateral no computador e menu inferior no celular.">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#04060c"/><ellipse cx="50" cy="50" rx="40" ry="14" fill="none" stroke="#3ee6ff" stroke-width="4" transform="rotate(-24 50 50)"/><circle cx="50" cy="50" r="16" fill="#2f7bff"/><circle cx="50" cy="50" r="7" fill="#e9fbff"/></svg>')}">
<style>${css}</style>
</head>
<body>
<div id="raiz"></div>
<noscript>O Orion AI precisa de JavaScript ligado.</noscript>
<script>${js}</script>
</body>
</html>`;
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
console.log('ok', (html.length/1024).toFixed(0)+' KB');
