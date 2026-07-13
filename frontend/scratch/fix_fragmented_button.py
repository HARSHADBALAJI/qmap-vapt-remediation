import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Fix the fragmented button in Step 1
# broken pattern:
# <button key={d} type="button" onClick={() => null}>Button</button>
# style={{ ... }}>{d}</button>

import re
# We look for the "Button</button>" followed by "style={{"
broken_pattern = r'onClick=\{\(\) => null\}>Button</button>\s+style=\{\{'
fixed_pattern = 'onClick={() => null} style={{'

if 'Button</button>' in content:
    content = re.sub(broken_pattern, fixed_pattern, content)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Fragmented button in Step 1 fixed.")
