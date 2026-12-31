import React from 'react'
import Highcharts from 'highcharts'
import PbCircleChart from '../_pb_circle_chart'

const data = [
  { name: 'Facebook', y: 24980 },
  { name: 'YouTube', y: 20000 },
  { name: 'WhatsApp', y: 12500 },
  { name: 'Instagram', y: 9750 },
  { name: 'Tik Tok', y: 8000 },
]

const numberFormatter = (number, decimals, decimalPoint, thousandsSep) => (
  Highcharts.numberFormat(number, decimals, decimalPoint, thousandsSep === '' ? '' : ',')
)

const chartOptions = {
  chart: {
    numberFormatter,
  },
  plotOptions: {
    pie: {
      dataLabels: {
        enabled: true,
        format: '{point.name}: {point.y:,.0f}',
      },
    },
  },
  series: [{ data: data }],
}

const PbCircleChartThousandsSeparator = (props) => (
  <div>
    <PbCircleChart
        options={chartOptions}
        {...props}
    />
  </div>
)

export default PbCircleChartThousandsSeparator
