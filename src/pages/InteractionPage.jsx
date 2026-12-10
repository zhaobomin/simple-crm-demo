import { useCallback, useEffect, useMemo, useState } from 'react';
import { tableFeatures, useTable } from '@tanstack/react-table';
import {
  Calendar,
  FileText,
  Loader2,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from '@/components/ui/pagination';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import CustomerStatusBadge from '@/components/CustomerStatusBadge';
import InteractionForm from '@/components/InteractionForm';
import cloudbase from '@/utils/cloudbase';

const PAGE_SIZE = 10;
const ALL = 'all';

const features = tableFeatures({});

const INTERACTION_TYPES = ['电话', '邮件', '会议', '其他'];
const FOLLOW_UP_STATUSES = [
  '初步接触',
  '需求确认',
  '方案制定',
  '合同谈判',
  '成交',
  '暂停跟进',
];

const EMPTY_FILTERS = { customerId: '', type: '', followUpStatus: '' };

const TYPE_ICON = {
  电话: Phone,
  邮件: Mail,
  会议: Users,
  其他: FileText,
};

const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString('zh-CN') : '-';

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString('zh-CN') : '-';

const buildPageItems = (current, totalPages) => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const items = [1];
  if (current > 3) items.push('start-ellipsis');
  for (
    let page = Math.max(2, current - 1);
    page <= Math.min(totalPages - 1, current + 1);
    page += 1
  ) {
    items.push(page);
  }
  if (current < totalPages - 2) items.push('end-ellipsis');
  items.push(totalPages);
  return items;
};

const FilterSelect = ({ label, value, onChange, children }) => (
  <div className="space-y-1.5">
    <span className="text-xs font-medium text-muted-foreground">{label}</span>
    <Select value={value || ALL} onValueChange={onChange}>
      <SelectTrigger className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>{children}</SelectContent>
    </Select>
  </div>
);

