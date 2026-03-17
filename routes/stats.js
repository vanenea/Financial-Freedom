const express = require('express');
const router = express.Router();
const { db } = require('../db/init');

// 辅助函数：获取日期范围内的所有日期
function getDatesInRange(startDate, endDate) {
  const dates = [];
  const current = new Date(startDate);
  const end = new Date(endDate);
  
  while (current <= end) {
    dates.push(current.toISOString().split('T')[0]);
    current.setDate(current.getDate() + 1);
  }
  
  return dates;
}

// 辅助函数：填充缺失的日期（使用前向填充）
function fillMissingDates(records, allDates) {
  const result = [];
  let lastKnownValue = null;
  
  for (const date of allDates) {
    const record = records.find(r => r.date === date);
    if (record) {
      lastKnownValue = record.amount;
      result.push({ date, amount: record.amount });
    } else if (lastKnownValue !== null) {
      result.push({ date, amount: lastKnownValue });
    } else {
      result.push({ date, amount: 0 });
    }
  }
  
  return result;
}

// 获取成员资产趋势（只包含实际有资产记录的日期）
router.get('/member-trend', (req, res) => {
  const { start_date, end_date } = req.query;
  
  db.all(`SELECT id, name FROM members ORDER BY id`, [], (err, members) => {
    if (err) {
      console.error('获取成员失败:', err.message);
      return res.status(500).json({ error: '获取成员失败' });
    }
    
    if (members.length === 0) {
      return res.json({ data: { dates: [], members: [] } });
    }
    
    let dateRangeSql = `SELECT MIN(date) as min_date, MAX(date) as max_date FROM assets`;
    
    db.get(dateRangeSql, [], (err, rangeResult) => {
      if (err) {
        console.error('获取日期范围失败:', err.message);
        return res.status(500).json({ error: '获取日期范围失败' });
      }
      
      let startDate = start_date || rangeResult.min_date;
      let endDate = end_date || rangeResult.max_date;
      
      if (!startDate || !endDate) {
        const today = new Date();
        endDate = today.toISOString().split('T')[0];
        const lastMonth = new Date(today);
        lastMonth.setMonth(lastMonth.getMonth() - 1);
        startDate = lastMonth.toISOString().split('T')[0];
      }
      
      // 获取所有实际有资产记录的日期（去重排序）
      const sqlAllDates = `
        SELECT DISTINCT date 
        FROM assets 
        WHERE date >= ? AND date <= ? 
        ORDER BY date
      `;
      
      db.all(sqlAllDates, [startDate, endDate], (err, dateRows) => {
        if (err) {
          console.error('获取资产日期失败:', err.message);
          return res.status(500).json({ error: '获取资产日期失败' });
        }
        
        // 提取日期数组
        const allDates = dateRows.map(row => row.date);
        
        if (allDates.length === 0) {
          return res.json({ data: { dates: [], members: [] } });
        }
        
        const memberData = [];
        let processedCount = 0;
        
        members.forEach((member) => {
          const sql = `
            SELECT date, amount 
            FROM assets 
            WHERE member_id = ? AND date >= ? AND date <= ?
            ORDER BY date
          `;
          
          db.all(sql, [member.id, startDate, endDate], (err, records) => {
            processedCount++;
            
            if (err) {
              console.error(`获取成员 ${member.name} 资产失败:`, err.message);
            } else {
              // 对实际存在的日期进行前向填充，保持每个成员数据连续性
              const filledData = fillMissingDates(records, allDates);
              memberData.push({
                id: member.id,
                name: member.name,
                data: filledData
              });
            }
            
            if (processedCount === members.length) {
              res.json({
                data: {
                  dates: allDates,
                  members: memberData
                }
              });
            }
          });
        });
      });
    });
  });
});

// 获取家庭总资产趋势（只包含实际有资产记录的日期）
router.get('/family-total', (req, res) => {
  const { start_date, end_date } = req.query;
  
  let dateRangeSql = `SELECT MIN(date) as min_date, MAX(date) as max_date FROM assets`;
  
  db.get(dateRangeSql, [], (err, rangeResult) => {
    if (err) {
      console.error('获取日期范围失败:', err.message);
      return res.status(500).json({ error: '获取日期范围失败' });
    }
    
    let startDate = start_date || rangeResult.min_date;
    let endDate = end_date || rangeResult.max_date;
    
    if (!startDate || !endDate) {
      const today = new Date();
      endDate = today.toISOString().split('T')[0];
      const lastMonth = new Date(today);
      lastMonth.setMonth(lastMonth.getMonth() - 1);
      startDate = lastMonth.toISOString().split('T')[0];
    }
    
    // 获取所有实际有资产记录的日期（去重排序）
    const sqlAllDates = `
      SELECT DISTINCT date 
      FROM assets 
      WHERE date >= ? AND date <= ? 
      ORDER BY date
    `;
    
    db.all(sqlAllDates, [startDate, endDate], (err, dateRows) => {
      if (err) {
        console.error('获取资产日期失败:', err.message);
        return res.status(500).json({ error: '获取资产日期失败' });
      }
      
      const allDates = dateRows.map(row => row.date);
      
      db.all(`SELECT id FROM members`, [], (err, members) => {
        if (err) {
          console.error('获取成员失败:', err.message);
          return res.status(500).json({ error: '获取成员失败' });
        }
        
        if (members.length === 0 || allDates.length === 0) {
          return res.json({
            data: {
              dates: allDates,
              totals: []
            }
          });
        }
        
        const memberData = [];
        let processedCount = 0;
        
        members.forEach((member) => {
          const sql = `
            SELECT date, amount 
            FROM assets 
            WHERE member_id = ? AND date >= ? AND date <= ?
            ORDER BY date
          `;
          
          db.all(sql, [member.id, startDate, endDate], (err, records) => {
            processedCount++;
            
            if (err) {
              console.error(`获取成员 ${member.id} 资产失败:`, err.message);
            } else {
              const filledData = fillMissingDates(records, allDates);
              memberData.push(filledData);
            }
            
            if (processedCount === members.length) {
              const totals = allDates.map((date, index) => {
                let sum = 0;
                memberData.forEach(memberAssets => {
                  sum += memberAssets[index].amount;
                });
                return sum;
              });
              
              res.json({
                data: {
                  dates: allDates,
                  totals: totals
                }
              });
            }
          });
        });
      });
    });
  });
});

// 获取最新资产分布（用于饼图）
router.get('/latest-distribution', (req, res) => {
  const sql = `
    SELECT 
      m.id,
      m.name,
      COALESCE(latest.latest_amount, 0) as amount
    FROM members m
    LEFT JOIN (
      SELECT member_id, amount as latest_amount
      FROM assets a1
      WHERE date = (
        SELECT MAX(date) 
        FROM assets a2 
        WHERE a2.member_id = a1.member_id
      )
    ) latest ON m.id = latest.member_id
    ORDER BY m.id
  `;
  
  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error('获取最新资产分布失败:', err.message);
      return res.status(500).json({ error: '获取最新资产分布失败' });
    }
    
    const total = rows.reduce((sum, row) => sum + row.amount, 0);
    
    const distribution = rows.map(row => ({
      ...row,
      percentage: total > 0 ? ((row.amount / total) * 100).toFixed(2) : 0
    }));
    
    res.json({
      data: {
        total: total,
        distribution: distribution
      }
    });
  });
});

module.exports = router;
