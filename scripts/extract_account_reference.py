"""Extract presentation-only assets from the supplied account-dialog reference.

No generated or third-party pixels are used. Clean paper is copied from the
reference's unlettered margins and feather-composited over static lettering.
"""
from pathlib import Path
import json
import numpy as np
from PIL import Image, ImageFilter

SOURCE = Path(r'C:\Users\Administrator\AppData\Local\Temp\codex-clipboard-539bb60c-f543-4784-afe8-19169ed15c1f.png')
DEST = Path(__file__).resolve().parents[1] / 'public' / 'reference-account'
DEST.mkdir(parents=True, exist_ok=True)
src = Image.open(SOURCE).convert('RGB')
assets = {}

def save(image, name, box, notes, **extra):
    image.save(DEST / name)
    assets[name] = {'file': '/reference-account/' + name, 'sourceBox': box,
                    'size': list(image.size), 'role': 'decorative', 'notes': notes, **extra}

left_box = [138, 73, 824, 869]
left = src.crop(left_box)
save(left, 'left-welcome.png', left_box, 'Exact non-interactive welcome illustration, including static lettering; no form or action is present.')

def feather_mask(size, feather=12):
    w,h=size
    a=np.ones((h,w),dtype=np.float32)
    for y in range(h):
        for x in range(w):
            a[y,x]=min(1, min(x,y,w-1-x,h-1-y)/feather)
    return Image.fromarray(np.uint8(np.clip(a,0,1)*255),'L')

def clone_patch(canvas, target, source_box, feather=12):
    x1,y1,x2,y2=target
    patch=src.crop(source_box).resize((x2-x1,y2-y1),Image.Resampling.LANCZOS)
    canvas.paste(patch,(x1,y1),feather_mask(patch.size,feather))

# The clean version is for real DOM lettering. Patches are borrowed only from
# empty nearby paper within this same supplied image, never synthesized.
clean=src.copy()
clone_patch(clean,[184,128,286,190],[282,197,384,259],9)
clone_patch(clean,[185,232,587,388],[195,187,597,227],14)
clone_patch(clean,[184,394,611,438],[191,377,618,395],8)
save(clean.crop(left_box),'garden-clean.png',left_box,
     'Static lettering removed with feathered copies of nearby reference-only paper texture; intended for live DOM title overlay.',
     cleanupPatches=[{'target':[184,128,286,190],'source':[282,197,384,259]},
                     {'target':[185,232,587,388],'source':[195,187,597,227]},
                     {'target':[184,394,611,438],'source':[191,377,618,395]}])

# Right-hand paper: reconstruct the functional-control area using the clean
# vertical paper margin, preserving untouched original paper elsewhere.
paper=src.copy()
rects=[[901,137,1134,256],[900,273,1470,357],[900,365,1468,442],
       [900,458,1468,582],[900,594,1468,718],[881,720,1481,853],
       [1447,88,1516,154]]
for box in rects:
    x1,y1,x2,y2=box
    strip=src.crop((831,y1,898,y2))
    # Stretch only clean, low-frequency paper texture; no decoration or UI.
    patch=strip.resize((x2-x1,y2-y1),Image.Resampling.BICUBIC)
    paper.paste(patch,(x1,y1),feather_mask(patch.size,7))
paper_box=[824,73,1536,871]
save(paper.crop(paper_box),'paper-garden.png',paper_box,
     'Blank paper and original bottom-right flowers. All real-form lettering, controls, close icon and button shadow removed using copied clean margin texture.',
     cleanupBoxes=rects, paperTextureSourceX=[831,898])

# Outside-overflow flower sprig. The rectangular crop has warm-background pixels
# around its lower/right perimeter, so remove that background with local color
# matting. Internal light flower petals remain solid.
flower_box=[1480,626,1640,876]
flower=np.asarray(src.crop(flower_box)).astype(float)
bg=np.array([241.,236.,225.])
green_difference=(flower[:,:,1]-flower[:,:,2])
darkness=255-np.min(flower,axis=2)
alpha=np.clip((green_difference-5)/16,0,1)*np.clip((darkness-8)/30,0,1)
# The lower/right outer photo backdrop is muted beige; favor plant chroma.
alpha[flower.mean(axis=2)>249]=0
rgba=np.dstack([flower,np.uint8(alpha*255)]).astype('uint8')
save(Image.fromarray(rgba,'RGBA'),'flower-sprig.png',flower_box,
     'Optional transparent exterior sprig; paper-garden already contains the in-dialog portion. Do not double-layer overlapping flowers.')

