import React from 'react';
import { Card } from 'antd';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface PieChartCardProps {
    title: string;
    data: Array<{ name: string; value: number }>;
    loading?: boolean;
    height?: number;
    colors?: string[];
    showPercentage?: boolean;
    formatTooltip?: (value: any) => string;
}

const DEFAULT_COLORS = ['rgb(var(--c-accent))', 'rgb(var(--c-positive))', 'rgb(var(--c-caution))', 'rgb(var(--c-negative))', 'rgb(var(--c-review))', 'rgb(var(--c-accent-strong))', 'rgb(var(--c-pen))', 'rgb(var(--c-caution))', 'rgb(var(--c-ink-soft))', 'rgb(var(--c-line-strong))'];

const PieChartCard: React.FC<PieChartCardProps> = ({
    title,
    data,
    loading = false,
    height = 300,
    colors = DEFAULT_COLORS,
    showPercentage = true,
    formatTooltip
}) => {
    const renderLabel = (entry: any) => {
        if (!showPercentage) return entry.name;
        const total = data.reduce((sum, item) => sum + item.value, 0);
        const percent = ((entry.value / total) * 100).toFixed(1);
        return `${entry.name} (${percent}%)`;
    };

    return (
        <Card title={title} bordered={false} loading={loading}>
            {data && data.length > 0 ? (
                <ResponsiveContainer width="100%" height={height}>
                    <PieChart>
                        <Pie
                            data={data}
                            cx="50%"
                            cy="50%"
                            labelLine={false}
                            label={renderLabel}
                            outerRadius={80}
                            fill="rgb(var(--c-accent))"
                            dataKey="value"
                        >
                            {data.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                            ))}
                        </Pie>
                        <Tooltip
                            formatter={formatTooltip}
                            contentStyle={{ backgroundColor: 'rgb(var(--c-surface-raised))', border: '1px solid rgb(var(--c-line-strong))' }}
                        />
                        <Legend
                            verticalAlign="bottom"
                            height={36}
                            iconType="circle"
                        />
                    </PieChart>
                </ResponsiveContainer>
            ) : (
                <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgb(var(--c-ink-soft))' }}>
                    No data available
                </div>
            )}
        </Card>
    );
};

export default PieChartCard;
