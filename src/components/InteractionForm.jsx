import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

const INTERACTION_TYPES = ['电话', '邮件', '会议', '其他'];
const FOLLOW_UP_STATUSES = [
  '初步接触',
  '需求确认',
  '方案制定',
  '合同谈判',
  '成交',
  '暂停跟进',
];

const interactionSchema = z.object({
  customerId: z.string().min(1, '请选择客户'),
  type: z.enum(INTERACTION_TYPES),
  content: z
    .string()
    .trim()
    .min(1, '互动内容不能为空')
    .max(1000, '互动内容请控制在 1000 字以内'),
  followUpStatus: z.enum(FOLLOW_UP_STATUSES),
  nextFollowUp: z.string().optional(),
});

const EMPTY_VALUES = {
  customerId: '',
  type: '电话',
  content: '',
  followUpStatus: '初步接触',
  nextFollowUp: '',
};

const toFormValues = (interaction) => {
  if (!interaction) return EMPTY_VALUES;
  return {
    customerId: interaction.customerId ?? '',
    type: INTERACTION_TYPES.includes(interaction.type)
      ? interaction.type
      : '电话',
    content: interaction.content ?? '',
    followUpStatus: FOLLOW_UP_STATUSES.includes(interaction.followUpStatus)
      ? interaction.followUpStatus
      : '初步接触',
    nextFollowUp: interaction.nextFollowUp
      ? new Date(interaction.nextFollowUp).toISOString().slice(0, 10)
      : '',
  };
};

const InteractionForm = ({
  open,
  onOpenChange,
  interaction,
  customers,
  onSubmit,
  loading,
}) => {
  const isEdit = Boolean(interaction);
  const form = useForm({
    resolver: zodResolver(interactionSchema),
    defaultValues: EMPTY_VALUES,
  });

  useEffect(() => {
    if (open) form.reset(toFormValues(interaction));
  }, [open, interaction, form]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? '编辑互动记录' : '新增互动记录'}</DialogTitle>
          <DialogDescription>
            保存后会自动把所选客户的最新跟进状态更新为本条记录的状态。
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="customerId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>客户</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={isEdit}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="请选择客户" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {customers.map((customer) => (
                        <SelectItem key={customer._id} value={customer._id}>
                          {customer.name}
                          {customer.company ? ` · ${customer.company}` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {isEdit ? (
                    <FormDescription>互动记录不支持更换客户。</FormDescription>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>互动类型</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {INTERACTION_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {type}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="followUpStatus"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>跟进状态</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {FOLLOW_UP_STATUSES.map((status) => (
                          <SelectItem key={status} value={status}>
                            {status}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="content"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>互动内容</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={4}
                      placeholder="请描述本次沟通的要点、客户反馈与下一步计划"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="nextFollowUp"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>下次跟进日期</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormDescription>留空表示暂不安排下次跟进。</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                取消
              </Button>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="animate-spin" />}
                {isEdit ? '保存修改' : '创建记录'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default InteractionForm;
