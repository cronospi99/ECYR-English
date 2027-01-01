#!/bin/bash
# The clips already filmed, encoded quickly, to look at the tutorial: film.sh <prefix of the references>
D=src/features/conditionals/tutorial/film; mkdir -p $D /tmp/m
V="scale=1280:720:flags=lanczos:in_color_matrix=bt601:out_color_matrix=bt709:out_range=tv,format=yuv420p"
T="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
for c in river gate lost crew fire board cross imagine rewind win; do
  (git fetch -q --depth 1 origin "refs/tutorial/$1-$c:refs/film/$c" && git archive refs/film/$c | tar -x -C /tmp/m
   ffmpeg -v error -y -i /tmp/m/$c*.mkv -vf "$V" -c:v libvpx-vp9 -crf 42 -b:v 0 -g 24 -row-mt 1 -deadline realtime -cpu-used 6 $T -an $D/$c.webm
   ffmpeg -v error -y -i $D/$c.webm -frames:v 1 -vf scale=960:-2 $D/$c.webp) 
done
ls -l $D
