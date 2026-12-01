#!/usr/bin/env python3
"""Verificação cruzada, em outra linguagem, da implementação de referência (RFC 6962).

Recalcula em Python a raiz e os caminhos de auditoria e compara com reference/merkle.js.
Uso: python3 -I crosscheck.py
"""
import hashlib
import json
import subprocess
import sys
import tempfile
import os

HERE = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(HERE, "reference", "merkle.js")


def H(*parts):
    h = hashlib.sha256()
    for p in parts:
        h.update(p)
    return h.digest()


def canon(v):
    if isinstance(v, dict):
        return "{" + ",".join(json.dumps(k, ensure_ascii=False) + ":" + canon(v[k]) for k in sorted(v)) + "}"
    if isinstance(v, list):
        return "[" + ",".join(canon(x) for x in v) + "]"
    return json.dumps(v, ensure_ascii=False, separators=(",", ":"))


def leaf(e):
    return H(b"\x00", canon(e).encode())


def mth(ls):
    n = len(ls)
    if n == 0:
        return H(b"")
    if n == 1:
        return ls[0]
    k = 1
    while k * 2 < n:
        k *= 2
    return H(b"\x01", mth(ls[:k]), mth(ls[k:]))


def path(m, ls):
    n = len(ls)
    if n == 1:
        return []
    k = 1
    while k * 2 < n:
        k *= 2
    if m < k:
        return path(m, ls[:k]) + [mth(ls[k:])]
    return path(m - k, ls[k:]) + [mth(ls[:k])]


def main():
    bad = 0
    with tempfile.TemporaryDirectory() as d:
        for n in (1, 2, 3, 5, 8, 13, 100, 257):
            evs = [{"id": f"ev-{i}", "payload": {"z": i, "a": f"S{i % 8}", "nested": {"b": 1, "a": [i, True, None]}}} for i in range(n)]
            ev_f, bu_f = os.path.join(d, "e.json"), os.path.join(d, "b.json")
            json.dump(evs, open(ev_f, "w"))
            out = subprocess.run(["node", REF, "build", "b", ev_f, bu_f, "s", "e"], capture_output=True, text=True, check=True)
            js_root = json.loads(out.stdout)["root"]
            ls = [leaf(e) for e in evs]
            py_root = mth(ls).hex()
            bundle = json.load(open(bu_f))
            paths_ok = all([p.hex() for p in path(i, ls)] == bundle["proofs"][i]["path"] for i in range(n))
            ok = js_root == py_root and paths_ok
            bad += not ok
            print(f"n={n:4d} root_js==root_py: {js_root == py_root}  caminhos iguais: {paths_ok}  {js_root[:16]}…")
    # vetores de resposta conhecidos (RFC 6962): árvore vazia e folha vazia
    assert mth([]).hex() == "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    assert H(b"\x00").hex() == "6e340b9cffb37a989ca544e6bb780a2c78901d3fb33738768511a30617afa01d"
    print("vetores RFC 6962 (árvore vazia, folha vazia): OK")
    sys.exit(1 if bad else 0)


main()
