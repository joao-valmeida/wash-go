const fs = require('fs');
const path = require('path');

const replacements = {
  'DISPONIVEL': 'AVAILABLE',
  'RESERVADA': 'RESERVED',
  'EM_USO': 'IN_USE',
  'CONCLUIDA': 'COMPLETED',
  'MANUTENCAO': 'MAINTENANCE',
  'PENDENTE': 'PENDING',
  'CONFIRMADA': 'CONFIRMED',
  'ATIVA': 'ACTIVE',
  'CANCELADA': 'CANCELLED',
  'EXPIRADA': 'EXPIRED',
  'FALHA': 'FAILED'
};

function processDirectory(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      if (!fullPath.includes('node_modules') && !fullPath.includes('.git') && !fullPath.includes('dist')) {
        processDirectory(fullPath);
      }
    } else if (fullPath.endsWith('.ts') || fullPath.endsWith('.tsx') || fullPath.endsWith('.html')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      let originalContent = content;
      
      for (const [key, value] of Object.entries(replacements)) {
        const regex = new RegExp(`\\b${key}\\b`, 'g');
        content = content.replace(regex, value);
      }
      
      if (content !== originalContent) {
        fs.writeFileSync(fullPath, content, 'utf8');
        console.log(`Updated ${fullPath}`);
      }
    }
  }
}

processDirectory(path.join(__dirname, 'src'));
processDirectory(path.join(__dirname, 'web/src'));
