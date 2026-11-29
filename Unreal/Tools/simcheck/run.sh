#!/bin/sh
# Compile and run the Unreal race simulation outside Unreal (needs node + g++ or clang++).
set -e
cd "$(dirname "$0")"
node dump_tracks.mjs
${CXX:-g++} -std=c++17 -O2 -Wall -Wno-unused-variable -Ishim -I../../HollyRacer/Source/HollyRacer/Public -o simcheck simcheck.cpp ../../HollyRacer/Source/HollyRacer/Private/HRSim.cpp
./simcheck data.txt
