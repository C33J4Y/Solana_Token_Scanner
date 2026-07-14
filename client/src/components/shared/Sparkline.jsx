import { LineChart, Line, ResponsiveContainer } from 'recharts';

export default function Sparkline({ data = [], color = '#00f0ff', height = 30 }) {
  if (!data || data.length < 2) {
    return <div style={{ height }} className="flex items-center justify-center text-text-muted text-[10px]">—</div>;
  }

  const chartData = data.map((value, i) => ({ v: value, i }));
  const isPositive = data[data.length - 1] >= data[0];
  const strokeColor = isPositive ? '#00ff88' : '#ff3355';

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={chartData}>
        <Line
          type="monotone"
          dataKey="v"
          stroke={color === 'auto' ? strokeColor : color}
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
