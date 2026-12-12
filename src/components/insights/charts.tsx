import React, { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../../hooks/useTheme';
import {
  bandScale,
  barRects,
  lineScale,
  linePoints,
  pointsToString,
} from '../../utils/insights';

const LABEL_SIZE = 10;

function useWidth() {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w !== width) setWidth(w);
  };
  return { width, onLayout };
}

interface BarChartProps {
  labels: string[];
  values: number[];
  /** Text above a bar. Only the highlighted and the largest bar get one, so 12 bars stay readable. */
  format: (value: number) => string;
  /** Bar drawn in the primary colour, the rest are muted. Defaults to the last one. */
  highlight?: number;
  /** Index of the bar the user tapped. */
  selected?: number | null;
  onSelect?: (index: number) => void;
  height?: number;
  accessibilityLabel?: string;
}

/** Monthly bars: the last month stands out, the others are muted. */
export function MonthlyBarChart({
  labels,
  values,
  format,
  highlight = values.length - 1,
  selected = null,
  onSelect,
  height = 170,
  accessibilityLabel,
}: BarChartProps) {
  const { colors } = useTheme();
  const { width, onLayout } = useWidth();
  const top = 18;
  const bottom = height - 18;

  let maxIdx = -1;
  values.forEach((v, i) => { if (v > 0 && (maxIdx < 0 || v > values[maxIdx]!)) maxIdx = i; });

  const scale = bandScale(values, top, bottom);
  const rects = width ? barRects(values, width, scale) : [];
  const col = values.length ? width / values.length : 0;
  const labelled = new Set<number>([highlight, maxIdx, ...(selected !== null ? [selected] : [])].filter((i) => i >= 0));
  // Every second month label when the columns are narrow.
  const step = col < 26 ? 2 : 1;

  return (
    <View onLayout={onLayout} accessible accessibilityLabel={accessibilityLabel} style={{ height }}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Line x1={0} x2={width} y1={scale.zeroY} y2={scale.zeroY} stroke={colors.separator} strokeWidth={1} />
          {rects.map((r, i) => {
            const active = i === (selected ?? highlight);
            return (
              <Rect
                key={i}
                x={r.x}
                y={r.y}
                width={r.width}
                height={r.height}
                rx={3}
                fill={active ? colors.primary : colors.primaryTint}
                opacity={selected !== null && i !== selected && i !== highlight ? 0.7 : 1}
              />
            );
          })}
          {rects.map((r, i) => (labelled.has(i) ? (
            <SvgText
              key={`v${i}`}
              x={Math.min(Math.max(r.x + r.width / 2, 18), width - 18)}
              y={(values[i]! >= 0 ? r.y : r.y + r.height) + (values[i]! >= 0 ? -4 : 12)}
              fontSize={LABEL_SIZE}
              fontWeight="600"
              fill={colors.text}
              textAnchor="middle"
            >
              {format(values[i]!)}
            </SvgText>
          ) : null))}
          {labels.map((label, i) => (i % step === (values.length - 1) % step ? (
            <SvgText
              key={`l${i}`}
              x={i * col + col / 2}
              y={height - 4}
              fontSize={LABEL_SIZE}
              fill={i === highlight ? colors.text : colors.textSecondary}
              fontWeight={i === highlight ? '600' : '400'}
              textAnchor="middle"
            >
              {label}
            </SvgText>
          ) : null))}
          {onSelect
            ? values.map((_, i) => (
              <Rect key={`h${i}`} x={i * col} y={0} width={col} height={height} fill="transparent" onPress={() => onSelect(i)} />
            ))
            : null}
        </Svg>
      ) : null}
    </View>
  );
}

interface LineChartProps {
  labels: string[];
  values: number[];
  format: (value: number) => string;
  /** Line and end marker colour. */
  color: string;
  height?: number;
  accessibilityLabel?: string;
}

