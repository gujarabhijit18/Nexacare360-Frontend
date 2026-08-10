const fs = require('fs');
const glob = require('glob');

const files = glob.sync('/home/abhi18/Desktop/NexacareGitHub/Nexacare360-Frontend/NeaxCare_360/src/**/*.tsx');

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let original = content;

  // Let's just make onPageSizeChange optional in Pagination.tsx first
  if (file.endsWith('Pagination.tsx')) {
    content = content.replace('onPageSizeChange: (size: number) => void;', 'onPageSizeChange?: (size: number) => void;');
  }

  // And make it so the dropdown is ALWAYS rendered, but if onPageSizeChange is missing, it does nothing
  // Actually, I already made the dropdown always render.
  
  if (content !== original) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated:', file);
  }
});
