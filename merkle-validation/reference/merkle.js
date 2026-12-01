#!/usr/bin/env node
// Implementação de REFERÊNCIA de uma Merkle tree para ancoragem de lotes de eventos.
// Serve de gabarito para validar o merkle.js do projeto (ver ../check-merkle.js e a
// página "Merkle-Tree-Validacao" da wiki). Sem dependências além do Node.js.
//
// Esquema (RFC 6962 / RFC 9162):
//   folha  = SHA-256(0x00 || bytes_canônicos(evento))
//   nó     = SHA-256(0x01 || esquerda || direita)
//   n > 1  : divide em k = maior potência de 2 estritamente menor que n (sem duplicar folha ímpar)
// Serialização canônica do evento: JSON com chaves ordenadas recursivamente (subconjunto do
// RFC 8785/JCS suficiente para strings, inteiros, booleanos, null, arrays e objetos).
//
// CLI (mesma interface usada por test-network/bench.sh):
//   node merkle.js build <batchId> <events.json> <bundle.json> <windowStart> <windowEnd>
//   node merkle.js benchmark <bundle.json> <root> <iterações>
//   node merkle.js verify <bundle.json> <eventId> <root>
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');

const sha256 = (...bufs) => {
  const h = crypto.createHash('sha256');
  for (const b of bufs) h.update(b);
  return h.digest();
};
const LEAF = Buffer.from([0x00]);
const NODE = Buffer.from([0x01]);

function canonicalize(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('número não finito no evento');
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return '[' + value.map(canonicalize).join(',') + ']';
  if (typeof value === 'object') {
    return '{' + Object.keys(value).sort().map((k) => JSON.stringify(k) + ':' + canonicalize(value[k])).join(',') + '}';
  }
  throw new Error('tipo não suportado: ' + typeof value);
}

const leafHash = (event) => sha256(LEAF, Buffer.from(canonicalize(event), 'utf8'));
const nodeHash = (l, r) => sha256(NODE, l, r);
const largestPow2Below = (n) => { let k = 1; while (k * 2 < n) k *= 2; return k; };

function mth(leaves) { // Merkle Tree Hash sobre uma lista de hashes de folha
  if (leaves.length === 0) return sha256(Buffer.alloc(0));
  if (leaves.length === 1) return leaves[0];
  const k = largestPow2Below(leaves.length);
  return nodeHash(mth(leaves.slice(0, k)), mth(leaves.slice(k)));
}

function auditPath(m, leaves) { // caminho de auditoria da folha m (RFC 6962 §2.1.1)
  const n = leaves.length;
  if (n === 1) return [];
  const k = largestPow2Below(n);
  return m < k
    ? [...auditPath(m, leaves.slice(0, k)), mth(leaves.slice(k))]
    : [...auditPath(m - k, leaves.slice(k)), mth(leaves.slice(0, k))];
}

function rootFromPath(m, n, leaf, path) { // recalcula a raiz; consome o caminho do fim para o início
  if (n === 1) { if (path.length !== 0) throw new Error('caminho maior que o esperado'); return leaf; }
  if (path.length === 0) throw new Error('caminho menor que o esperado');
  const k = largestPow2Below(n);
  const sibling = path[path.length - 1];
  const rest = path.slice(0, -1);
  return m < k
    ? nodeHash(rootFromPath(m, k, leaf, rest), sibling)
    : nodeHash(sibling, rootFromPath(m - k, n - k, leaf, rest));
}

function verifyInclusion(event, index, treeSize, pathHex, rootHex) {
  try {
    if (!Number.isInteger(index) || index < 0 || index >= treeSize) return false;
    const path = pathHex.map((h) => Buffer.from(h, 'hex'));
    return rootFromPath(index, treeSize, leafHash(event), path).toString('hex') === rootHex;
  } catch { return false; }
}

function buildBundle(batchId, events, start, end) {
  if (!Array.isArray(events) || events.length === 0) throw new Error('lote vazio');
  const ids = new Set(events.map((e) => e.id));
  if (ids.size !== events.length) throw new Error('ids de evento duplicados no lote');
  const leaves = events.map(leafHash);
  const root = mth(leaves).toString('hex');
  return {
    version: 1, scheme: 'rfc6962-sha256', batchId, count: events.length,
    window: { start, end }, root,
    events,
    proofs: events.map((e, i) => ({ id: e.id, index: i, path: auditPath(i, leaves).map((b) => b.toString('hex')) })),
  };
}

function verifyFromBundle(bundle, eventId, rootHex) {
  const i = bundle.events.findIndex((e) => e.id === eventId);
  if (i < 0) return false;
  const p = bundle.proofs.find((x) => x.id === eventId);
  return !!p && p.index === i && verifyInclusion(bundle.events[i], p.index, bundle.count, p.path, rootHex);
}

module.exports = { canonicalize, leafHash, nodeHash, mth, auditPath, verifyInclusion, buildBundle, verifyFromBundle };

if (require.main === module) {
  const [cmd, ...a] = process.argv.slice(2);
  try {
    if (cmd === 'build') {
      const [batchId, eventsFile, bundleFile, start, end] = a;
      const bundle = buildBundle(batchId, JSON.parse(fs.readFileSync(eventsFile, 'utf8')), start, end);
      fs.writeFileSync(bundleFile, JSON.stringify(bundle));
      process.stdout.write(JSON.stringify({ batchId, count: bundle.count, root: bundle.root, window: bundle.window }));
    } else if (cmd === 'verify') {
      const [bundleFile, eventId, root] = a;
      const ok = verifyFromBundle(JSON.parse(fs.readFileSync(bundleFile, 'utf8')), eventId, root);
      process.stdout.write(JSON.stringify({ eventId, valid: ok }));
      process.exit(ok ? 0 : 2);
    } else if (cmd === 'benchmark') {
      const [bundleFile, root, iters] = a;
      const bundle = JSON.parse(fs.readFileSync(bundleFile, 'utf8'));
      const n = Number(iters);
      let valid = 0;
      const t0 = process.hrtime.bigint();
      for (let i = 0; i < n; i++) {
        const e = bundle.events[i % bundle.count];
        if (verifyFromBundle(bundle, e.id, root)) valid++;
      }
      const us = Number(process.hrtime.bigint() - t0) / 1000;
      process.stdout.write(JSON.stringify({ iterations: n, valid, average_us: us / n }));
    } else {
      console.error('uso: merkle.js build|verify|benchmark ...'); process.exit(1);
    }
  } catch (err) { console.error('erro:', err.message); process.exit(1); }
}
