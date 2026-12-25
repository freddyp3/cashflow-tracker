/**
 * Reusable line chart component for time-series stats data using Recharts.
 * Renders the configured lines filtered by the `series` prop
 * (revenue/profit/cost toggles live in the page). X-axis formats dates as
 * "Mon 'YY" (monthly) or "Mon D" (daily). Tooltip shows CAD amounts.
 * When `data` changes the lines morph from their previous shape.
 */
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { EmptyState, formatMoney } from '../ui';
import type { Row } from '../../api/stats';
import useReducedMotion from '../globe/useReducedMotion';

export type SeriesKey = 'revenue' | 'profit' | 'cost';

interface LineConfig {
  dataKey: string;
  color: string;
  name: string;
}

interface Props {
  data: Row[];
  xKey: string;
  lines: LineConfig[];
  series?: SeriesKey[];
  title: string;
  granularity?: 'month' | 'day';
}

/** Parses 'YYYY-MM-DD' as a local date; `new Date` would read it as UTC and shift it back a day west of Greenwich. */
const parseDay = (val: string) => new Date(`${val}T00:00:00`);

export default function TimeSeriesChart({ data, xKey, lines, series, title, granularity = 'month' }: Props) {
  const reducedMotion = useReducedMotion();

  if (data.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">{title}</h3>
        <EmptyState title="No data for these filters" />
      </div>
    );
  }

  const visible = series ? lines.filter((l) => series.includes(l.name.toLowerCase() as SeriesKey)) : lines;

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-700 mb-4">{title}</h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis
            dataKey={xKey}
            tick={{ fontSize: 12, fill: '#6b7280' }}
            tickFormatter={(val: string) => {
              if (!val) return '';
              const d = parseDay(val);
              return granularity === 'day'
                ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                : d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
            }}
          />
          <YAxis tick={{ fontSize: 12, fill: '#6b7280' }} />
          <Tooltip
            contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }}
            formatter={(value: number | undefined) => value != null ? [formatMoney(value)] : ['']}
            labelFormatter={(label) => {
              const d = parseDay(String(label));
              return granularity === 'day'
                ? d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
                : d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {visible.map((line) => (
            <Line
              key={line.dataKey}
              type="monotone"
              dataKey={line.dataKey}
              stroke={line.color}
              name={line.name}
              strokeWidth={2}
              dot={{ r: 3 }}
              isAnimationActive={!reducedMotion}
              animationDuration={700}
              animationEasing="ease-in-out"
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
