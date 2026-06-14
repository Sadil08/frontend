---
module: src
affects: []
files: ['src/app/about/page.tsx', 'src/app/admin/analytics/components/BarChartCard.tsx', 'src/app/admin/analytics/components/DataTable.tsx', 'src/app/admin/analytics/components/DateRangeSelector.tsx', 'src/app/admin/analytics/components/ExportButton.tsx', 'src/app/admin/analytics/components/LineChartCard.tsx', 'src/app/admin/analytics/components/MetricCard.tsx', 'src/app/admin/analytics/components/PieChartCard.tsx', 'src/app/admin/analytics/components/RefreshButton.tsx', 'src/app/admin/analytics/page.tsx']
---

# Src Module

## Purpose
This module contains the Next.js application pages and their supporting UI components. It provides a public-facing marketing page (`AboutPage`) and a suite of reusable analytics dashboard components consumed by the admin analytics route.

## Public interfaces

- **`AboutPage`** (`about/page.tsx`) — Client-rendered page rendering a hero section and mission section for the EduApp product; marked `"use client"`.
- **`BarChartCard`** (`components/BarChartCard.tsx`) — Renders a Recharts `BarChart` inside an Ant Design `Card`; accepts `bars` array, optional `layout` (`'horizontal' | 'vertical'`), and optional axis/tooltip formatter callbacks.
- **`DataTable`** (`components/DataTable.tsx`) — Ant Design `Table` wrapper with optional client-side text search (via `searchText` state) and CSV export triggered by a `DownloadOutlined` button.
- **`DateRangeSelector`** (`components/DateRangeSelector.tsx`) — Ant Design `RangePicker` with preset buttons (`week`, `month`, `quarter`, `year`); fires `onRangeChange(startDate, endDate)` callback with ISO date strings; initialises to `defaultRange` on mount via `useEffect`.
- **`ExportButton`** (`components/ExportButton.tsx`) — Fetches analytics data through `analyticsService` (keyed by `type`: `overview | users | revenue | geo | extractions`) and downloads it; manages its own `loading` boolean state.
- **`LineChartCard`** (`components/LineChartCard.tsx`) — Renders a Recharts `LineChart` inside an Ant Design `Card`; accepts a `lines` array with `dataKey`, `name`, and `color` per series.
- **`MetricCard`** (`components/MetricCard.tsx`) — Ant Design `Statistic` inside a `Card`; displays an optional `trend` percentage with `RiseOutlined` (green, ≥ 0) or `FallOutlined` (red, < 0).
- **`PieChartCard`** (`components/PieChartCard.tsx`) — Recharts `PieChart` inside a `Card`; `renderLabel` computes each slice's share as `(value / total * 100).toFixed(1)%` when `showPercentage` is `true`; defaults to `DEFAULT_COLORS` palette of ten hex values.

## Data flow

- Analytics data enters each chart/table component as props (`data: any[]`); no internal fetching occurs in chart components except `ExportButton`, which calls `analyticsService` methods (`getOverview`, and type-specific methods) on user interaction.
- `DateRangeSelector` converts user selections to ISO date strings and surfaces them upward via the `onRangeChange` callback; it does not persist or fetch data itself.
- `DataTable` maintains local `searchText` state to filter the `data` prop client-side before passing filtered rows to Ant Design `Table`.

## Architecture principles

- All chart and table components are purely presentational except `ExportButton`; side-effects are isolated there.
- Every analytics component accepts a `loading` boolean and delegates the loading state to the Ant Design `Card` `loading` prop, ensuring consistent skeleton behaviour.
- `DateRangeSelector` suppresses the exhaustive-deps ESLint warning (`// eslint-disable-line react-hooks/exhaustive-deps`) on its mount effect — `handlePresetClick` is intentionally excluded from the dependency array.
- `PieChartCard` defaults to a fixed ten-colour palette (`DEFAULT_COLORS`) when no `colors` prop is supplied, ensuring visual consistency across instances.

## Dependencies

- **Internal:** `@/services/analyticsService` (used by `ExportButton` for data fetching)
- **External:** `react`, `antd`, `@ant-design/icons`, `recharts`, `dayjs`

## Known gaps / TODOs

- `src/app/admin/analytics/components/RefreshButton.tsx` and `src/app/admin/analytics/page.tsx` are listed in the file manifest but were not supplied — their interfaces and behaviour are unknown.
- `ExportButton.handleExport` source is truncated; the full `switch` cases for `users`, `revenue`, `geo`, and `extractions` types and the actual file-download mechanism are not visible.
- `BarChartCard` and `DataTable` source is also truncated; the vertical-layout rendering path and the export/filter logic are not fully specified.
- `data` props are typed as `any[]` throughout, providing no compile-time safety on chart data shape.