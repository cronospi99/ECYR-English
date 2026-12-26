#!/bin/bash
# trae los resultados terminados: lab/get.sh n1 n2...
cd /home/claude/ecyr-english; S=$(git -C /home/claude/lab rev-parse HEAD)
for n in "$@"; do git fetch -q --depth 1 origin +refs/lab/$n:refs/lab/$n 2>/dev/null || { echo "$n: aún no"; continue; }
 m=$(git log -1 --format=%s refs/lab/$n); [ "$m" = "lab $S" ] || echo "$n: ($m) de otra tanda"
 rm -rf /home/claude/out/$n; mkdir -p /home/claude/out/$n; git archive refs/lab/$n | tar -x -C /home/claude/out/$n; echo "$n: $(ls /home/claude/out/$n | wc -l) archivos · $(tail -1 /home/claude/out/$n/log.txt)"; done
