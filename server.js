const express = require('express');
const fs = require('fs');
const path = require('path');
const { saveToTrash } = require('./trash');

const app = express();
app.use(express.json());
app.use(express.static('public'));

const dataDir = path.join(__dirname, 'data');
const requestsFile = path.join(dataDir, 'requests.json');

function readJsonArray(filePath) {
  if (!fs.existsSync(filePath)) {
    return [];
  }
  const raw = fs.readFileSync(filePath, 'utf8').trim();
  if (!raw) {
    return [];
  }
  return JSON.parse(raw);
}

function writeJsonArray(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

app.get('/api/requests', (req, res) => {
  try {
    const items = readJsonArray(requestsFile);
    res.json(items);
  } catch (err) {
    console.error('Ошибка чтения заявок:', err);
    res.status(500).json({ error: 'Не удалось прочитать заявки' });
  }
});

app.post('/api/requests', (req, res) => {
  try {
    const items = readJsonArray(requestsFile);
    const newItem = {
      id: Date.now().toString(),
      ...req.body,
      createdAt: new Date().toISOString()
    };
    items.push(newItem);
    writeJsonArray(requestsFile, items);
    res.status(201).json(newItem);
  } catch (err) {
    console.error('Ошибка создания заявки:', err);
    res.status(500).json({ error: 'Не удалось сохранить заявку' });
  }
});

app.delete('/api/requests/:id', (req, res) => {
  try {
    const { id } = req.params;
    const items = readJsonArray(requestsFile);
    const index = items.findIndex((item) => String(item.id) === String(id));

    if (index === -1) {
      return res.status(404).json({ error: 'Заявка не найдена' });
    }

    const [deletedItem] = items.splice(index, 1);
    saveToTrash(deletedItem);
    writeJsonArray(requestsFile, items);

    res.json({ deleted: deletedItem });
  } catch (err) {
    console.error('Ошибка удаления заявки:', err);
    res.status(500).json({ error: 'Не удалось удалить заявку' });
  }
});

app.get('/favicon.ico', (req, res) => {
  res.status(204).end();
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});