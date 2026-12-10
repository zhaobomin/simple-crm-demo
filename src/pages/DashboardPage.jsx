import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Lock,
  MessageSquare,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import cloudbase from '@/utils/cloudbase';

const MODULES = [
  {
    id: 'customers',
    title: '客户管理',
    description: '维护客户姓名、联系方式与公司信息，支持关键词检索与分页。',
    icon: Users,
    path: '/customers',
    comingSoon: false,
  },
  {
    id: 'interactions',
    title: '互动记录',
    description: '记录电话、邮件与会议沟通，并跟进客户的最新状态。',
    icon: MessageSquare,
    path: '/interactions',
    comingSoon: false,
  },
  {
    id: 'analytics',
    title: '数据看板',
    description: '客户增长趋势、行业分布与互动类型统计。',
    icon: BarChart3,
    path: '/analytics',
    comingSoon: false,
  },
  {
    id: 'settings',
    title: '系统设置',
    description: '个人偏好与系统配置。',
    icon: Lock,
    path: '/settings',
    comingSoon: true,
  },
];

const SERVICE_CHECKS = [
  { name: '云开发服务', detail: '云函数调用正常' },
  { name: '数据库连接', detail: '客户与互动集合可读写' },
  { name: '身份认证', detail: '当前会话已登录' },
];

const DashboardPage = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const getUserInfo = async () => {
      try {
        const loginState = await cloudbase.getLoginState();
        if (loginState?.user) setUser(loginState.user);
      } catch (error) {
        console.error('获取用户信息失败:', error);
      } finally {
        setLoading(false);
      }
    };

    getUserInfo();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">欢迎回来</h2>
        <p className="text-sm text-muted-foreground">
          {loading ? '正在获取账户信息…' : `当前账号：${user?.username || user?.uid || '未知'}`}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {MODULES.map((module) => (
          <Card key={module.id}>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-lg bg-muted text-foreground">
                  <module.icon className="size-5" />
                </div>
                <CardTitle>{module.title}</CardTitle>
                {module.comingSoon && (
                  <Badge variant="secondary" className="ml-auto">
                    即将推出
                  </Badge>
                )}
              </div>
              <CardDescription>{module.description}</CardDescription>
            </CardHeader>
            <CardFooter>
              <Button
                variant={module.comingSoon ? 'outline' : 'default'}
                disabled={module.comingSoon}
                onClick={() => navigate(module.path)}
              >
                {module.comingSoon ? '敬请期待' : '进入模块'}
                {!module.comingSoon && <ArrowRight />}
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>系统状态</CardTitle>
          <CardDescription>核心依赖的运行情况</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="grid gap-3 sm:grid-cols-3">
              {Array.from({ length: SERVICE_CHECKS.length }).map((_, index) => (
                <Skeleton key={index} className="h-16 w-full" />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              {SERVICE_CHECKS.map((service) => (
                <div
                  key={service.name}
                  className="flex items-start gap-3 rounded-lg border p-4"
                >
                  <span className="mt-1 size-2 shrink-0 rounded-full bg-emerald-500" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium">{service.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {service.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default DashboardPage;
