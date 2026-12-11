const { request } = require('./pg');

const CUSTOMERS = 'dx_customers';
const INTERACTIONS = 'dx_interactions';
const INTERACTION_VIEW = 'dx_v_interactions';
const INTERACTION_COLUMNS =
  'id,customer_id,customer_name,type,content,follow_up_status,next_follow_up,created_at,updated_at';

// 跟进状态枚举
const FOLLOW_UP_STATUS = {
  INITIAL_CONTACT: '初步接触',
  REQUIREMENT_CONFIRMATION: '需求确认',
  SOLUTION_DESIGN: '方案制定',
  CONTRACT_NEGOTIATION: '合同谈判',
  DEAL_CLOSED: '成交',
  FOLLOW_UP_PAUSED: '暂停跟进'
};

// 互动类型枚举
const INTERACTION_TYPES = {
  PHONE: '电话',
  EMAIL: '邮件',
  MEETING: '会议',
  OTHER: '其他'
};

// 互动记录里客户名来自视图的 join，不再是写入时冗余存的一份
const toInteraction = (row) => ({
  _id: String(row.id),
  customerId: String(row.customer_id),
  customerName: row.customer_name,
  type: row.type,
  content: row.content,
  followUpStatus: row.follow_up_status,
  nextFollowUp: row.next_follow_up,
  createTime: row.created_at,
  updateTime: row.updated_at
});

const toTimestamp = (value) => (value ? new Date(value).toISOString() : null);

/**
 * 互动记录管理云函数
 * 支持增删改查操作和客户状态管理
 */
exports.main = async (event, context) => {
  const { action, data } = event;

  try {
    switch (action) {
      case 'create':
        return await createInteraction(data);
      case 'list':
        return await listInteractions(data);
      case 'get':
        return await getInteraction(data);
      case 'update':
        return await updateInteraction(data);
      case 'delete':
        return await deleteInteraction(data);
      case 'updateCustomerStatus':
        return await updateCustomerStatus(data);
      case 'getCustomerInteractions':
        return await getCustomerInteractions(data);
      default:
        return {
          success: false,
          error: '不支持的操作类型'
        };
    }
  } catch (error) {
    console.error('云函数执行错误:', error);
    return {
      success: false,
      error: error.message || '服务器内部错误'
    };
  }
};

/**
 * 创建互动记录
 */
async function createInteraction(data) {
  const { customerId, type, content, followUpStatus, nextFollowUp } = data;

  // 数据验证
  if (!customerId || !type || !content) {
    return {
      success: false,
      error: '客户ID、互动类型和内容为必填项'
    };
  }

  if (!Object.values(INTERACTION_TYPES).includes(type)) {
    return {
      success: false,
      error: '无效的互动类型'
    };
  }

  if (followUpStatus && !Object.values(FOLLOW_UP_STATUS).includes(followUpStatus)) {
    return {
      success: false,
      error: '无效的跟进状态'
    };
  }

  const customerResult = await request('GET', CUSTOMERS, {
    query: { select: 'id,name', id: `eq.${customerId}`, limit: 1 }
  });
  if (customerResult.rows.length === 0) {
    return {
      success: false,
      error: '客户不存在'
    };
  }

  const interactionResult = await request('POST', INTERACTIONS, {
    prefer: 'return=representation',
    body: {
      customer_id: customerId,
      type,
      content,
      follow_up_status: followUpStatus || FOLLOW_UP_STATUS.INITIAL_CONTACT,
      next_follow_up: toTimestamp(nextFollowUp)
    }
  });

  const interaction = {
    ...toInteraction(interactionResult.rows[0]),
    // 写入走的是表，客户名来自视图列，这里直接复用刚查到的客户
    customerName: customerResult.rows[0].name
  };

  if (followUpStatus) {
    await markCustomerFollowed(customerId, followUpStatus);
  }

  return { success: true, data: interaction };
}

/**
 * 获取互动记录列表
 */
