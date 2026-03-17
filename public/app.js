const API_BASE = '/api';

let assetTrendChart = null;
let distributionChart = null;

const CHART_COLORS = [
  '#4a90d9',
  '#5cb85c',
  '#f0ad4e',
  '#d9534f',
  '#5bc0de',
  '#9b59b6',
  '#1abc9c'
];

// 添加垂直准线插件 - 鼠标悬浮/触摸显示竖直辅助虚线
const verticalLinePlugin = {
  id: 'verticalLine',
  defaults: {
    color: 'rgba(0, 0, 0, 0.3)',
    width: 1
  },
  beforeInit: function(chart) {
    chart.verticalLine = {
      draw: false,
      x: 0
    };
  },
  afterEvent: function(chart, args) {
    const { mode } = chart.options.interaction;
    if (mode !== 'index') return;
    
    // 对于所有事件类型，只有当指针在图表区域内时才显示
    // 鼠标离开或触摸结束时，args.inChartArea 已经是 false
    chart.verticalLine.draw = args.inChartArea;
    if (args.inChartArea) {
      chart.verticalLine.x = args.event.x;
    }
    chart.draw();
  },
  beforeDatasetsDraw: function(chart) {
    if (!chart.verticalLine.draw) return;
    
    const ctx = chart.ctx;
    const yAxis = chart.scales.y;
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = chart.options.plugins.verticalLine.color;
    ctx.lineWidth = chart.options.plugins.verticalLine.width;
    ctx.setLineDash([5, 5]);
    ctx.moveTo(chart.verticalLine.x, yAxis.top);
    ctx.lineTo(chart.verticalLine.x, yAxis.bottom);
    ctx.stroke();
    ctx.restore();
  }
};

// 注册插件
Chart.register(verticalLinePlugin);

// 数据降采样：当数据点过多时减少显示点数，保留关键拐点
function downsampleData(dates, memberData, maxPoints = 50) {
  if (dates.length <= maxPoints) {
    return { dates: dates, data: memberData };
  }

  const ratio = Math.ceil(dates.length / maxPoints);
  const sampledDates = [];
  const sampledData = [];

  // 始终包含第一个点和最后一个点
  sampledDates.push(dates[0]);
  sampledData.push(memberData[0]);

  // 中间按照比率采样
  for (let i = ratio; i < dates.length - ratio; i += ratio) {
    // 在区间内找极值点更能代表趋势变化
    let start = i - ratio / 2;
    let end = i + ratio / 2;
    if (start < 1) start = 1;
    if (end > dates.length - 1) end = dates.length - 1;

    let maxDiffIdx = i;
    let maxDiff = 0;
    const baseValue = memberData[Math.floor(start)];
    for (let j = start; j < end; j++) {
      const diff = Math.abs(memberData[j] - baseValue);
      if (diff > maxDiff) {
        maxDiff = diff;
        maxDiffIdx = j;
      }
    }
    sampledDates.push(dates[Math.floor(maxDiffIdx)]);
    sampledData.push(memberData[Math.floor(maxDiffIdx)]);
  }

  // 添加最后一个点
  if (dates.length > 1) {
    sampledDates.push(dates[dates.length - 1]);
    sampledData.push(memberData[memberData.length - 1]);
  }

  return { dates: sampledDates, data: sampledData };
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY'
  }).format(amount);
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('zh-CN');
}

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

async function fetchAssets() {
  try {
    const response = await fetch(`${API_BASE}/assets`);
    const result = await response.json();
    return result.data || [];
  } catch (error) {
    console.error('获取资产记录失败:', error);
    return [];
  }
}

async function loadMemberSelect() {
  const members = await fetchMembers();
  const select = document.getElementById('assetMember');
  select.innerHTML = '<option value="">请选择成员</option>';
  members.forEach(member => {
    const option = document.createElement('option');
    option.value = member.id;
    option.textContent = member.name;
    select.appendChild(option);
  });
}

async function renderMemberList() {
  const members = await fetchMembers();
  const tbody = document.getElementById('memberList');
  
  if (members.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="3" class="empty-state">
          <div class="empty-state-icon">👤</div>
          <p>暂无成员</p>
        </td>
      </tr>
    `;
    return;
  }
  
  tbody.innerHTML = members.map(member => `
    <tr>
      <td>${member.name}</td>
      <td>${formatDate(member.created_at)}</td>
      <td>
        <button class="btn btn-danger" onclick="deleteMember(${member.id})">删除</button>
      </td>
    </tr>
  `).join('');
}

async function renderAssetList() {
  const assets = await fetchAssets();
  const tbody = document.getElementById('assetList');
  
  if (assets.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" class="empty-state">
          <div class="empty-state-icon">💰</div>
          <p>暂无资产记录</p>
        </td>
      </tr>
    `;
    return;
  }
  
  tbody.innerHTML = assets.map(asset => `
    <tr>
      <td>${asset.member_name}</td>
      <td>${formatDate(asset.date)}</td>
      <td class="amount">${formatCurrency(asset.amount)}</td>
      <td>
        <button class="btn btn-danger" onclick="deleteAsset(${asset.id})">删除</button>
      </td>
    </tr>
  `).join('');
}

