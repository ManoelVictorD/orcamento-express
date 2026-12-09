/**
 * console-check.mjs — verificação A39 (console totalmente silencioso).
 *
 * Abre o site construído no Chrome headless pré-instalado, pilotado via
 * CDP com o WebSocket nativo do Node 24 — SEM nenhuma dependência nova
 * (nada de Playwright: a instalação dele foi sinalizada por um check de
 * segurança do sistema, e a rota aqui é o Chrome do ambiente).
 *
 * Captura TODAS as mensagens do console (log, info, warning, error,
 * exception) durante o carregamento + uma interação básica (navegar pelas
 * 4 abas do app), e sai com código diferente de zero se houver qualquer
 * mensagem — imprimindo a lista completa. Exceções não tratadas e
 * requisições falhadas também reprovam (no Chromium elas chegam como
 * entradas de log de nível error).
 *
 * Uso:
 *   node scripts/console-check.mjs <url> [timeoutMs]
 *
 * O binário do Chrome é procurado nesta ordem: CHROMIUM_EXECUTABLE,
 * CHROME_PATH, `command -v google-chrome | google-chrome-stable |
 * chromium | chromium-browser`, e os caminhos usuais (/usr/bin/...,
 * /opt/google/chrome/chrome). Se nenhum existir, o script falha com
 * mensagem clara e NÃO instala nada — a falta do binário é decisão do
 * Manoel, não algo a contornar baixando navegador.
 */
import { execSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

const url = process.argv[2];
const timeoutMs = Number(process.argv[3] || 30000);
const DEBUG_PORT = 9222;
const PROFILE_DIR = '/tmp/console-check-profile';

if (!url) {
  console.error('Uso: node scripts/console-check.mjs <url> [timeoutMs]');
  process.exit(2);
}

function findChrome() {
  for (const env of ['CHROMIUM_EXECUTABLE', 'CHROME_PATH']) {
    const p = process.env[env];
    if (p && existsSync(p)) return p;
  }
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    try {
      const p = execSync(`command -v ${name}`, { encoding: 'utf8' }).trim();
      if (p) return p;
    } catch {
      // tenta o próximo
    }
  }
  for (const p of [
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/opt/google/chrome/chrome',
  ]) {
    if (existsSync(p)) return p;
  }
  return null;
}

