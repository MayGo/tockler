import { PureComponent } from 'react';
import { VictoryTooltip } from 'victory';
import { gray900 } from '../Timeline/ChartTheme';

interface IProps {
    text?: string;
    width: number;
    innerWidth: number;
    color?: string;
    datum?: { beginDate: number; endDate: number; diff: number };
    theme: { tooltip: { style: { fontSize: number } }; isDark: boolean };
}

export class PieLabel extends PureComponent<IProps> {
    // Victory reads this static to wire the tooltip's events; it is data, not a method call.
    // oxlint-disable-next-line typescript/unbound-method
    public static defaultEvents = VictoryTooltip.defaultEvents;

    public render() {
        const { width, innerWidth, theme } = this.props;

        return (
            <g>
                <VictoryTooltip
                    {...this.props}
                    x={width / 2}
                    y={width / 2 + innerWidth / 2}
                    text={`${this.props.text}`}
                    orientation="top"
                    pointerLength={0}
                    cornerRadius={innerWidth / 2}
                    flyoutWidth={innerWidth}
                    flyoutHeight={innerWidth}
                    style={{ ...theme.tooltip.style, fontSize: 26 }}
                    flyoutStyle={{
                        fill: theme.isDark ? gray900 : 'white',
                        strokeWidth: 0,
                        fillOpacity: 1,
                    }}
                />
            </g>
        );
    }
}