async function renderAssetTrendChart() {
  try {
    const [memberResponse, totalResponse] = await Promise.all([
      fetch(`${API_BASE}/stats/member-trend`),
      fetch(`${API_BASE}/stats/family-total`)
    ]);
    
    const memberData = await memberResponse.json();
    const totalData = await totalResponse.json();
    
    if (!memberData.data || !memberData.data.members || memberData.data.members.length === 0) {
      if (assetTrendChart) {
        assetTrendChart.destroy();
        assetTrendChart = null;
      }
      return;
    }

    const ctx = document.getElementById('assetTrendChart').getContext('2d');
    
    if (assetTrendChart) {
      assetTrendChart.destroy();
    }

    // 根据屏幕宽度自适应调整最大点数
    const maxPoints = window.innerWidth < 768 ? 30 : 50;
    
    // 对数据进行降采样
    const sampled = downsampleData(memberData.data.dates, [], maxPoints);
    const sampledDates = sampled.dates;
    
    const datasets = memberData.data.members.map((member, index) => {
      const memberAmounts = member.data.map(d => d.amount);
      const sampledMember = downsampleData(memberData.data.dates, memberAmounts, maxPoints);
      
      return {
        label: member.name,
        data: sampledMember.data,
        borderColor: CHART_COLORS[index % CHART_COLORS.length],
        backgroundColor: CHART_COLORS[index % CHART_COLORS.length] + '20',
        fill: false,
        tension: 0.3,
        borderWidth: 2
      };
    });
    
    if (totalData.data && totalData.data.totals) {
      const sampledTotal = downsampleData(memberData.data.dates, totalData.data.totals, maxPoints);
      datasets.push({
        label: '家庭总资产',
        data: sampledTotal.data,
        borderColor: '#2c3e50',
        backgroundColor: 'rgba(44, 62, 80, 0.1)',
        fill: true,
        tension: 0.3,
        borderWidth: 3,
        borderDash: [5, 5]
      });
    }
    
    // 计算X轴显示密度，移动端更稀疏
    const tickCount = Math.min(sampledDates.length, window.innerWidth < 480 ? 6 : window.innerWidth < 768 ? 8 : 12);
    const step = Math.ceil(sampledDates.length / tickCount);
    
    assetTrendChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: sampledDates,
        datasets: datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          verticalLine: {
            color: 'rgba(0, 0, 0, 0.3)',
            width: 1
          },
          legend: {
            position: 'top',
            onClick: function(e, legendItem) {
              // 支持点击图例显示/隐藏对应线条
              const index = legendItem.datasetIndex;
              const ci = this.chart;
              const meta = ci.getDatasetMeta(index);
              
              meta.hidden = meta.hidden === null ? !ci.data.datasets[index].hidden : !meta.hidden;
              ci.data.datasets[index].hidden = meta.hidden;
              ci.update();
            },
            labels: {
              padding: 15,
              font: {
                size: window.innerWidth < 480 ? 10 : 12
              },
              usePointStyle: true
            }
          },
          tooltip: {
            callbacks: {
              label: function(context) {
                return context.dataset.label + ': ' + formatCurrency(context.raw);
              }
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: function(value) {
                // 金额用K/M单位表示，节省空间
                if (value >= 1000000) {
                  return '¥' + (value / 1000000).toFixed(1) + 'M';
                } else if (value >= 1000) {
                  return '¥' + (value / 1000).toFixed(1) + 'K';
                }
                return '¥' + value;
              },
              font: {
                size: window.innerWidth < 480 ? 10 : 11
              },
              maxTicksLimit: window.innerWidth < 480 ? 6 : 8
            },
            title: {
              display: false
            }
          },
          x: {
            ticks: {
              callback: function(value, index) {
                // 只显示部分日期标签，避免重叠
                return index % step === 0 ? formatDate(sampledDates[value]) : '';
              },
              font: {
                size: window.innerWidth < 480 ? 10 : 11
              },
              maxRotation: window.innerWidth < 480 ? 45 : 0
            },
            title: {
              display: true,
              text: '日期',
              font: {
                size: window.innerWidth < 480 ? 11 : 12
              }
            }
          }
        }
      }
    });
    
    // 移动端触摸结束后隐藏tooltip
    const canvas = ctx.canvas;
    const hideTooltip = function() {
      if (assetTrendChart) {
        const tooltip = assetTrendChart.tooltip;
        if (tooltip) {
          tooltip.opacity = 0;
          assetTrendChart.draw();
        }
      }
    };
    
    canvas.addEventListener('touchend', hideTooltip);
    canvas.addEventListener('touchcancel', hideTooltip);
  } catch (error) {
    console.error('渲染资产趋势图表失败:', error);
  }
}

