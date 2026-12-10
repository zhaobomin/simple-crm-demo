import { useCallback, useEffect, useMemo, useState } from 'react';
import { tableFeatures, useTable } from '@tanstack/react-table';
import { Loader2, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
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
import CustomerForm from '@/components/CustomerForm';
import cloudbase from '@/utils/cloudbase';

const PAGE_SIZE = 10;

const features = tableFeatures({});

const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString('zh-CN') : '-';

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

const CustomerPage = () => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [keyword, setKeyword] = useState('');
  const [appliedKeyword, setAppliedKeyword] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  const loadCustomers = useCallback(async (targetPage, searchKeyword) => {
    try {
      setLoading(true);
      const result = await cloudbase.app.callFunction({
        name: 'dx_customer',
        data: {
          action: 'list',
          data: { page: targetPage, limit: PAGE_SIZE, keyword: searchKeyword },
        },
      });

      if (result.result?.success) {
        setCustomers(result.result.data.list);
        setPage(result.result.data.page);
        setTotal(result.result.data.total);
        setTotalPages(result.result.data.totalPages);
      } else {
        toast.error(result.result?.error || '加载客户列表失败');
      }
    } catch (error) {
      toast.error(`加载客户列表失败：${cloudbase.formatCloudError(error)}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers(page, appliedKeyword);
  }, [page, appliedKeyword, loadCustomers]);

  const handleSearch = () => {
    setAppliedKeyword(keyword.trim());
    setPage(1);
  };

  const handleSaveCustomer = async (formData) => {
    const isEdit = Boolean(editingCustomer);
    try {
      setSaving(true);
      const result = await cloudbase.app.callFunction({
        name: 'dx_customer',
        data: {
          action: isEdit ? 'update' : 'create',
          data: isEdit ? { id: editingCustomer._id, ...formData } : formData,
        },
      });

      if (result.result?.success) {
        setFormOpen(false);
        setEditingCustomer(null);
        toast.success(isEdit ? '客户信息已更新' : '客户已创建');
        loadCustomers(page, appliedKeyword);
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
        name: 'dx_customer',
        data: { action: 'delete', data: { id: pendingDelete._id } },
      });

      if (result.result?.success) {
        setPendingDelete(null);
        toast.success('客户已删除');
        loadCustomers(page, appliedKeyword);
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
        accessorKey: 'name',
        header: '客户',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground">{row.original.name}</span>
            {row.original.position && (
              <Badge variant="secondary">{row.original.position}</Badge>
            )}
          </div>
        ),
      },
      {
        id: 'contact',
        header: '联系方式',
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <div>{row.original.phone}</div>
            {row.original.email && (
              <div className="text-muted-foreground">{row.original.email}</div>
            )}
          </div>
        ),
      },
      {
        id: 'company',
        header: '公司 / 地址',
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <div>{row.original.company || '-'}</div>
            {row.original.address && (
              <div className="text-muted-foreground">{row.original.address}</div>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'createTime',
        header: '创建时间',
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {formatDateTime(row.original.createTime)}
          </span>
        ),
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
              aria-label={`编辑 ${row.original.name}`}
              onClick={() => {
                setEditingCustomer(row.original);
                setFormOpen(true);
              }}
            >
              <Pencil />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:text-destructive"
              aria-label={`删除 ${row.original.name}`}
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
    data: customers,
    getRowId: (row) => row._id,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">客户管理</h2>
          <p className="text-sm text-muted-foreground">
            维护客户的联系方式与公司信息，共 {total} 位客户
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingCustomer(null);
            setFormOpen(true);
          }}
        >
          <Plus />
          新增客户
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && handleSearch()}
              placeholder="搜索姓名、电话或公司，回车确认"
              className="pl-9"
            />
          </div>

          {loading && customers.length === 0 ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : customers.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users />
                </EmptyMedia>
                <EmptyTitle>暂无客户</EmptyTitle>
                <EmptyDescription>
                  {appliedKeyword
                    ? `没有找到与「${appliedKeyword}」匹配的客户`
                    : '点击「新增客户」开始建立你的客户档案'}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                {!appliedKeyword && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setEditingCustomer(null);
                      setFormOpen(true);
                    }}
                  >
                    <Plus />
                    新增客户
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

      <CustomerForm
        open={formOpen}
        onOpenChange={setFormOpen}
        customer={editingCustomer}
        onSubmit={handleSaveCustomer}
        loading={saving}
      />

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除客户？</AlertDialogTitle>
            <AlertDialogDescription>
              将删除客户「{pendingDelete?.name}」，该客户的互动记录不会被自动清理。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>取消</AlertDialogCancel>
            <Button variant="destructive" disabled={deleting} onClick={confirmDelete}>
              {deleting && <Loader2 className="animate-spin" />}
              确认删除
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default CustomerPage;
