import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createStaticServer } from './serve.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const docs = path.join(root, 'docs');
const profile = await mkdtemp(path.join(root, '.judge-capture-'));
const { server, port } = await createStaticServer(0);
const origin = `http://127.0.0.1:${port}`;
function cliOption(name) {
  const inline = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  if (inline) {
    const value = inline.slice(name.length + 3);
    if (!value) throw new Error(`missing value for --${name}`);
    return value;
  }
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return null;
  const value = process.argv[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`missing value for --${name}`);
  return value;
}
const chromeExecutable = cliOption('chrome') || process.env.CARDIOWAVE_CHROME || process.env.CHROME_PATH || 'chrome';
const chrome = spawn(chromeExecutable, [
  '--headless=new', '--mute-audio', '--no-first-run', '--no-default-browser-check',
  '--disable-background-networking', '--disable-component-update', '--disable-sync',
  '--disable-extensions', '--remote-debugging-pipe', `--user-data-dir=${profile}`
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const closed = new Promise(resolve => { chrome.once('exit', resolve); chrome.once('error', resolve); });
const pending = new Map();
const errors = [];
const requests = [];
let nextId = 0;
let buffer = '';
let sessionId;
let checks = 0;

function command(method, params = {}, session = sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout ${method}`)); }, 45000);
    pending.set(id, { resolve, reject, timer });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, ...(session ? { sessionId: session } : {}) }) + '\0');
  });
}
chrome.on('error', error => {
  for (const item of pending.values()) { clearTimeout(item.timer); item.reject(error); }
  pending.clear();
});
chrome.stdio[4].setEncoding('utf8');
chrome.stdio[4].on('data', data => {
  buffer += data;
  let end;
  while ((end = buffer.indexOf('\0')) !== -1) {
    const message = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    const item = pending.get(message.id);
    if (item) {
      clearTimeout(item.timer);
      pending.delete(message.id);
      if (message.error) item.reject(new Error(JSON.stringify(message.error)));
      else item.resolve(message.result);
    } else {
      if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
      if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') errors.push(message.params.entry.text);
      if (message.method === 'Network.requestWillBeSent') requests.push(message.params.request.url);
    }
  }
});

async function evaluate(expression) {
  const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function waitFor(expression) {
  await evaluate(`new Promise((resolve, reject) => {
    const end = Date.now() + 40000;
    function check() {
      if (${expression}) resolve(true);
      else if (Date.now() > end) reject(new Error('UI condition timed out'));
      else setTimeout(check, 40);
    }
    check();
  })`);
}
async function click(selector) {
  const point = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    el.scrollIntoView({block: 'center'});
    const r = el.getBoundingClientRect();
    return {x: r.x + r.width / 2, y: r.y + r.height / 2};
  })()`);
  await command('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...point });
  await command('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...point });
}
async function viewport(width, height, scheme = 'dark') {
  await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
  await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
}
async function shot(name) {
  const { data } = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(path.join(docs, name), Buffer.from(data, 'base64'));
}
function check(name, condition) {
  assert.ok(condition, name);
  checks++;
  console.log(`PASS ${name}`);
}
async function noOverflow(label) {
  check(`${label} has no horizontal overflow`, await evaluate('Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) <= innerWidth'));
}

try {
  await mkdir(docs, { recursive: true });
  const { targetId } = await command('Target.createTarget', { url: 'about:blank' });
  ({ sessionId } = await command('Target.attachToTarget', { targetId, flatten: true }));
  await command('Page.enable');
  await command('Runtime.enable');
  await command('Log.enable');
  await command('Network.enable');
  await viewport(1440, 900);
  await command('Page.navigate', { url: origin });
  await waitFor('window.CardioWaveApp && window.CardioWaveApp._state');
  check('initial judge scores are explicitly unmeasured', await evaluate("document.getElementById('judge-baseline').textContent === 'Not run' && document.getElementById('judge-view-details').disabled"));
  await noOverflow('desktop');
  await click('#run-judge-demo');
  await waitFor("document.getElementById('judge-verdict').getAttribute('data-state') === 'complete'");
  const measured = await evaluate(`(() => {
    const s = CardioWaveApp._state, r = s.getRecord(), e = s.getEvaluation(), b = s.getRhythmBench();
    return {result: s.judgeResult, samples: r.signals[0].length, leads: r.signals.length,
      baselineF1: e.singleScore.f1, ensembleF1: e.ensembleScore.f1, correct: b.correct, total: b.total,
      rows: document.querySelectorAll('#rhythm-bench-body tr').length};
  })()`);
  check('one click generates 12 real 7500-sample leads', measured.samples === 7500 && measured.leads === 12);
  check('verdict equals real QRS engine scores', measured.result.baselineF1 === measured.baselineF1 && measured.result.ensembleF1 === measured.ensembleF1);
  check('verdict equals real ten-strip benchmark', measured.result.correct === measured.correct && measured.total === 10 && measured.rows === 10);
  check('completed demo enables inspection and restores its button', await evaluate("!document.getElementById('run-judge-demo').disabled && !document.getElementById('judge-view-details').disabled"));
  await evaluate('scrollTo(0, 0)');
  check('desktop verdict fits above the fold', await evaluate("document.getElementById('judge-verdict').getBoundingClientRect().bottom <= innerHeight"));
  await shot('judge-demo.png');
  await viewport(1200, 630);
  await evaluate('scrollTo(0, 0)');
  check('social preview contains the full quantitative verdict', await evaluate("document.getElementById('judge-verdict').getBoundingClientRect().bottom <= innerHeight"));
  await shot('og-preview.png');
  await viewport(1440, 900);
  await click('#judge-view-details');
  check('inspect action opens evaluation and moves focus', await evaluate("document.getElementById('tab-eval').getAttribute('aria-selected') === 'true' && document.activeElement.id === 'tab-eval'"));
  await evaluate("document.getElementById('rhythm-bench-body').closest('.card').scrollIntoView({block:'start'})");
  await shot('rhythm-benchmark.png');
  await click('#tab-signal');
  await evaluate("document.getElementById('panel-signal').scrollIntoView({block:'start'})");
  await shot('signal-lab.png');
  check('signal and detector-stage canvases render', await evaluate("['leads-canvas','stages-canvas','bode-canvas'].every(id => document.getElementById(id).width > 300)"));
  await click('#tab-workbench');
  await click('#run');
  check('manual generation invalidates judge snapshot', await evaluate("CardioWaveApp._state.judgeResult === null && document.getElementById('judge-ensemble').textContent === 'Not run'"));
  await click('#tab-eval');
  await click('#run-suite');
  check('nine-case benchmark remains functional', await evaluate("document.querySelectorAll('#suite-body tr').length === 9"));
  await click('#tab-export');
  await click('#build-export');
  await click('#build-clinical');
  check('educational and clinical-style exports still build', await evaluate("!document.getElementById('download-json').disabled && !document.getElementById('download-signals').disabled && CardioWaveApp._state.getClinicalFiles().fingerprint.length === 64"));
  await viewport(390, 844, 'light');
  await click('#run-judge-demo');
  await waitFor("document.getElementById('judge-verdict').getAttribute('data-state') === 'complete'");
  await noOverflow('390px light theme');
  await viewport(375, 812);
  await noOverflow('375px dark theme');
  await viewport(320, 720);
  await noOverflow('320px dark theme');
  await viewport(1440, 900);
  await evaluate(`window.originalRhythmBenchmark = CardioWaveRhythm.runRhythmBenchmark;
    CardioWaveRhythm.runRhythmBenchmark = function () { throw new Error('Audit benchmark failure'); };`);
  await click('#run-judge-demo');
  await waitFor("document.getElementById('judge-verdict').getAttribute('data-state') === 'error'");
  check('browser failure clears previous scores and allows retry', await evaluate("CardioWaveApp._state.judgeResult === null && document.getElementById('judge-rhythm').textContent === 'Not run' && !document.getElementById('run-judge-demo').disabled"));
  await evaluate('CardioWaveRhythm.runRhythmBenchmark = window.originalRhythmBenchmark; delete window.originalRhythmBenchmark');
  await click('#run-judge-demo');
  await waitFor("document.getElementById('judge-verdict').getAttribute('data-state') === 'complete'");
  check('retry recovers to a measured verdict', await evaluate('CardioWaveApp._state.judgeResult.total === 10'));
  await evaluate("document.getElementById('tab-workbench').focus()");
  await command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
  await command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
  check('keyboard tab navigation is preserved', await evaluate("document.getElementById('tab-signal').getAttribute('aria-selected') === 'true'"));
  check('no external network requests', requests.every(url => url.startsWith(origin + '/') || /^(data:|about:|blob:)/.test(url)));
  check('no uncaught browser or console errors', errors.length === 0);
  console.log(JSON.stringify({ checks, failures: 0, measured }, null, 2));
} finally {
  try { await command('Browser.close'); } catch { chrome.kill('SIGTERM'); }
  await closed;
  server.close();
  for (const item of pending.values()) clearTimeout(item.timer);
  await rm(profile, { recursive: true, force: true });
}
