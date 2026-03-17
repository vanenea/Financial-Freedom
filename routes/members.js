const express = require('express');
const router = express.Router();
const { db } = require('../db/init');

router.get('/', (req, res) => {
  const sql = `SELECT * FROM members ORDER BY created_at DESC`;
  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error('获取成员列表失败:', err.message);
      return res.status(500).json({ error: '获取成员列表失败' });
    }
    res.json({ data: rows });
  });
});

router.post('/', (req, res) => {
  const { name } = req.body;
  
  if (!name || name.trim() === '') {
    return res.status(400).json({ error: '成员姓名不能为空' });
  }
  
  const sql = `INSERT INTO members (name) VALUES (?)`;
  db.run(sql, [name.trim()], function(err) {
    if (err) {
      console.error('添加成员失败:', err.message);
      return res.status(500).json({ error: '添加成员失败' });
    }
    res.json({ 
      message: '成员添加成功', 
      data: { id: this.lastID, name: name.trim() } 
    });
  });
});

router.delete('/:id', (req, res) => {
  const { id } = req.params;
  
  const sql = `DELETE FROM members WHERE id = ?`;
  db.run(sql, [id], function(err) {
    if (err) {
      console.error('删除成员失败:', err.message);
      return res.status(500).json({ error: '删除成员失败' });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: '成员不存在' });
    }
    
    res.json({ message: '成员删除成功' });
  });
});

module.exports = router;
