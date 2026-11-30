const fs = require('fs');
const path = require('path');

const deletedFile = path.join(__dirname, 'data', 'deleted-requests.json');

function saveToTrash(item) {
  let archive = [];

  if (fs.existsSync(deletedFile)) {
    const raw = fs.readFileSync(deletedFile, 'utf8').trim();
    if (raw) {
      archive = JSON.parse(raw);
    }
  }

  archive.push({
    ...item,
    deletedAt: new Date().toISOString()
  });

  fs.mkdirSync(path.dirname(deletedFile), { recursive: true });
  fs.writeFileSync(deletedFile, JSON.stringify(archive, null, 2), 'utf8');
}

module.exports = { saveToTrash };