def icon(name, box):
    crop=np.asarray(src.crop(box)).astype(float)
    bg=np.array([253.,251.,247.])
    ink=np.array([149.,127.,107.])
    alpha=np.clip(np.max((bg-crop)/np.maximum(bg-ink,1),axis=2),0,1)
    alpha[alpha<.04]=0
    rgb=np.broadcast_to(ink,crop.shape)
    rgba=np.dstack((rgb,alpha*255)).astype('uint8')
    save(Image.fromarray(rgba,'RGBA'),name,box,
         'Reference icon extracted with color matting; live HTML input remains the functional control.',alphaRange=[int(rgba[:,:,3].min()),int(rgba[:,:,3].max())])
icon('user-icon.png',[934,525,959,554])
icon('lock-icon.png',[934,663,959,691])

# A small button-leaf crop contains no text or arrow. Keep the reference green
# and feather its left edge so it can blend into the real button's background.
leaf_box=[1332,741,1459,808]
leaf=src.crop(leaf_box).convert('RGBA')
arr=np.asarray(leaf).copy()
for x in range(20):
    arr[:,x,3]=np.uint8(255*x/20)
save(Image.fromarray(arr,'RGBA'),'button-leaves.png',leaf_box,
     'Reference right-end button foliage only; no label/arrow. Original green matte retained; left edge feathered 20px.')

points={'paper':[1200,100],'surface':[1185,593],'tab':[1373,311],
        'primary':[1030,756],'border':[920,506],'text':[945,176],
        'muted':[1249,479],'welcomeText':[219,267],'welcomeGreen':[205,416]}
palette={k:{'point':v,'rgb':list(src.getpixel(tuple(v))),
            'hex':'#'+''.join(f'{n:02x}' for n in src.getpixel(tuple(v)))} for k,v in points.items()}
manifest={'sourceReference':str(SOURCE),'referenceSize':list(src.size),'assets':assets,'sampledPalette':palette}
(DEST/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
blueprint={'sourceReference':str(SOURCE),'referenceCanvas':{'width':1672,'height':941},
 'targetViewport':{'width':1672,'height':941},'scale':1,
 'dialog':{'x':137,'y':72,'w':1399,'h':799,'radius':43},
 'regions':{'welcome':{'x':138,'y':73,'w':686,'h':796},
            'paper':{'x':824,'y':73,'w':712,'h':798},
            'form':{'x':909,'y':145,'w':551,'h':665},
            'title':{'x':910,'y':146,'w':219,'h':59},
            'tabs':{'x':909,'y':283,'w':551,'h':65},
            'notice':{'x':909,'y':374,'w':551,'h':60},
            'usernameLabel':{'x':910,'y':469,'w':551,'h':24},
            'usernameInput':{'x':909,'y':505,'w':551,'h':68},
            'passwordLabel':{'x':910,'y':606,'w':551,'h':24},
            'passwordInput':{'x':909,'y':642,'w':551,'h':68},
            'submit':{'x':909,'y':738,'w':551,'h':72},
            'close':{'x':1456,'y':95,'w':51,'h':51}},
 'welcomeAnchors':{'brand':[195,141],'brandUnderline':[195,178,273,179],
                  'title':[198,242],'subtitle':[199,402]},
 'sampledPalette':palette,
 'notes':['Only source-reference pixels in extracted raster assets.',
          'All interactive controls must be real DOM with original behavior.',
          'Exact source crop boundaries use right and bottom exclusive coordinates.']}
(DEST/'layout-blueprint.json').write_text(json.dumps(blueprint,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({name:entry['size'] for name,entry in assets.items()},indent=2))