async function listInteractions(data = {}) {
  const page = Number(data.page) || 1;
  const limit = Number(data.limit) || 10;

  const query = {
    select: INTERACTION_COLUMNS,
    order: 'created_at.desc,id.desc',
    limit,
    offset: (page - 1) * limit
  };

  if (data.customerId) {
    query.customer_id = `eq.${data.customerId}`;
  }
  if (data.type) {
    query.type = `eq.${data.type}`;
  }
  if (data.followUpStatus) {
    query.follow_up_status = `eq.${data.followUpStatus}`;
  }

  const { rows, total = 0 } = await request('GET', INTERACTION_VIEW, {
    query,
    prefer: 'count=exact'
  });

  return {
    success: true,
    data: {
      list: rows.map(toInteraction),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
}

/**
 * 获取单个互动记录
 */
async function getInteraction(data) {
  const { id } = data;

  if (!id) {
    return {
      success: false,
      error: '互动记录ID不能为空'
    };
  }

  const { rows } = await request('GET', INTERACTION_VIEW, {
    query: { select: INTERACTION_COLUMNS, id: `eq.${id}`, limit: 1 }
  });

  if (rows.length === 0) {
    return {
      success: false,
      error: '互动记录不存在'
    };
  }

  return { success: true, data: toInteraction(rows[0]) };
}

/**
 * 更新互动记录
 */
async function updateInteraction(data) {
  const { id, type, content, followUpStatus, nextFollowUp } = data;

  if (!id) {
    return {
      success: false,
      error: '互动记录ID不能为空'
    };
  }

  if (!type || !content) {
    return {
      success: false,
      error: '互动类型和内容为必填项'
    };
  }

  if (!Object.values(INTERACTION_TYPES).includes(type)) {
    return {
      success: false,
      error: '无效的互动类型'
    };
  }

  if (followUpStatus && !Object.values(FOLLOW_UP_STATUS).includes(followUpStatus)) {
    return {
      success: false,
      error: '无效的跟进状态'
    };
  }

  const existingResult = await request('GET', INTERACTION_VIEW, {
    query: { select: INTERACTION_COLUMNS, id: `eq.${id}`, limit: 1 }
  });
  if (existingResult.rows.length === 0) {
    return {
      success: false,
      error: '互动记录不存在'
    };
  }
  const existing = existingResult.rows[0];

  const { rows } = await request('PATCH', INTERACTIONS, {
    query: { id: `eq.${id}` },
    prefer: 'return=representation',
    body: {
      type,
      content,
      follow_up_status: followUpStatus || existing.follow_up_status,
      next_follow_up: toTimestamp(nextFollowUp),
      updated_at: new Date().toISOString()
    }
  });

  const interaction = {
    ...toInteraction(rows[0]),
    customerName: existing.customer_name
  };

  if (followUpStatus) {
    await markCustomerFollowed(interaction.customerId, followUpStatus);
  }

  return { success: true, data: interaction };
}

/**
 * 删除互动记录
 */
async function deleteInteraction(data) {
  const { id } = data;

  if (!id) {
    return {
      success: false,
      error: '互动记录ID不能为空'
    };
  }

  const { rows } = await request('DELETE', INTERACTIONS, {
    query: { id: `eq.${id}` },
    prefer: 'return=representation'
  });

  if (rows.length === 0) {
    return {
      success: false,
      error: '互动记录不存在'
    };
  }

  return {
    success: true,
    message: '互动记录删除成功'
  };
}

/**
 * 更新客户跟进状态
 */
async function updateCustomerStatus(data) {
  const { customerId, followUpStatus } = data;

  if (!customerId || !followUpStatus) {
    return {
      success: false,
      error: '客户ID和跟进状态为必填项'
    };
  }

  if (!Object.values(FOLLOW_UP_STATUS).includes(followUpStatus)) {
    return {
      success: false,
      error: '无效的跟进状态'
    };
  }

  const updated = await markCustomerFollowed(customerId, followUpStatus, {
    touchInteractionTime: false
  });

  if (!updated) {
    return {
      success: false,
      error: '客户不存在'
    };
  }

  return {
    success: true,
    message: '客户状态更新成功'
  };
}

/**
 * 获取指定客户的互动记录
 */
async function getCustomerInteractions(data) {
  const { customerId } = data;
  const page = Number(data.page) || 1;
  const limit = Number(data.limit) || 20;

  if (!customerId) {
    return {
      success: false,
      error: '客户ID不能为空'
    };
  }

  const { rows, total = 0 } = await request('GET', INTERACTION_VIEW, {
    query: {
      select: INTERACTION_COLUMNS,
      customer_id: `eq.${customerId}`,
      order: 'created_at.desc,id.desc',
      limit,
      offset: (page - 1) * limit
    },
    prefer: 'count=exact'
  });

  return {
    success: true,
    data: {
      list: rows.map(toInteraction),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
}

async function markCustomerFollowed(customerId, followUpStatus, { touchInteractionTime = true } = {}) {
  const body = {
    last_follow_up_status: followUpStatus,
    updated_at: new Date().toISOString()
  };
  if (touchInteractionTime) {
    body.last_interaction_time = new Date().toISOString();
  }

  const { rows } = await request('PATCH', CUSTOMERS, {
    query: { id: `eq.${customerId}` },
    prefer: 'return=representation',
    body
  });

  return rows.length > 0;
}
