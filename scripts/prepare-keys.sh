#!/usr/bin/env bash
# N. P. Brosowsky, tonejs-instruments (CC BY 3.0). See public/keys/credits.txt
set -eu
for instrument in piano guitar-acoustic; do
  trim=0
  if test "$instrument" = guitar-acoustic; then trim=0.015; fi
  for pitch in E2 A2 D3 G3 C4 F4 As4 D5; do
    ffmpeg -loglevel error -y -ss "$trim" -i "public/samples/$instrument/$pitch.wav" \
      -t 2.45 -ar 32000 -ac 1 -af 'afade=t=out:st=2.20:d=0.24' \
      -codec:a libmp3lame -b:a 64k "public/keys/$instrument-$pitch.mp3"
  done
done
