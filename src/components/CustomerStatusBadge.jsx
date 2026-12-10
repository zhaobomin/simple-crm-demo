import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const STATUS_DOT = {
  初步接触: 'bg-sky-500',
  需求确认: 'bg-amber-500',
  方案制定: 'bg-violet-500',
  合同谈判: 'bg-orange-500',
  成交: 'bg-emerald-500',
  暂停跟进: 'bg-muted-foreground',
};

const CustomerStatusBadge = ({ status, className }) => (
  <Badge variant="outline" className={cn('gap-1.5 font-medium', className)}>
    <span
      className={cn(
        'size-1.5 shrink-0 rounded-full',
        STATUS_DOT[status] ?? 'bg-muted-foreground/60'
      )}
    />
    {status || '未设置'}
  </Badge>
);

export default CustomerStatusBadge;