const InteractionPage = () => {
  const [interactions, setInteractions] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [formOpen, setFormOpen] = useState(false);
  const [editingInteraction, setEditingInteraction] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  const loadInteractions = useCallback(
    async (targetPage, activeFilters) => {
      try {
        setLoading(true);
        const result = await cloudbase.app.callFunction({
          name: 'dx_interaction',
          data: {
            action: 'list',
            data: { page: targetPage, limit: PAGE_SIZE, ...activeFilters },
          },
        });

        if (result.result?.success) {
          setInteractions(result.result.data.list);
          setPage(result.result.data.page);
          setTotal(result.result.data.total);
          setTotalPages(result.result.data.totalPages);
        } else {
          toast.error(result.result?.error || '加载互动记录失败');
        }
      } catch (error) {
        toast.error(`加载互动记录失败：${cloudbase.formatCloudError(error)}`);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadInteractions(page, filters);
  }, [page, filters, loadInteractions]);

  useEffect(() => {
    const loadCustomers = async () => {
      try {
        const result = await cloudbase.app.callFunction({
          name: 'dx_customer',
          data: { action: 'list', data: { page: 1, limit: 1000 } },
        });
        if (result.result?.success) setCustomers(result.result.data.list);
      } catch (error) {
        toast.error(`加载客户列表失败：${cloudbase.formatCloudError(error)}`);
      }
    };
    loadCustomers();
  }, []);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value === ALL ? '' : value }));
    setPage(1);
  };

  const handleOpenCreate = () => {
    setEditingInteraction(null);
    setFormOpen(true);
  };

  const handleSaveInteraction = async (formData) => {
    const isEdit = Boolean(editingInteraction);
    try {
      setSaving(true);
      const result = await cloudbase.app.callFunction({
        name: 'dx_interaction',
        data: {
          action: isEdit ? 'update' : 'create',
          data: isEdit
            ? { id: editingInteraction._id, ...formData }
            : formData,
        },
      });

      if (result.result?.success) {
        setFormOpen(false);
        setEditingInteraction(null);
        toast.success(isEdit ? '互动记录已更新' : '互动记录已创建');
        loadInteractions(page, filters);
      } else {
        toast.error(result.result?.error || '保存失败');
      }
    } catch (error) {
      toast.error(`保存失败：${cloudbase.formatCloudError(error)}`);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    try {
      setDeleting(true);
      const result = await cloudbase.app.callFunction({
        name: 'dx_interaction',
        data: { action: 'delete', data: { id: pendingDelete._id } },
      });

      if (result.result?.success) {
        setPendingDelete(null);
        toast.success('互动记录已删除');
        loadInteractions(page, filters);
      } else {
        toast.error(result.result?.error || '删除失败');
      }
    } catch (error) {
      toast.error(`删除失败：${cloudbase.formatCloudError(error)}`);
    } finally {
      setDeleting(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        id: 'customerName',
        header: '客户',
        cell: ({ row }) => (
          <span className="font-medium text-foreground">
            {row.original.customerName}
          </span>
        ),
      },
      {
        accessorKey: 'type',
        header: '类型',
        cell: ({ getValue }) => {
          const type = getValue();
          const Icon = TYPE_ICON[type] ?? FileText;
          return (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Icon className="size-4" />
              {type}
            </span>
          );
        },
      },
      {
        accessorKey: 'content',
        header: '内容',
        cell: ({ getValue }) => (
          <p className="line-clamp-2 max-w-md text-sm">{getValue()}</p>
        ),
      },
      {
        accessorKey: 'followUpStatus',
        header: '跟进状态',
        cell: ({ getValue }) => <CustomerStatusBadge status={getValue()} />,
      },
      {
        accessorKey: 'createTime',
        header: '创建时间',
        cell: ({ getValue }) => (
          <span className="whitespace-nowrap text-muted-foreground">
            {formatDateTime(getValue())}
          </span>
        ),
      },
      {
        accessorKey: 'nextFollowUp',
        header: '下次跟进',
        cell: ({ getValue }) => {
          const value = getValue();
          return value ? (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground">
              <Calendar className="size-4" />
              {formatDate(value)}
            </span>
          ) : (
            <span className="text-muted-foreground/60">-</span>
          );
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <div className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label={`编辑 ${row.original.customerName} 的互动记录`}
              onClick={() => {
                setEditingInteraction(row.original);
                setFormOpen(true);
              }}
            >
              <Pencil />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:text-destructive"
              aria-label={`删除 ${row.original.customerName} 的互动记录`}
              onClick={() => setPendingDelete(row.original)}
            >
              <Trash2 />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const table = useTable({
    features,
    columns,
    data: interactions,
    getRowId: (row) => row._id,
  });

  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">互动记录</h2>
          <p className="text-sm text-muted-foreground">
            记录客户沟通历史与跟进状态，共 {total} 条记录
          </p>
        </div>
        <Button onClick={handleOpenCreate} disabled={customers.length === 0}>
          <Plus />
          新增记录
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FilterSelect
              label="客户"
              value={filters.customerId}
              onChange={(value) => handleFilterChange('customerId', value)}
            >
              <SelectItem value={ALL}>全部客户</SelectItem>
              {customers.map((customer) => (
                <SelectItem key={customer._id} value={customer._id}>
                  {customer.name}
                </SelectItem>
              ))}
            </FilterSelect>

            <FilterSelect
              label="互动类型"
              value={filters.type}
              onChange={(value) => handleFilterChange('type', value)}
            >
              <SelectItem value={ALL}>全部类型</SelectItem>
              {INTERACTION_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </FilterSelect>

            <FilterSelect
              label="跟进状态"
              value={filters.followUpStatus}
              onChange={(value) => handleFilterChange('followUpStatus', value)}
            >
              <SelectItem value={ALL}>全部状态</SelectItem>
              {FOLLOW_UP_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {status}
                </SelectItem>
              ))}
            </FilterSelect>

            <div className="flex items-end">
              <Button
                variant="outline"
                className="w-full"
                disabled={!hasFilters}
                onClick={() => {
                  setFilters(EMPTY_FILTERS);
                  setPage(1);
                }}
              >
                清空筛选
              </Button>
            </div>
          </div>

          {loading && interactions.length === 0 ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : interactions.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MessageSquare />
                </EmptyMedia>
                <EmptyTitle>暂无互动记录</EmptyTitle>
                <EmptyDescription>
                  {hasFilters
                    ? '当前筛选条件下没有匹配的记录'
                    : customers.length === 0
                      ? '先在客户管理中创建客户，再记录沟通内容'
                      : '点击「新增记录」开始记录第一次客户沟通'}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                {!hasFilters && customers.length > 0 && (
                  <Button variant="outline" onClick={handleOpenCreate}>
                    <Plus />
                    新增记录
                  </Button>
                )}
              </EmptyContent>
            </Empty>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    {table.getHeaderGroups().map((headerGroup) => (
                      <TableRow key={headerGroup.id}>
                        {headerGroup.headers.map((header) => (
                          <TableHead key={header.id}>
                            {header.isPlaceholder
                              ? null
                              : <table.FlexRender header={header} />}
                          </TableHead>
                        ))}
                      </TableRow>
                    ))}
                  </TableHeader>
                  <TableBody>
                    {table.getRowModel().rows.map((row) => (
                      <TableRow key={row.id}>
                        {row.getAllCells().map((cell) => (
                          <TableCell key={cell.id}>
                            <table.FlexRender cell={cell} />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <p className="text-sm text-muted-foreground">
                    第 {page} / {totalPages} 页
                  </p>
                  <Pagination className="mx-0 w-auto">
                    <PaginationContent>
                      <PaginationItem>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={page <= 1 || loading}
                          onClick={() => setPage(page - 1)}
                        >
                          上一页
                        </Button>
                      </PaginationItem>
                      {buildPageItems(page, totalPages).map((item) =>
                        typeof item === 'number' ? (
                          <PaginationItem key={item}>
                            <Button
                              variant={item === page ? 'outline' : 'ghost'}
                              size="icon"
                              className="size-8 text-sm"
                              onClick={() => setPage(item)}
                            >
                              {item}
                            </Button>
                          </PaginationItem>
                        ) : (
                          <PaginationItem key={item}>
                            <PaginationEllipsis />
                          </PaginationItem>
                        )
                      )}
                      <PaginationItem>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={page >= totalPages || loading}
                          onClick={() => setPage(page + 1)}
                        >
                          下一页
                        </Button>
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <InteractionForm
        open={formOpen}
        onOpenChange={setFormOpen}
        interaction={editingInteraction}
        customers={customers}
        onSubmit={handleSaveInteraction}
        loading={saving}
      />

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除互动记录？</AlertDialogTitle>
            <AlertDialogDescription>
              将删除「{pendingDelete?.customerName}」的这条
              {pendingDelete?.type}记录，客户的跟进状态不会被回滚。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>取消</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={confirmDelete}
            >
              {deleting && <Loader2 className="animate-spin" />}
              确认删除
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default InteractionPage;