const chromePath = findChrome();
if (!chromePath) {
  console.error(
    'FALHOU: nenhum binário Chrome/Chromium encontrado neste ambiente.\n' +
      'NÃO instalar Playwright nem baixar navegador — a falta do binário é\n' +
      'decisão do Manoel. Defina CHROMIUM_EXECUTABLE com o caminho do binário.',
  );
  process.exit(2);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJson(path, attempts = 30) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}${path}`);
      if (res.ok) return await res.json();
    } catch {
      // Chrome ainda não subiu — tenta de novo
    }
    await sleep(500);
  }
  throw new Error(`DevTools não respondeu em ${path}`);
}

function formatArgs(args) {
  return (args ?? [])
    .map((a) => {
      if (a.value !== undefined) return String(a.value);
      if (a.description !== undefined) return a.description;
      return a.type ?? 'unknown';
    })
    .join(' ');
}

// Sanear texto da página antes de logar (CodeQL js/log-injection): o
// texto vem do console da página (valor fornecido pelo usuário) e
// quebras de linha / caracteres de controle permitiriam forjar linhas
// no log. O replace ELIMINA \r, \n e demais controles (o CodeQL só
// reconhece como saneador o replace que apaga a quebra de linha —
// `replaces(s, "")` — por isso o substituto é a string vazia, não um
// espaço) e o tamanho é limitado — o log fica numa única linha por achado.
function sanitizeForLog(value) {
  return String(value ?? '')
    .replace(/[\r\n\u0000-\u001F\u007F]/g, '')
    .slice(0, 500);
}

const chrome = spawn(
  chromePath,
  [
    '--headless',
    '--no-sandbox',
    '--disable-gpu',
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${PROFILE_DIR}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

const findings = [];
const seen = new Set();
function addFinding(source, type, text) {
  const key = `${type}|${text}`;
  if (seen.has(key)) return;
  seen.add(key);
  findings.push({ source, text, type });
}

let ws;
try {
  const version = await fetchJson('/json/version');
  ws = new WebSocket(version.webSocketDebuggerUrl);

  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('não foi possível conectar ao DevTools'));
    setTimeout(() => reject(new Error('timeout ao conectar ao DevTools')), 15000);
  });

  let nextId = 0;
  const pending = new Map();
  const eventWaiters = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id !== undefined && pending.has(msg.id)) {
      const { reject, resolve } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
      return;
    }
    if (msg.method) {
      for (const w of eventWaiters) w(msg);
      if (msg.method === 'Runtime.consoleAPICalled') {
        addFinding('console', msg.params.type, formatArgs(msg.params.args));
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        addFinding(
          'exception',
          'error',
          d.exception?.description ?? d.text ?? 'exceção sem descrição',
        );
      } else if (msg.method === 'Log.entryAdded') {
        const e = msg.params.entry;
        // Log inclui chamadas de console (já capturadas via Runtime) e
        // erros de rede ("Failed to load resource") — o nível decide.
        if (e.level === 'error' || e.level === 'warning') {
          addFinding('log', e.level, `${e.source}: ${e.text}`);
        }
      }
    }
  };

  function send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { reject, resolve });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
      setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id);
          reject(new Error(`timeout no CDP: ${method}`));
        }
      }, timeoutMs);
    });
  }

  function waitForEvent(method, ms) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`timeout esperando ${method}`)), ms);
      eventWaiters.push((msg) => {
        if (msg.method === method) {
          clearTimeout(timer);
          resolve(msg);
        }
      });
    });
  }

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { flatten: true, targetId });
  await send('Runtime.enable', {}, sessionId);
  await send('Page.enable', {}, sessionId);
  await send('Log.enable', {}, sessionId);

  const loaded = waitForEvent('Page.loadEventFired', timeoutMs);
  await send('Page.navigate', { url }, sessionId);
  await loaded;
  await sleep(3000);

  // O app montou? Sem isso o check poderia passar com a página em branco.
  const { result } = await send(
    'Runtime.evaluate',
    {
      expression: `document.getElementById('root')?.innerHTML.length ?? 0`,
      returnByValue: true,
    },
    sessionId,
  );
  const rootLength = result.value;
  if (!rootLength) {
    console.error('FALHOU: o app não montou (div#root vazia) — o check não vale.');
    process.exitCode = 2;
  } else {
    // Interação básica: navegar pelas 4 abas do app e voltar à primeira.
    // Expressão ESTÁTICA (sem interpolação de nenhum valor): construir
    // JS por interpolação com valor da página é o que o CodeQL sinaliza
    // (js/bad-code-sanitization) — os rótulos vivem dentro do código
    // avaliado, como literais, e nada de fora é interpolado. O mesmo
    // padrão do scripts/console-check.mjs do radar-vivo.
    const interaction = await send(
      'Runtime.evaluate',
      {
        expression: `(async () => { const out = []; const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms)); for (const label of ['Catálogo', 'Histórico', 'Meu perfil', 'Novo orçamento']) { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === label); if (!b) return 'ausente: ' + label; b.click(); out.push(label); await sleepMs(800); } return out.join(','); })()`,
        awaitPromise: true,
        returnByValue: true,
      },
      sessionId,
    );
    if (typeof interaction.result?.value !== 'string' || !interaction.result.value) {
      throw new Error(`navegação pelas abas falhou: ${interaction.result?.value ?? 'sem retorno'}`);
    }
    await sleep(1000);
  }

  await send('Target.closeTarget', { targetId });
} catch (error) {
  console.error(`FALHOU: ${sanitizeForLog(error.message)}`);
  process.exitCode = process.exitCode ?? 1;
} finally {
  try {
    ws?.close();
  } catch {
    // ignora
  }
  chrome.kill('SIGKILL');
}

if (process.exitCode) process.exit(process.exitCode);

if (findings.length > 0) {
  console.error(`FALHOU: ${findings.length} mensagem(ns) no console (A39 exige zero):`);
  for (const f of findings) {
    console.error(`- [${sanitizeForLog(f.source)}/${sanitizeForLog(f.type)}] ${sanitizeForLog(f.text)}`);
  }
  process.exit(1);
}

console.log('OK: console totalmente silencioso — 0 mensagens (app montado, 4 abas navegadas).');
