from pathlib import Path
from PIL import Image, ImageDraw

root = Path(r'C:/Users/Administrator/Documents/Codex/2026-10-11/npx-skills-add-https-github-com/outputs/素心阁_五页面PSD交付')
out = Path(r'E:/smart web/suxinge-home/qa')
out.mkdir(exist_ok=True)
for folder in ['04_素心创作', '05_创作记录', '01_关于素心阁', '03_角色管理']:
    files = list((root / folder / '透明元素PNG').glob('*.png'))
    sheet = Image.new('RGB', (1000, ((len(files)+3)//4)*180), '#c3bdad')
    draw = ImageDraw.Draw(sheet)
    for i, file in enumerate(files):
        im = Image.open(file).convert('RGBA')
        box = im.getchannel('A').getbbox()
        print(folder, file.name, box)
        thumb = im.crop(box)
        thumb.thumbnail((242, 150))
        x, y = (i%4)*250, (i//4)*180
        sheet.paste(thumb, (x, y+20), thumb)
        draw.text((x+3,y+3), file.stem, fill='black')
    sheet.save(out / (folder[:2]+'-assets.jpg'))
