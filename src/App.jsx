import { lazy, useEffect, useState } from 'react'
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { ThemeProvider } from 'next-themes'
import { Loader2 } from 'lucide-react'
import cloudbase from './utils/cloudbase'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import AuthGuard from './components/AuthGuard'
import AppShell from './components/layout/AppShell'
import Footer from './components/Footer'
import { Toaster } from '@/components/ui/sonner'

const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const CustomerPage = lazy(() => import('./pages/CustomerPage'))
const InteractionPage = lazy(() => import('./pages/InteractionPage'))
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'))

function App() {
  const [authState, setAuthState] = useState({
    isAuthenticated: null, // null: 检查中, true: 已登录, false: 未登录
    user: null
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 检查登录状态
    const checkAuthState = async () => {
      try {
        const loginState = await cloudbase.getLoginState();

        // 匿名登录态无法调用云函数，必须使用真实账号登录
        const realUser = cloudbase.isRealUser(loginState);
        setAuthState({
          isAuthenticated: realUser,
          user: realUser ? loginState.user : null
        });
      } catch (error) {
        console.error('检查登录状态失败:', error);
        setAuthState({
          isAuthenticated: false,
          user: null
        });
      } finally {
        setLoading(false);
      }
    };

    checkAuthState();
  }, []);

  const handleLoginSuccess = (loginState) => {
    setAuthState({
      isAuthenticated: true,
      user: loginState.user
    });
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center gap-2 bg-background text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
        <span>初始化应用...</span>
      </div>
    );
  }

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <Router>
        <div className="flex min-h-screen flex-col">
          <main className="flex-grow">
            <Routes>
              {/* 首页路由 */}
              <Route
                path="/"
                element={
                  authState.isAuthenticated ?
                    <Navigate to="/dashboard" replace /> :
                    <HomePage />
                }
              />

              {/* 登录页面 */}
              <Route
                path="/login"
                element={
                  authState.isAuthenticated ?
                    <Navigate to="/dashboard" replace /> :
                    <LoginPage onLoginSuccess={handleLoginSuccess} />
                }
              />

              {/* 受保护的业务页面：统一由 AppShell 提供侧边栏与顶栏 */}
              <Route
                element={
                  <AuthGuard>
                    <AppShell user={authState.user} />
                  </AuthGuard>
                }
              >
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/customers" element={<CustomerPage />} />
                <Route path="/interactions" element={<InteractionPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
              </Route>

              {/* 404 处理 */}
              <Route
                path="*"
                element={
                  authState.isAuthenticated ?
                    <Navigate to="/dashboard" replace /> :
                    <Navigate to="/" replace />
                }
              />
            </Routes>
          </main>

          {/* 只在未登录的公开页面显示Footer */}
          {!authState.isAuthenticated && <Footer />}
        </div>
      </Router>

      <Toaster position="top-center" richColors />
    </ThemeProvider>
  );
}

export default App
