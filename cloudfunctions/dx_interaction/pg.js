// 云函数访问 PostgreSQL 的唯一入口：走 CloudBase 的 PostgREST 风格 HTTP 网关。
// @cloudbase/node-sdk 没有关系型数据库客户端，所以这里只用 fetch + 服务端 API Key。

const ENV_ID =
  process.env.CB_ENV_ID || process.env.TCB_ENV || process.env.SCF_NAMESPACE || '';
const API_KEY = process.env.CB_PG_API_KEY || '';

// PostgREST 用这些字符表达查询语法，出现在用户关键词里会改变过滤含义
const RESERVED = /[*%"(),;\\]/g;

class PgError extends Error {
  constructor(message, code, status) {
    super(message);
    this.name = 'PgError';
    this.code = code;
    this.status = status;
  }
}

function sanitizeKeyword(value) {
  return String(value || '')
    .replace(RESERVED, '')
    .trim();
}

function buildUrl(table, query) {
  const base = `https://${ENV_ID}.api.tcloudbasegateway.com/v1/rdb/rest/${table}`;
  if (!query) return base;
  const params = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`
    )
    .join('&');
  return params ? `${base}?${params}` : base;
}

async function request(method, table, { query, body, prefer } = {}) {
  if (!ENV_ID) {
    throw new Error('缺少环境变量 CB_ENV_ID / SCF_NAMESPACE，无法拼出数据库网关地址');
  }
  if (!API_KEY) {
    throw new Error('缺少环境变量 CB_PG_API_KEY（环境级服务端 API Key）');
  }

  const headers = { Authorization: `Bearer ${API_KEY}`, Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (prefer) headers.Prefer = prefer;

  const response = await fetch(buildUrl(table, query), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch (error) {
      throw new PgError(`数据库返回了无法解析的内容：${text.slice(0, 200)}`, 'PARSE_ERROR', response.status);
    }
  }

  if (!response.ok) {
    const info = Array.isArray(payload) ? payload[0] : payload;
    throw new PgError(
      (info && (info.message || info.error_description || info.error)) ||
        `数据库请求失败（HTTP ${response.status}）`,
      // 网关把 PostgreSQL 的 SQLSTATE 包成 DATABASE_23505，这里还原成 5 位码供调用方判断
      info && typeof info.code === 'string' ? (info.code.match(/\d{5}/) || [])[0] : undefined,
      response.status
    );
  }

  // Prefer: count=exact 时，总数落在 Content-Range 的 '/' 之后
  const range = response.headers.get('content-range');
  const total = range ? Number(range.split('/')[1]) : undefined;

  const rows = payload === null ? [] : Array.isArray(payload) ? payload : [payload];
  return { rows, total: Number.isFinite(total) ? total : undefined };
}

module.exports = { request, sanitizeKeyword, PgError };
