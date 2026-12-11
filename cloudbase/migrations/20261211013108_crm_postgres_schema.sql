-- CRM 关系型表结构：把原来的文档型集合落成带约束的 PG 表

CREATE TABLE public.dx_customers (
  id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name                  TEXT        NOT NULL,
  phone                 TEXT        NOT NULL,
  email                 TEXT        NOT NULL DEFAULT '',
  company               TEXT        NOT NULL DEFAULT '',
  position              TEXT        NOT NULL DEFAULT '',
  address               TEXT        NOT NULL DEFAULT '',
  notes                 TEXT        NOT NULL DEFAULT '',
  last_follow_up_status TEXT,
  last_interaction_time TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX dx_customers_phone_key ON public.dx_customers (phone);
CREATE INDEX dx_customers_created_at_idx ON public.dx_customers (created_at DESC);
CREATE INDEX dx_customers_status_idx ON public.dx_customers (last_follow_up_status);

CREATE TABLE public.dx_interactions (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id      BIGINT      NOT NULL REFERENCES public.dx_customers (id) ON DELETE CASCADE,
  type             TEXT        NOT NULL,
  content          TEXT        NOT NULL,
  follow_up_status TEXT        NOT NULL DEFAULT '初步接触',
  next_follow_up   TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX dx_interactions_customer_idx ON public.dx_interactions (customer_id, created_at DESC);
CREATE INDEX dx_interactions_created_at_idx ON public.dx_interactions (created_at DESC);

-- 列表页需要客户名，用视图固定 join，云函数不必回查客户表
CREATE VIEW public.dx_v_interactions AS
SELECT i.id,
       i.customer_id,
       i.type,
       i.content,
       i.follow_up_status,
       i.next_follow_up,
       i.created_at,
       i.updated_at,
       c.name AS customer_name
FROM public.dx_interactions i
JOIN public.dx_customers c ON c.id = i.customer_id;

-- 行业仍由公司名关键字归类（原逻辑搬到 SQL），等表单真收行业字段再改列
CREATE VIEW public.dx_v_industry AS
SELECT CASE
         WHEN company ~ '科技|技术|软件' THEN '科技行业'
         WHEN company ~ '金融|银行|投资' THEN '金融行业'
         WHEN company ~ '教育|培训|学校' THEN '教育行业'
         WHEN company ~ '医疗|医院|健康' THEN '医疗行业'
         WHEN company ~ '制造|工厂|生产' THEN '制造业'
         ELSE '其他'
       END AS label,
       COUNT(*)::BIGINT AS value
FROM public.dx_customers
GROUP BY 1;

CREATE VIEW public.dx_v_follow_up AS
SELECT COALESCE(NULLIF(last_follow_up_status, ''), '未跟进') AS label,
       COUNT(*)::BIGINT AS value
FROM public.dx_customers
GROUP BY 1;

CREATE VIEW public.dx_v_interaction_type AS
SELECT COALESCE(NULLIF(type, ''), '其他') AS label,
       COUNT(*)::BIGINT AS value
FROM public.dx_interactions
GROUP BY 1;

-- 图表按月展示，切桶统一走东八区，避免跨月边界按 UTC 归错
CREATE VIEW public.dx_v_customer_growth AS
SELECT to_char(created_at AT TIME ZONE 'Asia/Shanghai', 'YYYY-MM') AS label,
       COUNT(*)::BIGINT AS value
FROM public.dx_customers
GROUP BY 1;

CREATE VIEW public.dx_v_dashboard AS
SELECT (SELECT COUNT(*) FROM public.dx_customers)::BIGINT                                        AS total_customers,
       (SELECT COUNT(*) FROM public.dx_interactions)::BIGINT                                     AS total_interactions,
       (SELECT COUNT(*) FROM public.dx_customers
         WHERE created_at >= (date_trunc('month', now() AT TIME ZONE 'Asia/Shanghai'))
                              AT TIME ZONE 'Asia/Shanghai')::BIGINT                              AS new_customers_this_month,
       (SELECT COUNT(*) FROM public.dx_customers
         WHERE last_follow_up_status = '成交')::BIGINT                                           AS deal_closed_customers;

-- 只放行 service_role：数据访问必须经云函数，公钥与登录态都读不到这两张表
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dx_customers, public.dx_interactions TO service_role;
GRANT SELECT ON public.dx_v_interactions,
                public.dx_v_industry,
                public.dx_v_follow_up,
                public.dx_v_interaction_type,
                public.dx_v_customer_growth,
                public.dx_v_dashboard TO service_role;
