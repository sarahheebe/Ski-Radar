#!/bin/sh
# After a change in shape.py or runs_cfg.py: everything the site draws and reckons with, made again in the right order.
set -e; cd "$(dirname "$0")"
python3 shape.py | tail -4; python3 export1.py | tail -1; python3 export2.py | grep -E "zones|KB"; python3 export3.py | tail -1; python3 liftfacts.py | tail -1; python3 trim.py | wc -l; node edges.mjs; python3 joins.py | tail -1; rm -rf __pycache__
