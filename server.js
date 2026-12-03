const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));

const dataDir = path.join(__dirname, 'data');
const requestsFile = path.join(dataDir, 'reguests.json');
const deletedFile = path.join(dataDir, 'deleted-reguests.json');

// Автоматически создаём папку data и оба файла, если их нет
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
if (!fs.existsSync(requestsFile)) {
  fs.writeFileSync(requestsFile, '[]', 'utf8');
}
if (!fs.existsSync(deletedFile)) {
  fs.writeFileSync(deletedFile, '[]', 'utf8');
}

function readList(filePath) {
  const text = fs.readFileSync(filePath, 'utf8').trim();
  return text ? JSON.parse(text) : [];
}

function saveList(filePath, list) {
  fs.writeFileSync(filePath, JSON.stringify(list, null, 2), 'utf8');
}

app.get('/api/requests', (req, res) => {
  res.json(readList(requestsFile));
});

app.post('/api/requests', (req, res) => {
  const list = readList(requestsFile);
  const item = { id: Date.now(), ...req.body };
  list.push(item);
  saveList(requestsFile, list);
  res.status(201).json(item);
});

app.delete('/api/requests/:id', (req, res) => {
  const list = readList(requestsFile);
  const deleted = readList(deletedFile);
  const target = list.find((x) => String(x.id) === String(req.params.id));

  if (!target) {
    return res.status(404).json({ error: 'Не найдено' });
  }

  saveList(requestsFile, list.filter((x) => String(x.id) !== String(req.params.id)));
  deleted.push(target);
  saveList(deletedFile, deleted);

  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
});
