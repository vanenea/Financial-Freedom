# 家庭资产管理系统

一个用于记录和可视化家庭成员资产随时间变化的 Web 应用。

## 功能特性

- 成员管理：添加、删除家庭成员
- 资产记录：为每个成员记录不同时间点的资产
- 数据平滑：自动使用前向填充处理缺失数据
- 图表可视化：
  - 成员资产趋势折线图
  - 家庭总资产趋势折线图
  - 资产占比饼图
- 响应式设计：支持 PC 端和移动端

## 技术栈

- 后端：Node.js + Express
- 前端：HTML + CSS + JavaScript
- 图表：Chart.js
- 数据库：SQLite3

## 安装和运行

### 1. 克隆项目

```bash
cd family-asset-manager
```

### 2. 安装依赖

```bash
npm install
```

### 3. 启动服务器

```bash
npm start
```

或使用开发模式：

```bash
npm run dev
```

### 4. 访问应用

打开浏览器访问：http://localhost:3000

## 项目结构

```
family-asset-manager/
├── db/
│   └── init.js          # 数据库初始化和连接
├── public/
│   ├── index.html       # 主页面
│   ├── styles.css       # 样式文件
│   └── app.js           # 前端 JavaScript
├── routes/
│   ├── members.js       # 成员相关 API
│   ├── assets.js        # 资产相关 API
│   └── stats.js         # 统计数据 API
├── server.js            # 服务器入口
├── package.json         # 项目配置
└── README.md            # 说明文档
```

## API 接口

### 成员管理

- `GET /api/members` - 获取所有成员
- `POST /api/members` - 添加成员
- `DELETE /api/members/:id` - 删除成员

### 资产管理

- `GET /api/assets` - 获取所有资产记录
- `POST /api/assets` - 添加资产记录
- `DELETE /api/assets/:id` - 删除资产记录

### 统计数据

- `GET /api/stats/member-trend` - 成员资产趋势（含平滑处理）
- `GET /api/stats/family-total` - 家庭总资产趋势
- `GET /api/stats/latest-distribution` - 最新资产占比

## 数据平滑逻辑

为了保证图表连续性，系统实现了数据平滑处理：

- 如果某个日期没有资产记录，不会将其视为 0
- 而是使用 **最近一次已记录的资产** 进行填充
- 这样可以避免总资产出现突然归零的情况

## 浏览器兼容性

- Chrome 60+
- Firefox 60+
- Safari 12+
- Edge 79+

## 许可证

MIT License