/** Unit price over time: the first and last point carry their value. */
export function PriceLineChart({ labels, values, format, color, height = 140, accessibilityLabel }: LineChartProps) {
  const { colors } = useTheme();
  const { width, onLayout } = useWidth();
  const top = 26;
  const bottom = height - 22;
  const scale = lineScale(values, top, bottom);
  const pts = width ? linePoints(values, width, scale, 28) : [];
  const last = pts.length - 1;
  const step = labels.length > 8 ? 2 : 1;

  return (
    <View onLayout={onLayout} accessible accessibilityLabel={accessibilityLabel} style={{ height }}>
      {width > 0 && pts.length ? (
        <Svg width={width} height={height}>
          <Line x1={0} x2={width} y1={bottom} y2={bottom} stroke={colors.separator} strokeWidth={1} />
          {pts.length > 1 ? (
            <Polyline points={pointsToString(pts)} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ) : null}
          {pts.map((p, i) => (
            <Circle key={i} cx={p.x} cy={p.y} r={i === last ? 4.5 : 3} fill={i === last ? color : colors.surface} stroke={color} strokeWidth={2} />
          ))}
          {[0, last].filter((v, i, a) => a.indexOf(v) === i).map((i) => (
            <SvgText
              key={`v${i}`}
              x={Math.min(Math.max(pts[i]!.x, 34), width - 34)}
              y={pts[i]!.y - 9}
              fontSize={LABEL_SIZE}
              fontWeight="600"
              fill={colors.text}
              textAnchor="middle"
            >
              {format(values[i]!)}
            </SvgText>
          ))}
          {labels.map((label, i) => (i % step === last % step ? (
            <SvgText key={`l${i}`} x={pts[i]!.x} y={height - 5} fontSize={LABEL_SIZE} fill={colors.textSecondary} textAnchor="middle">
              {label}
            </SvgText>
          ) : null))}
        </Svg>
      ) : null}
    </View>
  );
}

interface DaysLateChartProps {
  /** Days against the due date per paid invoice, in issue order. Below zero is early. */
  values: number[];
  labels: string[];
  /** Average line, drawn when known. */
  average?: number | null;
  format: (value: number) => string;
  height?: number;
  accessibilityLabel?: string;
}

/** Thin bars, red when paid late, green when paid early, with the zero line and the average. */
export function DaysLateChart({ values, labels, average = null, format, height = 150, accessibilityLabel }: DaysLateChartProps) {
  const { colors } = useTheme();
  const { width, onLayout } = useWidth();
  const top = 16;
  const bottom = height - 20;
  const withAvg = average === null ? values : [...values, average];
  const scale = bandScale(withAvg, top, bottom);
  const rects = width ? barRects(values, width, scale, 0.45, 2) : [];
  const firstLast = values.length > 1 ? [0, values.length - 1] : [0];

  return (
    <View onLayout={onLayout} accessible accessibilityLabel={accessibilityLabel} style={{ height }}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Line x1={0} x2={width} y1={scale.zeroY} y2={scale.zeroY} stroke={colors.textTertiary} strokeWidth={1} />
          {rects.map((r, i) => (
            <Rect key={i} x={r.x} y={r.y} width={Math.max(r.width, 2)} height={r.height} rx={1.5} fill={values[i]! > 0 ? colors.error : colors.success} />
          ))}
          {average !== null ? (
            <>
              <Line x1={0} x2={width} y1={scale.y(average)} y2={scale.y(average)} stroke={colors.primary} strokeWidth={1} strokeDasharray="4 3" />
              <SvgText x={width} y={scale.y(average) - 3} fontSize={LABEL_SIZE} fill={colors.primaryText} fontWeight="600" textAnchor="end">
                {format(average)}
              </SvgText>
            </>
          ) : null}
          {firstLast.map((i) => (
            <SvgText
              key={`l${i}`}
              x={i === 0 ? 0 : width}
              y={height - 4}
              fontSize={LABEL_SIZE}
              fill={colors.textSecondary}
              textAnchor={i === 0 ? 'start' : 'end'}
            >
              {labels[i]}
            </SvgText>
          ))}
        </Svg>
      ) : null}
    </View>
  );
}
