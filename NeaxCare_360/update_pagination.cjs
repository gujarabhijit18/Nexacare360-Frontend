const fs = require('fs');
const path = require('path');
const glob = require('glob');

const files = glob.sync('/home/abhi18/Desktop/NexacareGitHub/Nexacare360-Frontend/NeaxCare_360/src/**/*.tsx');

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let original = content;

  // We need to look at each Pagination tag
  const paginationRegex = /<Pagination([^>]*?onPageChange={([^}]+)}[^>]*?)>/g;

  content = content.replace(paginationRegex, (match, p1, p2) => {
    if (match.includes('onPageSizeChange')) return match;

    let newProp = '';
    
    if (p2.includes('setPagination')) {
      newProp = `\n          onPageSizeChange={(size) => setPagination(p => ({ ...p, size, page: 1 }))}`;
    } else if (p2.includes('setPage')) {
      if (original.includes('const [pageSize, setPageSize]')) {
        newProp = `\n          onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}`;
      } else if (original.includes('const [limit, setLimit]')) {
        newProp = `\n          onPageSizeChange={(size) => { setLimit(size); setPage(1); }}`;
      } else {
        console.warn('Manual review needed for (setPage):', file);
      }
    } else if (p2.includes('setCurrentPage')) {
      if (original.includes('const [pageSize, setPageSize]')) {
        newProp = `\n          onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }}`;
      } else if (original.includes('const [itemsPerPage, setItemsPerPage]')) {
        newProp = `\n          onPageSizeChange={(size) => { setItemsPerPage(size); setCurrentPage(1); }}`;
      } else {
        console.warn('Manual review needed for (setCurrentPage):', file);
      }
    } else {
       console.warn('Unknown onPageChange handler in:', file, p2);
    }
    
    if (newProp) {
      // Find the closing bracket and insert newProp before it
      return match.replace(/\s*\/?>(?!\s*<)/, newProp + '\n        />');
    }
    
    return match;
  });

  if (content !== original) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated:', file);
  }
});
