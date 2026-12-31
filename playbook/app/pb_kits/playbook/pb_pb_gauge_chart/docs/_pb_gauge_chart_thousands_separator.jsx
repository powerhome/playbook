import React from 'react'
import Highcharts from 'highcharts'
import PbGaugeChart from '../_pb_gauge_chart'

const data = [{ name: 'Sales to Date', y: 12500 }]

const numberFormatter = (number, decimals, decimalPoint, thousandsSep) => (
  Highcharts.numberFormat(number, decimals, decimalPoint, thousandsSep === '' ? '' : ',')
)

const chartOptions = {
  chart: {
    numberFormatter,
  },
  title: { text: 'Sales Goal' },
  yAxis: {
    min: 0,
    max: 20000,
  },
  series: [{ data: data }],
}

const PbGaugeChartThousandsSeparator = (props) => (
  <div>
    <PbGaugeChart
        options={chartOptions}
        {...props}
    />
  </div>
)

export default PbGaugeChartThousandsSeparator
