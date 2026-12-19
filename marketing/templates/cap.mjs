import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [,, out, jobsJson] = process.argv;
const jobs = JSON.parse(jobsJson);
const C = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ch = spawn(C, ['--headless=new', '--remote-debugging-port=9333', '--user-data-dir=/private/tmp/claude-501/s/037729218223/scratchpad/chrome-prof2', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ver; for (let i = 0; i < 50 && !ver; i++) { await sleep(200); try { ver = await (await fetch('http://127.0.0.1:9333/json/version')).json(); } catch {} }
const ws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (method, params = {}, sessionId) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
for (const j of jobs) {
  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
  const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Emulation.setDeviceMetricsOverride', { width: j.w, height: j.h, deviceScaleFactor: 1, mobile: false }, sessionId);
  await send('Page.enable', {}, sessionId);
  await send('Page.navigate', { url: j.url }, sessionId);
  await sleep(j.wait || 5000);
  const r = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  writeFileSync(`${out}/${j.name}`, Buffer.from(r.result.data, 'base64')); console.log('saved', j.name);
  await send('Target.closeTarget', { targetId });
}
ws.close(); ch.kill();
