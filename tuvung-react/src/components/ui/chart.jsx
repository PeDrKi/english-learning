import { createContext, useContext, useId, useMemo } from 'react'
import * as RechartsPrimitive from 'recharts'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

// Cấu hình biểu đồ: { [khoáDữLiệu]: { label, color } }. `color` nên là biến CSS (var(--chart-1)…)
// để biểu đồ tự đổi màu theo giao diện sáng/tối.
const ChartContext = createContext(null)

function useChart() {
  const context = useContext(ChartContext)
  if (!context) throw new Error('useChart phải được dùng bên trong <ChartContainer />')
  return context
}

function ChartContainer({ id, className, children, config, ...props }) {
  const uniqueId = useId()
  const chartId = `chart-${id || uniqueId.replace(/:/g, '')}`
  const value = useMemo(() => ({ config }), [config])
  // Mỗi khoá trong config thành 1 biến CSS --color-<khoá> trên chính khung biểu đồ, để các phần tử
  // recharts bên trong tham chiếu bằng fill="var(--color-<khoá>)". Đặt qua style (không phải thẻ
  // <style> chèn vào trang) để hợp với CSP `style-src` chặt của bản production.
  const colorVars = {}
  for (const [key, item] of Object.entries(config)) {
    if (item.color) colorVars[`--color-${key}`] = item.color
  }

  return (
    <ChartContext.Provider value={value}>
      <div
        data-slot="chart"
        data-chart={chartId}
        style={colorVars}
        className={cn(
          "flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/60 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-layer]:outline-hidden [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted/60 [&_.recharts-sector]:outline-hidden [&_.recharts-surface]:outline-hidden",
          className,
        )}
        {...props}
      >
        <RechartsPrimitive.ResponsiveContainer>{children}</RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  )
}

const ChartTooltip = RechartsPrimitive.Tooltip

function ChartTooltipContent({ active, payload, label, className, labelFormatter, formatter, hideLabel = false }) {
  const { config } = useChart()
  if (!active || !payload?.length) return null

  return (
    <div
      className={cn(
        'grid min-w-32 items-start gap-1.5 rounded-lg border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-xl',
        className,
      )}
    >
      {!hideLabel && <div className="font-semibold">{labelFormatter ? labelFormatter(label, payload) : label}</div>}
      <div className="grid gap-1.5">
        {payload.map((item) => {
          const key = `${item.dataKey || item.name || 'value'}`
          const itemConfig = config[key]
          return (
            <div key={key} className="flex w-full items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-[2px]"
                style={{ backgroundColor: item.color || item.payload?.fill }}
                aria-hidden="true"
              />
              <span className="flex-1 text-muted-foreground">{itemConfig?.label || item.name}</span>
              <span className="font-mono font-medium tabular-nums">
                {formatter ? formatter(item.value, item) : formatNumber(item.value)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

const ChartLegend = RechartsPrimitive.Legend

function ChartLegendContent({ className, payload }) {
  const { config } = useChart()
  if (!payload?.length) return null
  return (
    <div className={cn('flex flex-wrap items-center justify-center gap-4 pt-3', className)}>
      {payload.map((item) => {
        const key = `${item.dataKey || 'value'}`
        return (
          <div key={key} className="flex items-center gap-1.5 text-muted-foreground">
            <span
              className="size-2 shrink-0 rounded-[2px]"
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            />
            {config[key]?.label || item.value}
          </div>
        )
      })}
    </div>
  )
}

export { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent }
