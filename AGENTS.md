# AGENTS.md - Financial Freedom (家庭资产管理系统)

> Agentic coding guidelines for this repository. Read this file before making changes.

## Project Overview

A family asset management web application for tracking and visualizing family members' assets over time.

- **Type**: Node.js + Express + SQLite3 web application
- **Stack**: Backend (Express), Frontend (vanilla HTML/CSS/JS), Database (SQLite3), Charts (Chart.js)
- **Language**: JavaScript (CommonJS, no TypeScript)
- **Target**: Chinese-speaking users

---

## 1. Build / Run Commands

### Start Server

```bash
# Start in production mode
npm start

# Start in development mode (same as start)
npm run dev
```

### Access

- Local: http://localhost:3000
- Network: http://<your-ip>:3000

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| PORT | 3000 | Server port |
| HOST | 0.0.0.0 | Server bind address |

Example:
```bash
PORT=8080 HOST=0.0.0.0 npm start
```

### Testing

No test framework is currently configured. Manual testing via browser.

---

## 2. Code Style Guidelines

### 2.1 General Principles

- Keep code simple and readable
- Follow existing patterns in the codebase
- Use Chinese for user-facing messages (error messages, UI labels)
- Use Chinese comments for business logic, English for technical notes

### 2.2 JavaScript Style

**Indentation**: 2 spaces (no tabs)

**Line Length**: Max 100 characters recommended

**Variable Naming**: camelCase
```javascript
// Good
const memberName = '张三';
const assetList = [];

// Avoid
const member_name = '张三';
```

**Constant Naming**: UPPER_SNAKE_CASE for config/constants
```javascript
const API_BASE = '/api';
const CHART_COLORS = ['#4a90d9', '#5cb85c'];
```

**Function Naming**: camelCase, verb prefix for actions
```javascript
function formatCurrency(amount) { }
async function fetchMembers() { }
function handleAddMember(e) { }
```

### 2.3 Import / Require (CommonJS)

```javascript
// Core Node modules
const express = require('express');
const path = require('path');

// External packages
const cors = require('cors');

// Internal modules (relative path)
const { initDatabase } = require('./db/init');
const memberRoutes = require('./routes/members');
```

### 2.4 Module Structure

**Server Entry (server.js)**
- Import dependencies
- Configure middleware (cors, json, static files)
- Mount routes
- Define error handler
- Start async server

**Route Files (routes/*.js)**
- Create Express router
- Define RESTful endpoints
- Handle database queries with callbacks
- Return JSON responses

**Database (db/init.js)**
- Initialize SQLite connection
- Create tables on startup
- Export db instance and init function

### 2.5 Database Patterns

Use SQLite3 callbacks (NOT async/await):

```javascript
// Query all rows
db.all(sql, params, (err, rows) => {
  if (err) {
    console.error('Error message:', err.message);
    return res.status(500).json({ error: 'User-facing error' });
  }
  res.json({ data: rows });
});

// Query single row
db.get(sql, params, (err, row) => { });

// Run insert/update/delete
db.run(sql, params, function(err) {
  if (err) { /* handle error */ }
  const newId = this.lastID;
  const changes = this.changes;
});
```

### 2.6 API Response Format

Always return JSON with this structure:

```javascript
// Success with data
res.json({ data: <payload> });

// Success with message
res.json({ message: '操作成功', data: <optional> });

// Error
res.status(500).json({ error: '错误描述' });
res.status(400).json({ error: '输入验证失败' });
res.status(404).json({ error: '资源不存在' });
```

### 2.7 Error Handling

**Backend Routes**
```javascript
router.get('/', (req, res) => {
  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error('获取数据失败:', err.message);
      return res.status(500).json({ error: '获取数据失败' });
    }
    res.json({ data: rows });
  });
});
```

**Global Error Handler (server.js)**
```javascript
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: '服务器内部错误' });
});
```

### 2.8 Frontend Patterns

**API Calls**
```javascript
async function fetchMembers() {
  try {
    const response = await fetch(`${API_BASE}/members`);
    const result = await response.json();
    return result.data || [];
  } catch (error) {
    console.error('获取成员列表失败:', error);
    return [];
  }
}
```

**Form Handling**
```javascript
async function handleAddMember(e) {
  e.preventDefault();
  
  const nameInput = document.getElementById('memberName');
  const name = nameInput.value.trim();
  
  if (!name) {
    alert('请输入成员姓名');
    return;
  }
  
  try {
    const response = await fetch(`${API_BASE}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name })
    });
    
    const result = await response.json();
    
    if (response.ok) {
      // Success handling
    } else {
      alert(result.error || '添加失败');
    }
  } catch (error) {
    alert('添加失败，请重试');
  }
}
```

### 2.9 SQL Conventions

- Use uppercase for SQL keywords
- Use lowercase for table/column names
- Use parameterized queries (?, NOT string interpolation)
- Use `ORDER BY` for predictable results
- Use proper JOINs instead of multiple queries when possible

```javascript
// Good
const sql = `SELECT a.*, m.name as member_name 
  FROM assets a 
  JOIN members m ON a.member_id = m.id 
  WHERE a.member_id = ?
  ORDER BY a.date DESC`;

// Bad (SQL injection risk)
const sql = `SELECT * FROM assets WHERE member_id = ${member_id}`;
```

### 2.10 Naming Conventions

| Type | Convention | Example |
|------|------------|---------|
| Database table | snake_case | `members`, `assets` |
| Database column | snake_case | `member_id`, `created_at` |
| JavaScript variable | camelCase | `memberId`, `assetList` |
| JavaScript function | camelCase, verb | `fetchMembers()`, `handleAddAsset()` |
| HTML element id | camelCase | `memberName`, `assetDate` |
| CSS class | kebab-case | `btn-danger`, `empty-state` |

---

## 3. Project Structure

```
Financial-Freedom/
├── server.js           # Express server entry point
├── package.json        # Project config (no devDependencies)
├── db/
│   └── init.js         # Database initialization
├── routes/
│   ├── members.js      # Member CRUD API
│   ├── assets.js       # Asset CRUD API
│   └── stats.js        # Statistics/charts API
├── public/
│   ├── index.html      # Main HTML page
│   ├── styles.css      # Application styles
│   └── app.js          # Frontend JavaScript
└── README.md           # Project documentation
```

---

## 4. API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/members` | Get all members |
| POST | `/api/members` | Add new member |
| DELETE | `/api/members/:id` | Delete member |
| GET | `/api/assets` | Get all assets (optional: ?member_id=1) |
| POST | `/api/assets` | Add asset record |
| DELETE | `/api/assets/:id` | Delete asset |
| GET | `/api/stats/member-trend` | Member asset trends |
| GET | `/api/stats/family-total` | Family total assets |
| GET | `/api/stats/latest-distribution` | Latest asset distribution |

---

## 5. Important Notes

### Data Smoothing

The system uses **forward fill** for missing dates - if no asset record exists for a date, the most recent known value is used. This prevents charts from showing sudden drops to zero.

### Database Foreign Keys

The `assets` table has `ON DELETE CASCADE` - deleting a member automatically deletes all their asset records.

### Mobile Hotspot Access

If running in WSL and accessing via mobile hotspot, consider running the server directly in Windows or configuring port forwarding. See the earlier troubleshooting notes.

---

## 6. Adding New Features

1. Create route in `routes/` following existing patterns
2. Mount route in `server.js`
3. Add frontend interaction in `public/app.js`
4. Test both success and error cases manually

---

Last updated: 2026-03-17