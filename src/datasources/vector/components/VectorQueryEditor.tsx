import { css, cx } from '@emotion/css';
import { defaultsDeep } from 'lodash';
import React, { PureComponent } from 'react';
import { QueryEditorProps } from '@grafana/data';
import { Combobox, InlineField, InlineFieldRow, InlineSwitch, Input } from '@grafana/ui';
import { isBlank } from '../../../common/utils';
import { Monaco } from '../../../components/monaco';
import { MonacoEditorLazy } from '../../../components/monaco/MonacoEditorLazy';
import { TargetFormat } from '../../../datasources/lib/types';
import { PmapiQueryOptions } from '../../lib/pmapi/types';
import { PCPVectorDataSource } from '../datasource';
import { defaultVectorQuery, VectorOptions, VectorQuery } from '../types';
import { registerLanguage } from './language/PmapiLanguage';

type Props = QueryEditorProps<PCPVectorDataSource, VectorQuery, VectorOptions>;

const FORMAT_OPTIONS = [
    { label: 'Time series', value: TargetFormat.TimeSeries },
    { label: 'Heatmap', value: TargetFormat.Heatmap },
    { label: 'Table', value: TargetFormat.MetricsTable },
];

interface State {
    expr: string;
    format: TargetFormat;
    legendFormat?: string;
    options: PmapiQueryOptions;
    url?: string;
    hostspec?: string;
}

export class VectorQueryEditor extends PureComponent<Props, State> {
    constructor(props: Props) {
        super(props);
        const query = defaultsDeep({}, this.props.query, defaultVectorQuery);
        this.state = {
            expr: query.expr,
            format: Object.values(TargetFormat).includes(query.format as TargetFormat)
                ? (query.format as TargetFormat)
                : TargetFormat.TimeSeries,
            legendFormat: query.legendFormat,
            options: {
                rateConversion: query.options.rateConversion,
                timeUtilizationConversion: query.options.timeUtilizationConversion,
            },
            url: query.url,
            hostspec: query.hostspec,
        };
    }

    onExprChange = (expr: string) => {
        this.setState({ expr }, this.runQuery);
    };

    onLegendFormatChange = (event: React.SyntheticEvent<HTMLInputElement>) => {
        const legendFormat = isBlank(event.currentTarget.value) ? undefined : event.currentTarget.value;
        this.setState({ legendFormat }, this.runQuery);
    };

    onFormatChange = (option?: { value?: TargetFormat }) => {
        const format = option?.value ?? TargetFormat.TimeSeries;
        this.setState({ format }, this.runQuery);
    };

    onURLChange = (event: React.SyntheticEvent<HTMLInputElement>) => {
        const url = isBlank(event.currentTarget.value) ? undefined : event.currentTarget.value;
        this.setState({ url }, this.runQuery);
    };

    onHostspecChange = (event: React.SyntheticEvent<HTMLInputElement>) => {
        const hostspec = isBlank(event.currentTarget.value) ? undefined : event.currentTarget.value;
        this.setState({ hostspec }, this.runQuery);
    };

    onRateConversionChange = (event: React.SyntheticEvent<HTMLInputElement>) => {
        const rateConversion = (event.target as HTMLInputElement).checked;
        this.setState({ options: { ...this.state.options, rateConversion } }, this.runQuery);
    };

    onTimeUtilizationConversionChange = (event: React.SyntheticEvent<HTMLInputElement>) => {
        const timeUtilizationConversion = (event.target as HTMLInputElement).checked;
        this.setState({ options: { ...this.state.options, timeUtilizationConversion } }, this.runQuery);
    };

    getQuery = (): VectorQuery => {
        return {
            // keep Grafana-managed fields (datasource, key, ...): Explore ignores changes of queries without datasource
            ...this.props.query,
            expr: this.state.expr,
            format: this.state.format,
            legendFormat: this.state.legendFormat,
            options: {
                rateConversion: this.state.options.rateConversion,
                timeUtilizationConversion: this.state.options.timeUtilizationConversion,
            },
            url: this.state.url,
            hostspec: this.state.hostspec,
        };
    };

    runQuery = () => {
        this.props.onChange(this.getQuery());
        this.props.onRunQuery();
    };

    getLanguageId = () => {
        // there can be multiple Monaco query editors on the same page, each with
        // a different hostspec and therefore different completions
        const { url, hostspec } = this.props.datasource.getUrlAndHostspec(this.getQuery());
        return `pmapi@${url}@${hostspec}`;
    };

    onEditorWillMount = (monaco: Monaco) => {
        registerLanguage(monaco, this.getLanguageId(), this.props.datasource, this.getQuery);
    };

    render() {
        return (
            <div>
                <MonacoEditorLazy
                    language={this.getLanguageId()}
                    alwaysShowHelpText={true}
                    height="60px"
                    value={this.state.expr}
                    editorWillMount={this.onEditorWillMount}
                    onBlur={this.onExprChange}
                    onSave={this.onExprChange}
                />

                <InlineFieldRow
                    className={cx(
                        css`
                            margin-top: 6px;
                        `
                    )}
                >
                    <InlineField
                        label="Legend"
                        tooltip="Controls the name of the time series, using name or pattern. For example
                            $instance will be replaced with the instance name.
                            Available variables: $metric, $metric0, $instance and $labelName."
                        labelWidth={14}
                    >
                        <Input
                            placeholder="legend format"
                            value={this.state.legendFormat}
                            onChange={this.onLegendFormatChange}
                            onBlur={this.runQuery}
                        />
                    </InlineField>

                    <InlineField label="Format">
                        <Combobox
                            options={FORMAT_OPTIONS}
                            value={this.state.format}
                            onChange={this.onFormatChange}
                        />
                    </InlineField>

                    <InlineField label="Rate Conversion" tooltip="Counter metrics will be converted to a rate">
                        <InlineSwitch
                            value={this.state.options.rateConversion}
                            onChange={this.onRateConversionChange}
                        />
                    </InlineField>

                    <InlineField
                        label="Time Utilization Conversion"
                        tooltip="Time-based counter metrics will be converted to a utilization (for example kernel.all.cpu.user)"
                    >
                        <InlineSwitch
                            value={this.state.options.timeUtilizationConversion}
                            onChange={this.onTimeUtilizationConversionChange}
                        />
                    </InlineField>
                </InlineFieldRow>

                <InlineFieldRow>
                    <InlineField
                        label="URL"
                        tooltip="Override the URL to pmproxy for this panel. Useful in combination with templating."
                        labelWidth={10}
                    >
                        <Input
                            placeholder="override URL"
                            value={this.state.url}
                            onChange={this.onURLChange}
                            onBlur={this.runQuery}
                        />
                    </InlineField>

                    <InlineField
                        label="Host specification"
                        tooltip="Override the host specification for this panel. Useful for monitoring remote hosts through a central pmproxy."
                        labelWidth={18}
                    >
                        <Input
                            placeholder="override host specification"
                            value={this.state.hostspec}
                            onChange={this.onHostspecChange}
                            onBlur={this.runQuery}
                        />
                    </InlineField>
                </InlineFieldRow>
            </div>
        );
    }
}
