import { D3Scale, Padding, ScalePropType } from 'victory';

export const BAR_WIDTH = 25;

// Side padding keeps the first and last axis labels inside the chart.
export const CHART_PADDING: Padding = { left: 20, top: 0, bottom: 20, right: 20 };

/** About one time label per 72 pixels, so labels never run into each other. */
export const axisTickCount = (width: number | null | undefined) =>
    Math.min(24, Math.max(4, Math.round((width ?? 0) / 72)));

export const CHART_SCALE: {
    x?: ScalePropType | D3Scale;
    y?: ScalePropType | D3Scale;
} = { y: 'time', x: 'linear' };
