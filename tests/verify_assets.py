import os
import re

assets_on_disk = set()
for root, _, files in os.walk('public/assets'):
    for fn in files:
        assets_on_disk.add(os.path.relpath(os.path.join(root, fn), 'public').replace('\\', '/'))

html_refs = set()
for root, _, files in os.walk('src'):
    for fn in files:
        if fn.endswith('.js'):
            txt = open(os.path.join(root, fn), encoding='utf-8').read()
            for m in re.findall(r'assets/[a-zA-Z0-9_/\-\.]+\.png', txt):
                html_refs.add(m)

missing_html = [r for r in html_refs if r not in assets_on_disk]
assert not missing_html, f'Missing HTML PNG refs: {missing_html}'

world_txt = open('src/data/worldData.js', encoding='utf-8').read()
puz_txt = open('src/data/puzzles.js', encoding='utf-8').read()
inv_txt = open('src/data/investigation.js', encoding='utf-8').read()
preload_txt = open('src/scenes/PreloadScene.js', encoding='utf-8').read()
items_txt = open('src/data/items.js', encoding='utf-8').read()

for m in set(re.findall(r"sprite:\s*'([a-z0-9_]+)'", world_txt)):
    assert f'assets/sprites/objects/{m}.png' in assets_on_disk, f'missing disk {m}'
    assert f"'{m}'" in preload_txt, f'preload missing {m}'

for m in set(re.findall(r"spriteKey:\s*'obj_([a-z0-9_]+)'", puz_txt + inv_txt)):
    assert f'assets/sprites/objects/{m}.png' in assets_on_disk, f'missing disk {m}'
    assert f"'{m}'" in preload_txt, f'preload missing {m}'

for m in set(re.findall(r"solvedSpriteKey:\s*'obj_([a-z0-9_]+)'", puz_txt)):
    assert f'assets/sprites/objects/{m}.png' in assets_on_disk, f'missing disk {m}'
    assert f"'{m}'" in preload_txt, f'preload missing {m}'

for m in set(re.findall(r"openedSpriteKey:\s*'obj_([a-z0-9_]+)'", inv_txt)):
    assert f'assets/sprites/objects/{m}.png' in assets_on_disk, f'missing disk {m}'
    assert f"'{m}'" in preload_txt, f'preload missing {m}'

for m in set(re.findall(r"icon:\s*'icon_([a-z0-9_]+)'", items_txt)):
    assert f'assets/ui/{m}.png' in assets_on_disk, f'missing icon {m}'
    assert f"'{m}'" in preload_txt, f'preload missing icon {m}'

print(f'Verified {len(assets_on_disk)} assets on disk and all texture/icon references!')