async function renderDistributionChart() {
  try {
    const response = await fetch(`${API_BASE}/stats/latest-distribution`);
    const result = await response.json();
    const data = result.data;
    
    if (!data || !data.distribution || data.distribution.length === 0) {
      if (distributionChart) {
        distributionChart.destroy();
        distributionChart = null;
      }
      return;
    }
    
    const ctx = document.getElementById('distributionChart').getContext('2d');
    
    if (distributionChart) {
      distributionChart.destroy();
    }
    
    const labels = data.distribution.map(d => `${d.name} (${d.percentage}%)`);
    const values = data.distribution.map(d => d.amount);
    const colors = data.distribution.map((_, index) => CHART_COLORS[index % CHART_COLORS.length]);
    
    distributionChart = new Chart(ctx, {
      type: 'pie',
      data: {
        labels: labels,
        datasets: [{
          data: values,
          backgroundColor: colors,
          borderWidth: 2,
          borderColor: '#fff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'right',
            labels: {
              boxWidth: 15,
              padding: 10,
              font: {
                size: 11
              }
            }
          },
          tooltip: {
            callbacks: {
              label: function(context) {
                const label = context.label.split('(')[0];
                return label + ': ' + formatCurrency(context.raw);
              }
            }
          }
        }
      }
    });
  } catch (error) {
    console.error('渲染资产分布图表失败:', error);
  }
}

async function refreshAll() {
  await loadMemberSelect();
  await renderMemberList();
  await renderAssetList();
}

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
      nameInput.value = '';
      await refreshAll();
      alert('成员添加成功');
    } else {
      alert(result.error || '添加失败');
    }
  } catch (error) {
    console.error('添加成员失败:', error);
    alert('添加成员失败，请重试');
  }
}

async function handleAddAsset(e) {
  e.preventDefault();
  
  const memberId = document.getElementById('assetMember').value;
  const date = document.getElementById('assetDate').value;
  const amount = parseFloat(document.getElementById('assetAmount').value);
  
  if (!memberId) {
    alert('请选择成员');
    return;
  }
  if (!date) {
    alert('请选择日期');
    return;
  }
  if (isNaN(amount) || amount < 0) {
    alert('请输入有效的金额');
    return;
  }
  
  try {
    const response = await fetch(`${API_BASE}/assets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ member_id: memberId, date, amount })
    });
    
    const result = await response.json();
    
    if (response.ok) {
      document.getElementById('assetForm').reset();
      document.getElementById('assetDate').valueAsDate = new Date();
      await refreshAll();
      alert('资产记录添加成功');
    } else {
      alert(result.error || '添加失败');
    }
  } catch (error) {
    console.error('添加资产记录失败:', error);
    alert('添加资产记录失败，请重试');
  }
}

async function deleteMember(id) {
  if (!confirm('确定要删除该成员吗？这将同时删除该成员的所有资产记录。')) {
    return;
  }
  
  try {
    const response = await fetch(`${API_BASE}/members/${id}`, {
      method: 'DELETE'
    });
    
    const result = await response.json();
    
    if (response.ok) {
      await refreshAll();
      alert('成员删除成功');
    } else {
      alert(result.error || '删除失败');
    }
  } catch (error) {
    console.error('删除成员失败:', error);
    alert('删除成员失败，请重试');
  }
}

async function deleteAsset(id) {
  if (!confirm('确定要删除该资产记录吗？')) {
    return;
  }
  
  try {
    const response = await fetch(`${API_BASE}/assets/${id}`, {
      method: 'DELETE'
    });
    
    const result = await response.json();
    
    if (response.ok) {
      await refreshAll();
      alert('资产记录删除成功');
    } else {
      alert(result.error || '删除失败');
    }
  } catch (error) {
    console.error('删除资产记录失败:', error);
    alert('删除资产记录失败，请重试');
  }
}

function switchTab(tabName) {
  const tabs = document.querySelectorAll('.tab-content');
  const buttons = document.querySelectorAll('.tab-btn');
  
  tabs.forEach(tab => {
    tab.classList.remove('active');
  });
  
  buttons.forEach(btn => {
    btn.classList.remove('active');
  });
  
  document.getElementById(`tab-${tabName}`).classList.add('active');
  document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
  
  if (tabName === 'trend') {
    renderAssetTrendChart();
  } else if (tabName === 'distribution') {
    renderDistributionChart();
  }
  
  // 移动端切换tab后关闭菜单
  if (window.innerWidth < 768) {
    document.getElementById('tabNav').classList.remove('open');
    document.getElementById('tabHamburger').classList.remove('active');
  }
}

// 汉堡菜单切换
function initHamburgerMenu() {
  const hamburger = document.getElementById('tabHamburger');
  const nav = document.getElementById('tabNav');
  
  if (!hamburger || !nav) return;
  
  hamburger.addEventListener('click', function() {
    nav.classList.toggle('open');
    hamburger.classList.toggle('active');
  });
  
  // 点击tab后关闭菜单（移动端）
  nav.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      if (window.innerWidth < 768) {
        nav.classList.remove('open');
        hamburger.classList.remove('active');
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('memberForm').addEventListener('submit', handleAddMember);
  document.getElementById('assetForm').addEventListener('submit', handleAddAsset);
  
  document.getElementById('assetDate').valueAsDate = new Date();
  
  refreshAll();
  
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.tab);
    });
  });
  
  initHamburgerMenu();
  
  switchTab('trend');
});
