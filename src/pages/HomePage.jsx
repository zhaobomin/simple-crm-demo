import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Cloud,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

const FEATURES = [
  {
    title: '客户管理',
    description: '集中维护客户姓名、联系方式、公司职位与备注，支持关键词检索。',
    icon: Users,
  },
  {
    title: '互动记录',
    description: '记录电话、邮件与会议沟通，自动同步客户的最新跟进状态。',
    icon: MessageSquare,
  },
  {
    title: '数据看板',
    description: '客户增长趋势、行业分布与互动统计，直观掌握业务健康度。',
    icon: BarChart3,
  },
];

const ADVANTAGES = [
  {
    title: '云原生架构',
    description: '基于腾讯云开发，云函数与数据库托管，无需自行运维服务器。',
    icon: Cloud,
  },
  {
    title: '安全可靠',
    description: '登录鉴权与云端数据存储，权限由云开发环境统一管理。',
    icon: ShieldCheck,
  },
  {
    title: '面向 AI 扩展',
    description: '数据结构清晰，便于后续接入智能客户分析与跟进建议。',
    icon: Sparkles,
  },
];

const HomePage = () => (
  <div className="min-h-screen bg-background">
    <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6 md:py-24">
      <section className="mb-16 text-center">
        <Badge variant="secondary" className="mb-4">
          基于腾讯云开发
        </Badge>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          AI CRM 客户关系管理
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
          把客户信息、沟通记录与跟进状态收进一张表，随时查、随时改、看得懂。
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link to="/login">
              登录系统
              <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a
              href="https://docs.cloudbase.net/"
              target="_blank"
              rel="noopener noreferrer"
            >
              了解云开发
            </a>
          </Button>
        </div>
      </section>

      <section className="mb-12 grid gap-4 md:grid-cols-3">
        {FEATURES.map((feature) => (
          <Card key={feature.title}>
            <CardHeader>
              <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-muted text-primary">
                <feature.icon className="size-5" />
              </div>
              <CardTitle>{feature.title}</CardTitle>
              <CardDescription>{feature.description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-xl font-semibold tracking-tight">技术特点</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {ADVANTAGES.map((item) => (
            <div key={item.title} className="rounded-xl border p-5">
              <item.icon className="mb-3 size-5 text-muted-foreground" />
              <h3 className="text-sm font-medium">{item.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border bg-muted/40 p-8 text-center">
        <h2 className="text-lg font-semibold tracking-tight">现在开始</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          使用管理员账号登录，即可录入第一位客户并记录第一次沟通。
        </p>
        <Button asChild className="mt-5">
          <Link to="/login">
            前往登录
            <ArrowRight />
          </Link>
        </Button>
      </section>
    </main>
  </div>
);

export default HomePage;
