#!/usr/bin/env python3
"""Estatísticas dos CSVs gerados por test-network/bench.sh (colunas: i,latency_ms).

Descarta latências <= 0 (defeito de relógio do bench.sh) e as reporta separadamente.
Uso: python3 -I bench-analysis/analyze.py [arquivos.csv ...]   (padrão: test-network/results_*.csv)
"""
import csv
import glob
import os
import statistics as st
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
files = sys.argv[1:] or sorted(glob.glob(os.path.join(HERE, "..", "test-network", "results_*.csv")))


def pct(sorted_vals, p):
    # percentil por posição (nearest-rank)
    k = max(0, min(len(sorted_vals) - 1, int(round(p / 100 * len(sorted_vals) + 0.5)) - 1))
    return sorted_vals[k]


print(f"{'arquivo':34s} {'n':>4s} {'inval':>5s} {'média':>8s} {'mediana':>8s} {'p95':>7s} {'p99':>7s} {'mín':>6s} {'máx':>6s} {'dp':>7s}")
for f in files:
    vals = [float(r[1]) for r in list(csv.reader(open(f)))[1:]]
    ok = sorted(v for v in vals if v > 0)
    if len(ok) < 2:
        print(f"{os.path.basename(f):34s} {len(vals):4d} {len(vals)-len(ok):5d}  (amostras insuficientes)")
        continue
    print(f"{os.path.basename(f):34s} {len(vals):4d} {len(vals)-len(ok):5d} {st.mean(ok):8.1f} {st.median(ok):8.1f} "
          f"{pct(ok,95):7.0f} {pct(ok,99):7.0f} {ok[0]:6.0f} {ok[-1]:6.0f} {st.pstdev(ok):7.1f}")
