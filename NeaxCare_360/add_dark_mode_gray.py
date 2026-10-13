import re

with open('src/pages/InventoryPage.tsx', 'r') as f:
    content = f.read()

replacements = [
    (r'\bbg-gray-50\b', r'bg-gray-50 dark:bg-white/5'),
    (r'\bbg-gray-100\b', r'bg-gray-100 dark:bg-white/10'),
    (r'\bbg-gray-800\b', r'bg-gray-800 dark:bg-white'),
    (r'\bbg-gray-900\b', r'bg-gray-900 dark:bg-white'),
    (r'\bborder-gray-200\b', r'border-gray-200 dark:border-white/10'),
    (r'\bborder-gray-100\b', r'border-gray-100 dark:border-white/5'),
    (r'\btext-gray-900\b', r'text-gray-900 dark:text-white'),
    (r'\btext-gray-800\b', r'text-gray-800 dark:text-white'),
    (r'\btext-gray-700\b', r'text-gray-700 dark:text-gray-200'),
    (r'\btext-gray-600\b', r'text-gray-600 dark:text-gray-300'),
    (r'\btext-gray-500\b', r'text-gray-500 dark:text-gray-400'),
    (r'\btext-gray-400\b', r'text-gray-400 dark:text-gray-500'),
    (r'\bhover:bg-gray-50\b', r'hover:bg-gray-50 hover:dark:bg-white/5'),
    (r'\bhover:bg-gray-100\b', r'hover:bg-gray-100 hover:dark:bg-white/10'),
    (r'\bdivide-gray-200\b', r'divide-gray-200 dark:divide-white/10'),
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
