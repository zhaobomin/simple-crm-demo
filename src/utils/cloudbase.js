import cloudbase from '@cloudbase/js-sdk';

// 云开发环境ID - 从环境变量获取
const ENV_ID = import.meta.env.VITE_CLOUDBASE_ENV_ID;

// 检查环境ID是否已配置
const isValidEnvId = ENV_ID && ENV_ID !== 'your-env-id-here' && ENV_ID !== undefined;

/**
 * 初始化云开发实例
 * @param {Object} config - 初始化配置
 * @param {string} config.env - 环境ID，默认使用ENV_ID
 * @param {number} config.timeout - 超时时间，默认15000ms
 * @returns {Object} 云开发实例
 */
export const init = (config = {}) => {
  const appConfig = {
    env: config.env || ENV_ID,
    timeout: config.timeout || 15000,
  };

  return cloudbase.init(appConfig);
};

/**
 * 默认的云开发实例
 */
export const app = init();

/**
 * 检查环境配置是否有效
 */
export const checkEnvironment = () => {
  if (!isValidEnvId) {
    const message = '❌ 云开发环境ID未配置\n\n请按以下步骤配置：\n1. 复制 .env.example 文件为 .env\n2. 在 .env 文件中设置 VITE_CLOUDBASE_ENV_ID=您的环境ID\n3. 重启开发服务器\n\n获取环境ID：https://console.cloud.tencent.com/tcb';
    console.error(message);
    return false;
  }
  return true;
};

/**
 * 判断登录态是否为真实用户（非匿名）。
 * js-sdk v3 的 user 对象不含 isAnonymous 字段，匿名登录时 username 为空。
 */
export const isRealUser = (loginState) =>
  Boolean(loginState && loginState.user && loginState.user.username);

/**
 * 把云开发 SDK 抛出的错误转成可读文本，保留错误码便于排查。
 */
export const formatCloudError = (error) => {
  const code = error && error.code ? `${error.code}: ` : '';
  return `${code}${(error && error.message) || '未知错误'}`;
};

/**
 * 用户名密码登录
 * @param {string} username - 用户名
 * @param {string} password - 密码
 * @returns {Promise} 登录状态
 */
export const signInWithPassword = async (username, password) => {
  // 检查环境配置
  if (!checkEnvironment()) {
    throw new Error('环境ID未配置');
  }

  const auth = app.auth();

  try {
    await auth.signIn({
      username,
      password,
    });

    const loginState = await auth.getLoginState();
    console.log('用户名密码登录成功:', loginState);
    return loginState;
  } catch (error) {
    console.error('用户名密码登录失败:', error);
    throw error;
  }
};

/**
 * 获取当前登录状态
 * @returns {Promise} 登录状态
 */
export const getLoginState = async () => {
  // 检查环境配置
  if (!checkEnvironment()) {
    return null;
  }

  const auth = app.auth();

  try {
    const loginState = await auth.getLoginState();
    return loginState;
  } catch (error) {
    console.error('获取登录状态失败:', error);
    return null;
  }
};

/**
 * 退出登录（注意：匿名登录无法退出）
 * @returns {Promise}
 */
export const logout = async () => {
  const auth = app.auth();

  try {
    const loginScope = await auth.loginScope();

    if (loginScope === 'anonymous') {
      console.warn('匿名登录状态无法退出');
      return { success: false, message: '匿名登录状态无法退出' };
    }

    await auth.signOut();
    return { success: true, message: '已成功退出登录' };
  } catch (error) {
    console.error('退出登录失败:', error);
    throw error;
  }
};

// 默认导出
export default {
  init,
  app,
  signInWithPassword,
  getLoginState,
  logout,
  checkEnvironment,
  isRealUser,
  formatCloudError,
  isValidEnvId
};
