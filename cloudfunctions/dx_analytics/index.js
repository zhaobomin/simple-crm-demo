const { request } = require('./pg');

const pad2 = (value) => String(value).padStart(2, '0');

/**
 * 数据分析云函数
 * 提供各种统计数据用于可视化展示
 */
exports.main = async (event, context) => {
  const { action, data = {} } = event;

  try {
    switch (action) {
      case 'getCustomerGrowthTrend':
        return await getCustomerGrowthTrend(data);
      case 'getIndustryDistribution':
        return await getIndustryDistribution(data);
      case 'getInteractionStats':
        return await getInteractionStats(data);
      case 'getFollowUpStatusDistribution':
        return await getFollowUpStatusDistribution(data);
      case 'getDashboardOverview':
        return await getDashboardOverview(data);
      default:
        return {
          success: false,
          error: '不支持的操作类型'
        };
    }
  } catch (error) {
    console.error('数据分析云函数执行错误:', error);
    return {
      success: false,
      error: error.message || '服务器内部错误'
    };
  }
};

/**
 * 获取客户增长趋势
 */
async function getCustomerGrowthTrend(data) {
  const { period = 'month', limit = 12 } = data;
  const labels = [];
  const values = [];

  if (period === 'month') {
    const now = new Date();
    const windowStart = new Date(now.getFullYear(), now.getMonth() - (limit - 1), 1);
    const startKey = `${windowStart.getFullYear()}-${pad2(windowStart.getMonth() + 1)}`;

    // 视图已经按月分桶，这里只把缺失的月份补成持平，画出累计曲线
    const { rows } = await request('GET', 'dx_v_customer_growth', {
      query: { select: 'label,value', label: `gte.${startKey}` }
    });
    const countByMonth = new Map(rows.map((row) => [row.label, Number(row.value)]));

    let cumulativeCount = 0;
    for (let i = limit - 1; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      labels.push(`${date.getFullYear()}年${date.getMonth() + 1}月`);
      cumulativeCount += countByMonth.get(
        `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`
      ) || 0;
      values.push(cumulativeCount);
    }
  }

  return {
    success: true,
    data: {
      labels,
      datasets: [{
        label: '累计客户数量',
        data: values,
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        tension: 0.4,
        fill: true
      }]
    }
  };
}

/**
 * 获取行业分布
 */
async function getIndustryDistribution() {
  const { rows } = await request('GET', 'dx_v_industry', {
    query: { select: 'label,value', order: 'value.desc,label.asc' }
  });

  const labels = rows.map((row) => row.label);
  const dataValues = rows.map((row) => Number(row.value));

  const colors = [
    'rgba(59, 130, 246, 0.8)',   // 蓝色
    'rgba(16, 185, 129, 0.8)',   // 绿色
    'rgba(245, 158, 11, 0.8)',   // 黄色
    'rgba(239, 68, 68, 0.8)',    // 红色
    'rgba(139, 92, 246, 0.8)',   // 紫色
    'rgba(236, 72, 153, 0.8)',   // 粉色
    'rgba(6, 182, 212, 0.8)',    // 青色
    'rgba(34, 197, 94, 0.8)'     // 浅绿色
  ];

  return {
    success: true,
    data: {
      labels,
      datasets: [{
        data: dataValues,
        backgroundColor: colors.slice(0, labels.length),
        borderColor: colors.slice(0, labels.length).map((color) => color.replace('0.8', '1')),
        borderWidth: 1
      }]
    }
  };
}

/**
 * 获取互动统计
 */
async function getInteractionStats() {
  const { rows } = await request('GET', 'dx_v_interaction_type', {
    query: { select: 'label,value', order: 'value.desc,label.asc' }
  });

  return {
    success: true,
    data: {
      labels: rows.map((row) => row.label),
      datasets: [{
        label: '互动次数',
        data: rows.map((row) => Number(row.value)),
        backgroundColor: 'rgba(16, 185, 129, 0.8)',
        borderColor: 'rgba(16, 185, 129, 1)',
        borderWidth: 1
      }]
    }
  };
}

/**
 * 获取跟进状态分布
 */
async function getFollowUpStatusDistribution() {
  const { rows } = await request('GET', 'dx_v_follow_up', {
    query: { select: 'label,value', order: 'value.desc,label.asc' }
  });

  const labels = rows.map((row) => row.label);
  const dataValues = rows.map((row) => Number(row.value));

  const statusColors = {
    初步接触: 'rgba(59, 130, 246, 0.8)',
    需求确认: 'rgba(245, 158, 11, 0.8)',
    方案制定: 'rgba(139, 92, 246, 0.8)',
    合同谈判: 'rgba(236, 72, 153, 0.8)',
    成交: 'rgba(16, 185, 129, 0.8)',
    暂停跟进: 'rgba(107, 114, 128, 0.8)',
    未跟进: 'rgba(239, 68, 68, 0.8)'
  };

  const colors = labels.map((label) => statusColors[label] || 'rgba(156, 163, 175, 0.8)');

  return {
    success: true,
    data: {
      labels,
      datasets: [{
        data: dataValues,
        backgroundColor: colors,
        borderColor: colors.map((color) => color.replace('0.8', '1')),
        borderWidth: 1
      }]
    }
  };
}

/**
 * 获取仪表板概览数据
 */
async function getDashboardOverview() {
  const { rows } = await request('GET', 'dx_v_dashboard', {
    query: { select: '*', limit: 1 }
  });

  const overview = rows[0] || {};
  const totalCustomers = Number(overview.total_customers) || 0;
  const dealClosedCustomers = Number(overview.deal_closed_customers) || 0;

  return {
    success: true,
    data: {
      totalCustomers,
      totalInteractions: Number(overview.total_interactions) || 0,
      newCustomersThisMonth: Number(overview.new_customers_this_month) || 0,
      dealClosedCustomers,
      conversionRate: totalCustomers > 0
        ? ((dealClosedCustomers / totalCustomers) * 100).toFixed(1)
        : '0.0'
    }
  };
}
