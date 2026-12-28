import sys
from PIL import Image
I=[Image.open(f) for f in sys.argv[2:]]; c=Image.new('RGB',(max(i.width for i in I),sum(i.height for i in I))); y=0
for i in I: c.paste(i,(0,y)); y+=i.height
c.save(sys.argv[1])
