import re

with open('src/pages/InventoryPage.tsx', 'r') as f:
    content = f.read()

replacements = [
    (r'\bbg-white\b', r'bg-white dark:bg-[#0b0f19]'),
    (r'\bbg-neutral-50\b', r'bg-neutral-50 dark:bg-white/5'),
    (r'\bbg-neutral-100\b', r'bg-neutral-100 dark:bg-white/10'),
    (r'\bbg-neutral-800\b', r'bg-neutral-800 dark:bg-white'),
    (r'\bbg-neutral-900\b', r'bg-neutral-900 dark:bg-white'),
    (r'\bborder-neutral-200\b', r'border-neutral-200 dark:border-white/10'),
    (r'\bborder-neutral-100\b', r'border-neutral-100 dark:border-white/5'),
    (r'\btext-neutral-900\b', r'text-neutral-900 dark:text-white'),
    (r'\btext-neutral-800\b', r'text-neutral-800 dark:text-white'),
    (r'\btext-neutral-700\b', r'text-neutral-700 dark:text-neutral-200'),
    (r'\btext-neutral-600\b', r'text-neutral-600 dark:text-neutral-300'),
    (r'\btext-neutral-500\b', r'text-neutral-500 dark:text-neutral-400'),
    (r'\btext-neutral-400\b', r'text-neutral-400 dark:text-neutral-500'),
    (r'\bhover:bg-neutral-50\b', r'hover:bg-neutral-50 hover:dark:bg-white/5'),
    (r'\bhover:bg-neutral-100\b', r'hover:bg-neutral-100 hover:dark:bg-white/10'),
    (r'\bdivide-neutral-200\b', r'divide-neutral-200 dark:divide-white/10'),
    (r'\bring-neutral-200\b', r'ring-neutral-200 dark:ring-white/10'),
    (r'\bring-neutral-100\b', r'ring-neutral-100 dark:ring-white/5'),
]

# Prevent double replacements if script is run multiple times
for old, new in replacements:
    # First, undo the replacement if it exists
    content = content.replace(new, old)

# Now apply replacements
for old, new in replacements:
    content = re.sub(old, new, content)

with open('src/pages/InventoryPage.tsx', 'w') as f:
    f.write(content)

print("Done")
