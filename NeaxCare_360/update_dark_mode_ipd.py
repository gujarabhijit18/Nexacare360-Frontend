import re

with open("src/pages/IpdAdmissionsPage.tsx", "r") as f:
    content = f.read()

# Make sure AppTheme is imported
if "import { AppTheme }" not in content:
    content = content.replace("import { ResponsiveLayout }", "import { AppTheme } from '@/theme/AppTheme';\nimport { ResponsiveLayout }")

# Replace common classes with their dark mode equivalents if not already there
replacements = {
    r'\bbg-white\b(?! dark:bg-)': 'bg-white dark:bg-neutral-900',
    r'\bborder-neutral-200\b(?! dark:border-)': 'border-neutral-200 dark:border-neutral-800',
    r'\bborder-neutral-100\b(?! dark:border-)': 'border-neutral-100 dark:border-neutral-800',
    r'\bbg-neutral-50\b(?! dark:bg-)': 'bg-neutral-50 dark:bg-neutral-800',
    r'\bbg-neutral-50/80\b(?! dark:bg-)': 'bg-neutral-50/80 dark:bg-neutral-800/80',
    r'\btext-neutral-900\b(?! dark:text-)': 'text-neutral-900 dark:text-neutral-100',
    r'\btext-neutral-800\b(?! dark:text-)': 'text-neutral-800 dark:text-neutral-200',
    r'\btext-neutral-700\b(?! dark:text-)': 'text-neutral-700 dark:text-neutral-300',
    r'\btext-neutral-600\b(?! dark:text-)': 'text-neutral-600 dark:text-neutral-400',
    r'\btext-neutral-500\b(?! dark:text-)': 'text-neutral-500 dark:text-neutral-400',
    r'\btext-neutral-400\b(?! dark:text-)': 'text-neutral-400 dark:text-neutral-500',
}

for pattern, replacement in replacements.items():
    content = re.sub(pattern, replacement, content)

content = content.replace("hover:bg-neutral-50 dark:bg-neutral-800", "hover:bg-neutral-50 dark:hover:bg-neutral-800")
content = content.replace("dark:text-neutral-400 dark:text-neutral-500", "dark:text-neutral-500")

with open("src/pages/IpdAdmissionsPage.tsx", "w") as f:
    f.write(content)

print("Done updating IpdAdmissionsPage")
