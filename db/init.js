const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'family_assets.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('数据库连接失败:', err.message);
  } else {
    console.log('已连接到 SQLite 数据库');
  }
});

const createMembersTable = `
  CREATE TABLE IF NOT EXISTS members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  )
`;

const createAssetsTable = `
  CREATE TABLE IF NOT EXISTS assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    amount REAL NOT NULL,
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
  )
`;

function initDatabase() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run(createMembersTable, (err) => {
        if (err) {
          console.error('创建 members 表失败:', err.message);
          reject(err);
        } else {
          console.log('members 表已创建或已存在');
        }
      });

      db.run(createAssetsTable, (err) => {
        if (err) {
          console.error('创建 assets 表失败:', err.message);
          reject(err);
        } else {
          console.log('assets 表已创建或已存在');
          resolve();
        }
      });
    });
  });
}

module.exports = {
  db,
  initDatabase
};
