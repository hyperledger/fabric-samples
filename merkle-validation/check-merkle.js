#!/usr/bin/env node
// Harness de validação CAIXA-PRETA para o merkle.js do projeto.
// Usa só a interface de linha de comando que o test-network/bench.sh já assume:
//   node <merkle.js> build <batchId> <events.json> <bundle.json> <start> <end>   -> stdout JSON com .root
//   node <merkle.js> benchmark <bundle.json> <root> <N>                          -> stdout JSON com .average_us
//
// Uso:  node check-merkle.js <caminho/para/merkle.js>
//       node check-merkle.js reference/merkle.js        # autoteste do harness
//
// Níveis: FAIL = defeito de correção/segurança | WARN = recomendado para este contexto | INFO = observação.
// Código de saída 1 se houver FAIL.
'use strict';
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tool = process.argv[2];
if (!tool || !fs.existsSync(tool)) { console.error('uso: node check-merkle.js <caminho/para/merkle.js>'); process.exit(2); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'merkle-check-'));
let fails = 0, warns = 0;
const report = (lvl, name, detail = '') => {
  if (lvl === 'FAIL') fails++; if (lvl === 'WARN') warns++;
  console.log(`[${lvl}] ${name}${detail ? ' — ' + detail : ''}`);
};

let seq = 0;
function build(events, batchId = 'batch-test', start = '2026-01-01T00:00:00Z', end = '2026-01-01T00:01:00Z') {
  const id = ++seq;
  const ev = path.join(tmp, `ev${id}.json`), bundle = path.join(tmp, `bundle${id}.json`);
  fs.writeFileSync(ev, JSON.stringify(events));
  const r = spawnSync('node', [tool, 'build', batchId, ev, bundle, start, end], { encoding: 'utf8' });
  if (r.status !== 0) return { ok: false, err: (r.stderr || '').trim().split('\n')[0] || `exit ${r.status}`, bundle };
  try { return { ok: true, root: JSON.parse(r.stdout).root, bundle, out: JSON.parse(r.stdout) }; }
  catch { return { ok: false, err: 'stdout do build não é JSON com campo "root"', bundle }; }
}
const mk = (i, extra = {}) => ({ id: `ev-${i}`, payload: { station: `S${i % 8 + 1}`, product: `did:example:p${i % 20}`, value: 100 + i, opc_ts: '2026-01-01T00:00:00Z', ...extra } });
const events = (n) => Array.from({ length: n }, (_, i) => mk(i));
const isHex64 = (s) => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const rootOf = (evs, ...a) => { const r = build(evs, ...a); return r.ok ? r.root : null; };

// 1. Tamanhos variados: precisa construir e devolver raiz hex de 64 caracteres; raízes de prefixos distintos.
{
  const sizes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 15, 16, 17, 100, 101, 1000];
  const roots = new Map(); let bad = [];
  for (const n of sizes) {
    const r = build(events(n));
    if (!r.ok || !isHex64(r.root)) { bad.push(`n=${n}: ${r.err || 'raiz inválida'}`); continue; }
    if (roots.has(r.root)) bad.push(`n=${n} colide com n=${roots.get(r.root)}`);
    roots.set(r.root, n);
  }
  report(bad.length ? 'FAIL' : 'PASS', 'Constrói lotes de 1 a 1000 eventos com raízes distintas', bad.join('; '));
}

// 2. Determinismo.
{
  const a = rootOf(events(10)), b = rootOf(events(10));
  report(a && a === b ? 'PASS' : 'FAIL', 'Determinismo: mesma entrada → mesma raiz');
}

// 3. Adulteração em qualquer posição muda a raiz (RNF06).
{
  const n = 37, base = rootOf(events(n)); const bad = [];
  for (const idx of [0, 1, 17, 35, 36]) {
    const evs = events(n); evs[idx].payload.value += 1;
    if (rootOf(evs) === base) bad.push(`valor alterado em ${idx}`);
    const evs2 = events(n); evs2[idx].id += 'x';
    if (rootOf(evs2) === base) bad.push(`id alterado em ${idx}`);
    const evs3 = events(n); evs3[idx].payload.product = 'did:example:evil';
    if (rootOf(evs3) === base) bad.push(`produto alterado em ${idx}`);
  }
  report(bad.length ? 'FAIL' : 'PASS', 'Qualquer alteração de id/produto/valor em qualquer posição muda a raiz', bad.join('; '));
}

// 4. Anexar um evento muda a raiz; remover também (completude do lote).
{
  const r10 = rootOf(events(10)), r11 = rootOf(events(11)), r9 = rootOf(events(9));
  report(r10 !== r11 && r10 !== r9 ? 'PASS' : 'FAIL', 'Adicionar/remover um evento muda a raiz');
}

// 5. Lote ímpar: [a,b,c] ≠ [a,b,c,c] (ataque de duplicação de folha, estilo CVE-2012-2459).
//    Obs.: a duplicação do último evento é rejeitada se o build recusar ids repetidos — também é aceitável.
{
  const abc = events(3), abcc = [...abc, { ...abc[2], payload: { ...abc[2].payload } }];
  const r1 = build(abc), r2 = build(abcc);
  if (!r2.ok) report('PASS', 'Lote ímpar não é equivalente a [a,b,c,c]', 'o build rejeita evento duplicado');
  else report(r1.root !== r2.root ? 'PASS' : 'FAIL', 'Lote ímpar não é equivalente a [a,b,c,c]',
    r1.root === r2.root ? 'duplicar o último evento produz a MESMA raiz: um lote com 4 eventos "prova" o mesmo que um com 3' : '');
  // mesmo cenário com 5 vs [a..e,e] e 7
  for (const n of [5, 7]) {
    const e = events(n), ee = [...e, JSON.parse(JSON.stringify(e[n - 1]))];
    const x = build(e), y = build(ee);
    if (x.ok && y.ok && x.root === y.root) report('FAIL', `Duplicação de folha com n=${n}`, 'mesma raiz');
  }
}

