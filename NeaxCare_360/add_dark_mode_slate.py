import re

with open('src/pages/InventoryPage.tsx', 'r') as f:
    content = f.read()

replacements = [
    (r'\bbg-slate-50\b', r'bg-slate-50 dark:bg-white/5'),
    (r'\bbg-slate-100\b', r'bg-slate-100 dark:bg-white/10'),
    (r'\bbg-slate-800\b', r'bg-slate-800 dark:bg-white'),
    (r'\bbg-slate-900\b', r'bg-slate-900 dark:bg-white'),
    (r'\bborder-slate-200\b', r'border-slate-200 dark:border-white/10'),
    (r'\bborder-slate-100\b', r'border-slate-100 dark:border-white/5'),
    (r'\btext-slate-900\b', r'text-slate-900 dark:text-white'),
    (r'\btext-slate-800\b', r'text-slate-800 dark:text-white'),
    (r'\btext-slate-700\b', r'text-slate-700 dark:text-slate-200'),
    (r'\btext-slate-600\b', r'text-slate-600 dark:text-slate-300'),
    (r'\btext-slate-500\b', r'text-slate-500 dark:text-slate-400'),
    (r'\btext-slate-400\b', r'text-slate-400 dark:text-slate-500'),
    (r'\bhover:bg-slate-50\b', r'hover:bg-slate-50 hover:dark:bg-white/5'),
    (r'\bhover:bg-slate-100\b', r'hover:bg-slate-100 hover:dark:bg-white/10'),
    (r'\bdivide-slate-200\b', r'divide-slate-200 dark:divide-white/10'),
]

# Prevent double replacements if script is run multiple times
for old, new in replacements:
    content = content.replace(new, old)

# Now apply replacements
for old, new in replacements:
    content = re.sub(old, new, content)

with open('src/pages/InventoryPage.tsx', 'w') as f:
    f.write(content)

print("Done")
