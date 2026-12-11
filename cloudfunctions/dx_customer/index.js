const { request, sanitizeKeyword, PgError } = require('./pg');

const TABLE = 'dx_customers';
const COLUMNS =
  'id,name,phone,email,company,position,address,notes,last_follow_up_status,last_interaction_time,created_at,updated_at';

// 数据库用 snake_case + BIGINT，对外仍是前端已经在用的 camelCase + 字符串 _id
const toCustomer = (row) => ({
  _id: String(row.id),
  name: row.name,
  phone: row.phone,
  email: row.email,
  company: row.company,
  position: row.position,
  address: row.address,
  notes: row.notes,
  lastFollowUpStatus: row.last_follow_up_status,
  lastInteractionTime: row.last_interaction_time,
  createTime: row.created_at,
  updateTime: row.updated_at
});

/**
 * 客户管理云函数
 * 支持增删改查操作
 */
exports.main = async (event, context) => {
  const { action, data } = event;

  try {
    switch (action) {
      case 'create':
        return await createCustomer(data);
      case 'list':
        return await listCustomers(data);
      case 'get':
        return await getCustomer(data);
      case 'update':
        return await updateCustomer(data);
      case 'delete':
        return await deleteCustomer(data);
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
 * 创建客户
 */
async function createCustomer(data) {
  const { name, phone, email, company, position, address, notes } = data;

  if (!name || !phone) {
    return {
      success: false,
      error: '客户姓名和联系电话为必填项'
    };
  }

  try {
    const { rows } = await request('POST', TABLE, {
      prefer: 'return=representation',
      body: {
        name,
        phone,
        email: email || '',
        company: company || '',
        position: position || '',
        address: address || '',
        notes: notes || ''
      }
    });

    return { success: true, data: toCustomer(rows[0]) };
  } catch (error) {
    // 手机号唯一索引直接拦下重复，比先查后插少一次请求，也没有并发窗口
    if (error instanceof PgError && error.code === '23505') {
      return { success: false, error: '该手机号已存在' };
    }
    throw error;
  }
}

/**
 * 获取客户列表
 */
async function listCustomers(data = {}) {
  const page = Number(data.page) || 1;
  const limit = Number(data.limit) || 10;

  const query = {
    select: COLUMNS,
    order: 'created_at.desc,id.desc',
    limit,
    offset: (page - 1) * limit
  };

  const keyword = sanitizeKeyword(data.keyword);
  if (keyword) {
    query.or = `(name.ilike.*${keyword}*,phone.ilike.*${keyword}*,company.ilike.*${keyword}*)`;
  }

  const { rows, total = 0 } = await request('GET', TABLE, {
    query,
    prefer: 'count=exact'
  });

  return {
    success: true,
    data: {
      list: rows.map(toCustomer),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
}

/**
 * 获取单个客户信息
 */
async function getCustomer(data) {
  const { id } = data;

  if (!id) {
    return {
      success: false,
      error: '客户ID不能为空'
    };
  }

  const { rows } = await request('GET', TABLE, {
    query: { select: COLUMNS, id: `eq.${id}`, limit: 1 }
  });

  if (rows.length === 0) {
    return {
      success: false,
      error: '客户不存在'
    };
  }

  return { success: true, data: toCustomer(rows[0]) };
}

/**
 * 更新客户信息
 */
async function updateCustomer(data) {
  const { id, name, phone, email, company, position, address, notes } = data;

  if (!id) {
    return {
      success: false,
      error: '客户ID不能为空'
    };
  }

  if (!name || !phone) {
    return {
      success: false,
      error: '客户姓名和联系电话为必填项'
    };
  }

  try {
    const { rows } = await request('PATCH', TABLE, {
      query: { id: `eq.${id}` },
      prefer: 'return=representation',
      body: {
        name,
        phone,
        email: email || '',
        company: company || '',
        position: position || '',
        address: address || '',
        notes: notes || '',
        updated_at: new Date().toISOString()
      }
    });

    if (rows.length === 0) {
      return { success: false, error: '客户不存在' };
    }

    return { success: true, data: toCustomer(rows[0]) };
  } catch (error) {
    if (error instanceof PgError && error.code === '23505') {
      return { success: false, error: '该手机号已被其他客户使用' };
    }
    throw error;
  }
}

/**
 * 删除客户
 */
async function deleteCustomer(data) {
  const { id } = data;

  if (!id) {
    return {
      success: false,
      error: '客户ID不能为空'
    };
  }

  // 外键 ON DELETE CASCADE 会一并清掉该客户的互动记录
  const { rows } = await request('DELETE', TABLE, {
    query: { id: `eq.${id}` },
    prefer: 'return=representation'
  });

  if (rows.length === 0) {
    return {
      success: false,
      error: '客户不存在'
    };
  }

  return {
    success: true,
    message: '客户删除成功'
  };
}
