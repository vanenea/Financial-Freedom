const express = require('express');
const router = express.Router();
const { db } = require('../db/init');

router.get('/', (req, res) => {
  const { member_id } = req.query;
  let sql = `
    SELECT a.*, m.name as member_name 
    FROM assets a 
    JOIN members m ON a.member_id = m.id 
  `;
  const params = [];
  
  if (member_id) {
    sql += ` WHERE a.member_id = ?`;
    params.push(member_id);
  }
  
  sql += ` ORDER BY a.date DESC, a.created_at DESC`;
  
  db.all(sql, params, (err, rows) => {
    if (err) {
      console.error('获取资产记录失败:', err.message);
      return res.status(500).json({ error: '获取资产记录失败' });
    }
    res.json({ data: rows });
  });
});

router.post('/', (req, res) => {
  const { member_id, date, amount } = req.body;
  
  if (!member_id) {
    return res.status(400).json({ error: '请选择成员' });
  }
  if (!date) {
    return res.status(400).json({ error: '请选择日期' });
  }
  if (amount === undefined || amount === null || isNaN(amount)) {
    return res.status(400).json({ error: '请输入有效的金额' });
  }
  
  db.get(`SELECT id FROM members WHERE id = ?`, [member_id], (err, row) => {
    if (err) {
      console.error('检查成员失败:', err.message);
      return res.status(500).json({ error: '服务器错误' });
    }
    if (!row) {
      return res.status(404).json({ error: '成员不存在' });
    }
    
    const sql = `INSERT INTO assets (member_id, date, amount) VALUES (?, ?, ?)`;
    db.run(sql, [member_id, date, parseFloat(amount)], function(err) {
      if (err) {
        console.error('添加资产记录失败:', err.message);
        return res.status(500).json({ error: '添加资产记录失败' });
      }
      res.json({ 
        message: '资产记录添加成功', 
        data: { 
          id: this.lastID, 
          member_id, 
          date, 
          amount: parseFloat(amount) 
        } 
      });
    });
  });
});

router.delete('/:id', (req, res) => {
  const { id } = req.params;
  
  const sql = `DELETE FROM assets WHERE id = ?`;
  db.run(sql, [id], function(err) {
    if (err) {
      console.error('删除资产记录失败:', err.message);
      return res.status(500).json({ error: '删除资产记录失败' });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: '资产记录不存在' });
    }
    
    res.json({ message: '资产记录删除成功' });
  });
});

module.exports = router;
