"""Deterministic crops from supplied exports; no generated replacement art."""
import json
from pathlib import Path
from PIL import Image, ImageFilter, ImageDraw, ImageChops

root = Path(r'C:/Users/Administrator/Documents/Codex/2026-10-11/npx-skills-add-https-github-com/outputs/素心阁_五页面PSD交付')
target = Path(r'E:/smart web/suxinge-home/public/reference-studio')
target.mkdir(parents=True, exist_ok=True)
folders = {'create':'04_素心创作','records':'05_创作记录','about':'01_关于素心阁','roles':'03_角色管理'}
sources = {key: Image.open(root / folder / '预览.png').convert('RGBA') for key, folder in folders.items()}
backgrounds = {key: Image.open(root / folder / '背景_无透明补洞.png').convert('RGBA') for key, folder in folders.items()}
manifest = {}

def save(name, page, box, layer=None, feather=0):
    src = sources[page] if not layer else Image.open(root / folders[page] / '透明元素PNG' / layer).convert('RGBA')
    im = src.crop(box)
    if feather:
        mask = Image.new('L', im.size, 0)
        ImageDraw.Draw(mask).rectangle((feather,feather,im.width-feather-1,im.height-feather-1), fill=255)
        im.putalpha(mask.filter(ImageFilter.GaussianBlur(feather/2)))
    # Clear hidden RGB data in transparent pixels for small, predictable exports.
    clear = Image.new('RGBA', im.size)
    clear.alpha_composite(im)
    clear.save(target / (name+'.webp'), quality=96, method=6)
    manifest[name] = {'source': str(root/folders[page]/('透明元素PNG/'+layer if layer else '预览.png')), 'box': box, 'size':im.size}

def save_delta(name, page, box, threshold=11, grow=3, blur=1.1):
    """Extract only pixels that differ from the supplied clean background."""
    foreground = sources[page].crop(box)
    clean = backgrounds[page].crop(box)
    difference = ImageChops.difference(foreground.convert('RGB'), clean.convert('RGB'))
    red, green, blue = difference.split()
    strength = ImageChops.lighter(ImageChops.lighter(red, green), blue)
    mask = strength.point(lambda value: 255 if value >= threshold else 0)
    if grow > 1:
        mask = mask.filter(ImageFilter.MaxFilter(grow if grow % 2 else grow + 1))
    mask = mask.filter(ImageFilter.GaussianBlur(blur))
    extracted = Image.new('RGBA', foreground.size)
    foreground.putalpha(mask)
    extracted.alpha_composite(foreground)
    extracted.save(target / (name + '.webp'), quality=96, method=6)
    manifest[name] = {
        'source': str(root / folders[page] / '预览.png'),
        'background': str(root / folders[page] / '背景_无透明补洞.png'),
        'box': box,
        'size': extracted.size,
        'method': 'reference-background-difference'
    }

for key, folder in folders.items():
    Image.open(root/folder/'背景_无透明补洞.png').save(target/(key+'-background.webp'), quality=96, method=6)
save('paper','create',(735,450,1005,605))
save('writing-rabbit','create',(292,446,596,749),feather=20)
save('tool-letter','create',(1240,218,1376,301),feather=6)
save('tool-picture','create',(1240,325,1376,410),feather=6)
save('tool-story','create',(1240,434,1377,519),feather=6)
save('stamp','records',(651,298,751,389),feather=4)
save('spring','records',(818,311,1155,507))
save('station','records',(1215,309,1587,511))
save('cat','records',(862,634,1126,784))
save('draft-sketch','records',(599,638,799,738),feather=10)
save('records-rabbit','records',(1040,10,1410,202),feather=18)
save('about-book','about',(330,194,1396,530),'08_about_08.png')
save('ear','about',(338,568,419,646),feather=6)
save('heart','about',(684,567,777,650),feather=6)
save('sprout','about',(1054,568,1142,650),feather=6)
save('member-rabbit','about',(1380,675,1447,753),feather=6)
save('member-cat','about',(1468,675,1536,753),feather=6)
save('member-bird','about',(1554,675,1626,753),feather=6)
save('house','about',(1071,704,1212,797),feather=7)
# Character garden portraits, extracted only from the supplied role-management layers.
save('role-suxin','roles',(350,346,582,594),'09_character_management_09.png')
save('role-xiaoguai','roles',(647,356,882,580),'10_character_management_10.png')
save('role-new','roles',(900,378,1160,590),'11_character_management_11.png')
save('role-profile','roles',(1260,233,1579,482),'13_character_management_13.png')
# Material/frame samples used as CSS nine-slice borders or source-derived textures.
save('role-garden-frame','roles',(280,255,1176,746),'08_character_management_08.png')
save('role-profile-frame','roles',(1197,147,1649,828),'12_character_management_12.png')
save('role-wood-texture','roles',(675,307,1135,330),'08_character_management_08.png')
save('creation-board-frame','create',(505,266,1176,715),'08_creation_08.png')
save('creation-tools-frame','create',(1204,106,1636,528),'12_creation_12.png')
save('creation-letter-frame','create',(1207,538,1633,813),'16_creation_16.png')
save('records-board-frame','records',(330,241,1641,843),'17_creation_records_17.png')
save('records-cork-texture','records',(780,592,1190,611),'17_creation_records_17.png')
save('records-signoff-frame','records',(1178,815,1536,924),'16_creation_records_16.png')
save('record-flower-left','records',(350,275,435,365),'10_creation_records_10.png',feather=4)
save('record-flower-right','records',(1500,278,1609,430),'12_creation_records_12.png',feather=5)
save('record-flower-stats','records',(1492,612,1609,676),'15_creation_records_15.png',feather=4)
# Floral details are extracted from the same supplied reference images.
save('br-flower','create',(1070,548,1210,716),feather=12)
save('bl-cluster','create',(1140,18,1328,211),feather=14)
save('r3-flower','about',(588,536,655,610),feather=8)
(target/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
blueprint={'canvas':[1672,941],'sidebar':'existing shared component; 236px + 14px inset','create':{'editor':[505,268,690,440],'tools':[1204,115,432,695],'cta':[750,710,312,74]},'records':{'board':[330,241,1311,602],'columns':[429,384,419],'gap':22},'about':{'book':[330,194,1066,336],'principles':[304,539,1047,138],'members':[1356,538,292,299]}}
(target/'blueprint.json').write_text(json.dumps(blueprint,indent=2),encoding='utf-8')
print('Exported', len(manifest), 'reference crops')
