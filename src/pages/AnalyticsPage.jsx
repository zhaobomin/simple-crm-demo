import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  CheckCircle2,
  MessageSquare,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from '@/components/ui/chart';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import cloudbase from '@/utils/cloudbase';

const CHART_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

const singleSeriesConfig = (label, colorVar) => ({
  value: { label, color: `hsl(var(--${colorVar}))` },
});

const callAnalytics = async (action, data) => {
  const result = await cloudbase.app.callFunction({
    name: 'dx_analytics',
    data: { action, data },
  });
  if (!result.result?.success) {
    throw new Error(result.result?.error || `获取${action}失败`);
  }
  return result.result.data;
};

const toChartData = (payload) => {
  const values = payload?.datasets?.[0]?.data ?? [];
  return (payload?.labels ?? []).map((name, index) => ({
    name,
    value: Number(values[index]) || 0,
  }));
};

const STAT_ICON = 'text-muted-foreground [&>svg]:size-5';

const StatCard = ({ icon, label, value, valueClass }) => (
  <Card>
    <CardContent className="flex items-center justify-between pt-6">
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className={`text-2xl font-semibold tabular-nums ${valueClass}`}>
          {value}
        </p>
      </div>
      <div className={STAT_ICON}>{icon}</div>
    </CardContent>
  </Card>
);

const ChartCard = ({
  title,
  description,
  loading,
  hasData,
  emptyLabel,
  children,
}) => (
  <Card>
    <CardHeader>
      <CardTitle>{title}</CardTitle>
      <CardDescription>{description}</CardDescription>
    </CardHeader>
    <CardContent>
      {loading ? (
        <Skeleton className="h-[260px] w-full" />
      ) : hasData ? (
        children
      ) : (
        <Empty className="h-[260px] border-0">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BarChart3 />
            </EmptyMedia>
            <EmptyTitle>暂无数据</EmptyTitle>
            <EmptyDescription>{emptyLabel}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </CardContent>
  </Card>
);

const AnalyticsPage = () => {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [growth, setGrowth] = useState([]);
  const [industry, setIndustry] = useState([]);
  const [types, setTypes] = useState([]);
  const [statuses, setStatuses] = useState([]);

  const loadAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      const [overviewData, growthData, industryData, typeData, statusData] =
        await Promise.all([
          callAnalytics('getDashboardOverview'),
          callAnalytics('getCustomerGrowthTrend', { period: 'month', limit: 6 }),
          callAnalytics('getIndustryDistribution'),
          callAnalytics('getInteractionStats'),
          callAnalytics('getFollowUpStatusDistribution'),
        ]);

      setOverview(overviewData);
      setGrowth(toChartData(growthData));
      setIndustry(toChartData(industryData));
      setTypes(toChartData(typeData));
      setStatuses(toChartData(statusData));
    } catch (error) {
      toast.error(`加载数据分析失败：${cloudbase.formatCloudError(error)}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const growthConfig = singleSeriesConfig('新增客户', 'chart-1');
  const typeConfig = singleSeriesConfig('互动次数', 'chart-2');
  const statusConfig = singleSeriesConfig('客户数', 'chart-4');
  const industryTotal = industry.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">数据看板</h2>
          <p className="text-sm text-muted-foreground">
            客户增长、行业分布与跟进情况统计
          </p>
        </div>
        <Button variant="outline" onClick={loadAnalytics} disabled={loading}>
          <RefreshCw className={loading ? 'animate-spin' : undefined} />
          {loading ? '刷新中' : '刷新数据'}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<Users />}
          label="总客户数"
          value={overview?.totalCustomers ?? 0}
          valueClass="text-foreground"
        />
        <StatCard
          icon={<TrendingUp />}
          label="本月新增"
          value={overview?.newCustomersThisMonth ?? 0}
          valueClass="text-emerald-600 dark:text-emerald-400"
        />
        <StatCard
          icon={<MessageSquare />}
          label="互动记录"
          value={overview?.totalInteractions ?? 0}
          valueClass="text-foreground"
        />
        <StatCard
          icon={<CheckCircle2 />}
          label="成交率"
          value={`${overview?.conversionRate ?? '0.0'}%`}
          valueClass="text-primary"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="客户增长趋势"
          description="最近 6 个月的新增客户数"
          loading={loading}
          hasData={growth.length > 0}
          emptyLabel="创建客户后这里会出现增长曲线"
        >
          <ChartContainer config={growthConfig} className="h-[260px] w-full">
            <LineChart data={growth} margin={{ left: -20, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="name" tickLine={false} axisLine={false} />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={40}
                allowDecimals={false}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Line
                type="monotone"
                dataKey="value"
                stroke="var(--color-value)"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ChartContainer>
        </ChartCard>

        <ChartCard
          title="客户行业分布"
          description="按行业统计的客户数量与占比"
          loading={loading}
          hasData={industry.length > 0}
          emptyLabel="为客户填写行业信息后即可看到分布"
        >
          <div className="flex h-[260px] flex-col items-center gap-4 sm:flex-row">
            <ChartContainer config={{}} className="h-[180px] w-[180px] shrink-0">
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                <Pie
                  data={industry}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={85}
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {industry.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={CHART_COLORS[index % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>

            <ul className="w-full flex-1 space-y-1.5 text-sm">
              {industry.map((entry, index) => (
                <li key={entry.name} className="flex items-center gap-2">
                  <span
                    className="size-2 shrink-0 rounded-[2px]"
                    style={{
                      backgroundColor: CHART_COLORS[index % CHART_COLORS.length],
                    }}
                  />
                  <span className="flex-1 truncate text-muted-foreground">
                    {entry.name}
                  </span>
                  <span className="tabular-nums">{entry.value}</span>
                  <span className="w-11 text-right tabular-nums text-muted-foreground">
                    {industryTotal
                      ? `${Math.round((entry.value / industryTotal) * 100)}%`
                      : '-'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </ChartCard>

        <ChartCard
          title="互动类型统计"
          description="电话、邮件、会议等互动方式的次数"
          loading={loading}
          hasData={types.length > 0}
          emptyLabel="记录第一条互动后这里会出现统计"
        >
          <ChartContainer config={typeConfig} className="h-[260px] w-full">
            <BarChart data={types} margin={{ left: -20, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="name" tickLine={false} axisLine={false} />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={40}
                allowDecimals={false}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar
                dataKey="value"
                fill="var(--color-value)"
                radius={4}
                maxBarSize={48}
              />
            </BarChart>
          </ChartContainer>
        </ChartCard>

        <ChartCard
          title="客户跟进状态"
          description="客户当前所处的跟进阶段"
          loading={loading}
          hasData={statuses.length > 0}
          emptyLabel="记录互动并选择跟进状态后展示"
        >
          <ChartContainer config={statusConfig} className="h-[260px] w-full">
            <BarChart
              data={statuses}
              layout="vertical"
              margin={{ left: 48, right: 16 }}
            >
              <XAxis type="number" hide allowDecimals={false} />
              <YAxis
                type="category"
                dataKey="name"
                tickLine={false}
                axisLine={false}
                width={72}
              />
              <ChartTooltip content={<ChartTooltipContent hideLabel />} />
              <Bar
                dataKey="value"
                fill="var(--color-value)"
                radius={4}
                maxBarSize={18}
                background={{ fill: 'hsl(var(--muted))', radius: 4 }}
              />
            </BarChart>
          </ChartContainer>
        </ChartCard>
      </div>
    </div>
  );
};

export default AnalyticsPage;
