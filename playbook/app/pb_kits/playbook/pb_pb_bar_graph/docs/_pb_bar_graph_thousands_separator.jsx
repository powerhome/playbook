import React from 'react'
import Highcharts from 'highcharts'
import PbBarGraph from '../_pb_bar_graph'

const data = [{
  name: 'Installation',
  data: [1475, 2200, 3000, 12654, 16560],
}, {
  name: 'Manufacturing',
  data: [4434, 5240, 8320, 14400, 25000],
}]

const numberFormatter = (number, decimals, decimalPoint, thousandsSep) => (
  Highcharts.numberFormat(number, decimals, decimalPoint, thousandsSep === '' ? '' : ',')
)

const chartOptions = {
  chart: {
    numberFormatter,
  },
  title: { text: 'Solar Employment Growth by Sector' },
  xAxis: {
    categories: ['Jan', 'Feb', 'Mar', 'Apr', 'May'],
  },
  yAxis: {
    title: { text: 'Number of Employees' },
  },
  plotOptions: {
    column: {
      dataLabels: { enabled: true },
    },
  },
  series: data,
}

const PbBarGraphThousandsSeparator = (props) => (
  <div>
    <PbBarGraph
        options={chartOptions}
        {...props}
    />
  </div>
)

export default PbBarGraphThousandsSeparator
