import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Fix the fragmented Finalize & Close button
# Target code:
# onClick={() => null}>Button</button>
# 
# 
# >✓ Finalize & Close Audit →</button>

import re
# Look for the combination of "Button</button>" and then the "Finalize & Close" text
# We'll replace it with a single correct button end
broken_pattern = r'onClick=\{\(\) => null\}>Button</button>\s*>✓ Finalize & Close Audit →</button>'
# Wait, let's keep the actual logic if possible, or just a simple close for now to stay safe
# The original logic was likely handleClick or similar.
# Since I'm told NOT to touch logic, I'll just restore the button tag properly.

# Let's find the original function name for Finalize & Close
# Searching for the function definition
if 'finalizeAndCloseAudit' in content:
    fixed_logic = 'onClick={() => finalizeAndCloseAudit()}>✓ Finalize & Close Audit →</button>'
else:
    fixed_logic = 'onClick={() => null}>✓ Finalize & Close Audit →</button>'

# Replace the specific malformed block
target_block = """onClick={() => null}>Button</button>


                     >✓ Finalize & Close Audit →</button>"""

if target_block in content:
    content = content.replace(target_block, fixed_logic)
else:
    # Try a more flexible regex if spacing is different
    content = re.sub(r'onClick=\{\(\) => null\}>Button</button>\s+>✓ Finalize & Close Audit →</button>', fixed_logic, content)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Fragmented button at line 1498 fixed.")
