# Builds the single-file trial page: python3 build-preview.py
import re, subprocess
subprocess.run('npx vite build --mode preview-file --outDir dist-preview', shell=True, check=True, capture_output=True)
h = open('dist-preview/index.html').read()
style = ''.join(re.findall(r'<style[^>]*>.*?</style>', h, re.S))
script = re.search(r'<script type="module"[^>]*>(.*?)</script>', h, re.S).group(1)
open('dist-preview/gym-screen.html', 'w').write('<title>Workout tracker</title>\n' + style + '\n<div id="root"></div>\n<script type="module">' + script + '</script>\n')
