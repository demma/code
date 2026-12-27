// Uso: python3 -m http.server 8130 (na raiz do repositório) e node teclado/tests/app.test.js [parte]
// Para uma tela só: node teclado/tests/app.test.js telas iphone
// Partes: sync | nav | modos | telas | offline
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const URL0 = process.env.URL0 || 'http://localhost:8130/teclado/', SHOT = process.env.SHOT || '/tmp';
const stub = fs.readFileSync(path.join(__dirname, 'yt-falso.js'), 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok    ' : 'FALHA ') + m); if (!c) fails++; };
async function open(b, vp, st, extra) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block', ...(vp || {}) });
  await c.route('https://www.youtube.com/**', r => r.fulfill({ contentType: 'text/javascript', body: stub }));
  await c.route('https://i.ytimg.com/**', r => r.abort());
  const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.addInitScript(([s, x]) => { if (s) localStorage.setItem('teclado-de-bolso', JSON.stringify(s)); Object.assign(window, x || {}); }, [st, extra]);
  await p.goto(URL0); await p.waitForSelector('.song'); return p;
}
const enter = async p => { await p.click('.song'); await p.waitForSelector('#play:not([hidden])'); await p.waitForTimeout(400); };
const T = p => p.evaluate(() => T);
const parts = {
  async sync(b) {
    const p = await open(b); await enter(p); await p.click('#playb'); await p.waitForTimeout(700);
    const measure = async (label, ms) => {
      const r = await p.evaluate(ms => new Promise(res => { const e = []; const t0 = performance.now(); (function f() { e.push(T + adj() - __yt.real()); performance.now() - t0 < ms ? requestAnimationFrame(f) : res(e); })(); }), ms);
      const a = r.slice(20).map(x => Math.abs(x) * 1000).sort((x, y) => x - y); const p95 = a[Math.floor(a.length * .95)];
      ok(p95 < 40, `sincronia ${label}: mediana ${a[a.length >> 1].toFixed(0)} ms, p95 ${p95.toFixed(0)} ms, máx ${a[a.length - 1].toFixed(0)} ms (${a.length} quadros)`);
    };
    await measure('100%', 7000);
    await p.click('#speed button[data-v="0.5"]'); await p.waitForTimeout(600); await measure('50%', 5000);
    await p.click('#speed button[data-v="1"]'); await p.click('.sec[data-i="4"]'); await p.waitForTimeout(1300); await measure('após salto para o refrão', 4000);
    ok((await p.getAttribute('.sec[data-i="4"]', 'aria-current')) === 'true', 'refrão marcado como parte atual');
    // calibração: bate no ritmo com 120 ms de atraso
    await p.click('#gear');
    await p.evaluate(() => new Promise(res => { let n = 0; const beats = []; const v0 = __yt.real(); let k = Math.ceil(t2b(v0)) + 1; (function f() { if (__yt.real() >= b2t(k) + .12) { document.getElementById('tap').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); k++; n++; } n < 8 ? requestAnimationFrame(f) : res(); })(); }));
    const a = await p.evaluate(() => S.adj['separate-ways']); ok(Math.abs(a - 120) < 30, `calibração por toque: pediu 120 ms, achou ${a} ms`);
    ok(!p.errs.length, 'sem erros de script ' + p.errs);
  },
  async nav(b) {
    const p = await open(b); await enter(p);
    await p.click('.sec[data-i="2"]'); const t0 = await T(p); ok(Math.abs(t0 - await p.evaluate(() => lead(2))) < .01, 'parado: escolher Verso 1 posiciona um compasso antes');
    await p.click('#playb'); await p.waitForTimeout(1500); ok(await p.evaluate(() => playing), 'toca'); ok(Math.abs(await T(p) - t0) < 2.2, 'começa do ponto escolhido');
    await p.click('#loop'); await p.evaluate(() => { secI = 2; seek(secEnd(2) - 1, 2); }); await p.waitForTimeout(2300);
    const t1 = await T(p); ok(t1 < await p.evaluate(() => secStart(2) + 1.5), 'repetição volta ao começo da parte (' + t1.toFixed(1) + ' s)');
    await p.click('#playb'); await p.waitForTimeout(300); ok(!(await p.evaluate(() => playing)), 'pausa'); const x = await T(p); await p.waitForTimeout(400); ok(Math.abs(await T(p) - x) < .02, 'parado não anda');
    await p.evaluate(() => __yt.playVideo()); await p.waitForTimeout(600); ok(await p.evaluate(() => playing), 'tocar pelo próprio vídeo também move a pista');
    await p.click('#back'); await p.waitForSelector('#lib:not([hidden])'); ok(true, 'volta à lista'); ok(!p.errs.length, 'sem erros de script ' + p.errs);
    const q = await open(b, null, null, { __err: 150 }); await enter(q); ok(await q.isVisible('#vmsg'), 'erro do YouTube mostra saída: ' + await q.innerText('#vtxt')); await q.click('#vsyn'); ok(await q.evaluate(() => S.mode === 'syn'), 'botão troca para o sintetizador');
  },
  async modos(b) {
    const p = await open(b, null, { mode: 'syn' }); await enter(p); await p.click('#playb'); await p.waitForTimeout(900); await p.screenshot({ path: SHOT + '/contagem.png' });
    const r = await p.evaluate(() => new Promise(res => { const a = T, t = AC.currentTime; setTimeout(() => res((T - a) / (AC.currentTime - t)), 3000); })); ok(Math.abs(r - 1) < .03, 'sintetizador anda a 100% (' + r.toFixed(3) + ')');
    await p.click('#speed button[data-v="0.5"]'); const r2 = await p.evaluate(() => new Promise(res => { const a = T, t = AC.currentTime; setTimeout(() => res((T - a) / (AC.currentTime - t)), 2000); })); ok(Math.abs(r2 - .5) < .03, 'e a 50% (' + r2.toFixed(3) + ')');
    // acerto em tempo: aperta a nota certa na hora
    const hit = await p.evaluate(() => new Promise(res => { const h0 = score.hit; let i = gi(T + .1), n = 0; (function f() { if (T >= G[i].t) { const m = G[i].n[0].m; down(m); setTimeout(() => up(m), 60); i++; n++; } n < 4 ? requestAnimationFrame(f) : res(score.hit - h0); })(); })); ok(hit === 4, 'marca 4 de 4 acertos');
    await p.selectOption('#mode','step'); await p.waitForTimeout(300);
    const s = await p.evaluate(() => step.i); const m = await p.evaluate(() => G[step.i].n[0].m); await p.evaluate(m => { down(m + 1); up(m + 1); }, m); await p.waitForTimeout(200); ok(await p.evaluate(() => step.i) === s, 'passo a passo: nota errada não avança');
    const box = await p.evaluate(m => { const r = cv.getBoundingClientRect(); return [r.left + K.x[m] + K.w[m] / 2, r.top + K.hitY + K.kh * .85]; }, m); await p.touchscreen.tap(...box); await p.waitForTimeout(250); ok(await p.evaluate(() => step.i) === s + 1, 'passo a passo: tocar a tecla certa na tela avança');
    await p.click('#playb'); ok(await p.evaluate(() => step.i) === s + 2, 'botão Próxima nota avança');
    await p.selectOption('#hand','both'); await p.click('.sec[data-i="4"]'); await p.waitForTimeout(300); await p.screenshot({ path: SHOT + '/passo-duas-maos.png' });
    const n = await p.evaluate(() => G[step.i].n.length); ok(n === 4, 'refrão com duas mãos: acorde de 3 notas + baixo'); ok(!p.errs.length, 'sem erros de script ' + p.errs);
  },
  async telas(b) {
    for (const [n, w, h] of [['iphone', 390, 844], ['pequeno', 320, 568], ['deitado', 844, 369], ['deitado-pequeno', 667, 354], ['se', 375, 667], ['tablet', 1024, 768]].filter(x => !process.argv[3] || x[0] === process.argv[3])) {
      const p = await open(b, { viewport: { width: w, height: h } }, { mode: 'yt', hand: n === 'tablet' ? 'both' : 'one' }); if (n === 'iphone') await p.screenshot({ path: `${SHOT}/lista.png` });
      await enter(p); await p.click('#playb'); await p.waitForTimeout(600); await p.evaluate(() => seek(secStart(0) + 5.2, 0)); await p.waitForTimeout(1300); await p.screenshot({ path: `${SHOT}/${n}.png` });
      const r = await p.evaluate(() => { const q = [...document.querySelectorAll('#play button')].filter(e => e.offsetParent && !e.closest('.strip')); const cut = q.filter(e => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.top < 0; }).map(e => e.textContent || e.id); const v = document.getElementById('video').getBoundingClientRect(); return { cut, v: [v.width, v.height], hy: K.hitY, w: K.ww }; });
      ok(!r.cut.length, `${n} ${w}x${h}: nada cortado ${r.cut}`); ok(r.v[0] >= 200 && r.v[1] >= 200, `${n}: vídeo ${r.v.map(Math.round)} (mínimo do YouTube 200x200)`); ok(r.hy > 90, `${n}: pista ${Math.round(r.hy)} px, tecla ${r.w.toFixed(0)} px`);
      if (n === 'iphone') { await p.click('#gear'); await p.waitForTimeout(200); await p.screenshot({ path: `${SHOT}/ajustes.png` }); }
      ok(!p.errs.length, `${n}: sem erros ` + p.errs); await p.context().close();
    }
  },
  async offline(b) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await c.newPage(); await p.goto(URL0); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(800);
    await c.setOffline(true); await p.reload(); await p.waitForSelector('.song'); ok(true, 'abre sem internet'); await p.click('.song'); await p.waitForSelector('#play:not([hidden])'); await p.waitForTimeout(400);
    ok(await p.isVisible('#vmsg'), 'sem internet avisa: ' + await p.innerText('#vtxt')); await p.click('#vsyn'); await p.click('#playb'); await p.waitForTimeout(500); ok(await p.evaluate(() => playing), 'e toca com o sintetizador');
  }
};
(async () => { const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const only = process.argv[2]; for (const k of only ? [only] : Object.keys(parts)) { console.log('# ' + k); try { await parts[k](b); } catch (e) { ok(false, k + ': ' + e.message.split('\n')[0]); } } await b.close(); process.exit(fails ? 1 : 0); })();