// 6. Independência da ordem das chaves do JSON (RF03: hash reproduzível entre produtores distintos).
{
  const evs = events(5);
  const shuffled = evs.map((e) => ({ payload: Object.fromEntries(Object.entries(e.payload).reverse()), id: e.id }));
  report(rootOf(evs) === rootOf(shuffled) ? 'PASS' : 'WARN', 'Ordem das chaves do JSON não altera a raiz (canonicalização)',
    'se falhar, o Node-RED/jq/outro cliente que serialize em outra ordem gera hash diferente para o mesmo evento');
}

// 7. Ordem dos eventos: informativo.
{
  const evs = events(6), sw = [...evs]; [sw[1], sw[4]] = [sw[4], sw[1]];
  report('INFO', 'Ordem dos eventos no lote', rootOf(evs) === rootOf(sw) ? 'não altera a raiz (árvore sobre conjunto ordenado?)' : 'altera a raiz (a posição é comprometida — recomendado para auditoria de sequência)');
}

// 8. Raiz independente de batchId/janela? Informativo (decisão de projeto).
{
  const a = rootOf(events(4), 'batch-A', '2026-01-01T00:00:00Z', '2026-01-01T00:01:00Z');
  const b = rootOf(events(4), 'batch-B', '2026-02-02T00:00:00Z', '2026-02-02T00:01:00Z');
  report('INFO', 'Raiz vs batchId/janela', a === b ? 'a raiz NÃO inclui batchId/janela — o vínculo lote↔raiz depende só do chaincode' : 'a raiz inclui batchId/janela no cálculo');
}

// 9. Heurística de separação de domínio: compara a raiz de 1 evento com candidatos conhecidos.
{
  const e = mk(0), r = build([e]);
  if (r.ok) {
    const h = (...b) => crypto.createHash('sha256').update(Buffer.concat(b)).digest('hex');
    const canon = (v) => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : (v && typeof v === 'object') ? '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);
    const cands = [
      ['SHA-256(0x00 || JSON canônico)  [RFC 6962 — separação de domínio]', h(Buffer.from([0]), Buffer.from(canon(e)))],
      ['SHA-256(JSON canônico)  [sem prefixo]', h(Buffer.from(canon(e)))],
      ['SHA-256(JSON.stringify)  [sem prefixo, sem ordenar chaves]', h(Buffer.from(JSON.stringify(e)))],
      ['SHA-256(0x00 || JSON.stringify)', h(Buffer.from([0]), Buffer.from(JSON.stringify(e)))],
      ['SHA-256(payload canônico)', h(Buffer.from(canon(e.payload)))],
    ];
    const hit = cands.find(([, v]) => v === r.root);
    if (!hit) report('INFO', 'Esquema da folha', 'não coincide com nenhum candidato conhecido — revisar o código manualmente (prefixos, codificação, hex vs bytes)');
    else if (hit[0].includes('0x00')) report('PASS', 'Esquema da folha', hit[0]);
    else report('WARN', 'Esquema da folha', `${hit[0]} — sem separação de domínio folha/nó, a raiz admite confusão folha↔nó interno (second preimage); use prefixos 0x00/0x01`);
  }
}

// 10. Interface de benchmark usada pelo bench.sh (verify-merkle) e bundle gerado.
{
  const r = build(events(100));
  if (r.ok) {
    const bundle = JSON.parse(fs.readFileSync(r.bundle, 'utf8'));
    report('INFO', 'Campos do bundle off-chain', Object.keys(bundle).join(', '));
    const b = spawnSync('node', [tool, 'benchmark', r.bundle, r.root, '50'], { encoding: 'utf8' });
    let parsed = null; try { parsed = JSON.parse(b.stdout); } catch {}
    report(b.status === 0 && parsed && typeof parsed.average_us === 'number' ? 'PASS' : 'FAIL',
      'benchmark <bundle> <raiz> <N> devolve JSON com average_us', parsed ? `average_us=${parsed.average_us}` : (b.stderr || '').trim().split('\n')[0]);
    const wrong = crypto.randomBytes(32).toString('hex');
    const run = (root) => {
      const x = spawnSync('node', [tool, 'benchmark', r.bundle, root, '5'], { encoding: 'utf8' });
      let j = null; try { j = JSON.parse(x.stdout); delete j.average_us; } catch {}
      return { status: x.status, j: JSON.stringify(j), out: (x.stdout || '').slice(0, 120) };
    };
    const good = run(r.root), bad = run(wrong);
    const same = good.status === bad.status && good.j === bad.j;
    report(same ? 'WARN' : 'PASS', 'benchmark distingue raiz correta de raiz errada',
      same ? 'a saída (exceto o tempo) é idêntica nos dois casos — o benchmark pode estar medindo sem comparar com a raiz on-chain'
           : `raiz errada → exit=${bad.status} ${bad.out}`);
  }
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nResumo: ${fails} FAIL, ${warns} WARN`);
process.exit(fails ? 1 : 0);
