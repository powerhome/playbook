import React from 'react'
import Highcharts from 'highcharts'
import PbLineGraph from '../_pb_line_graph'

const data = [{
  name: 'Installation',
  data: [43934, 52503, 57177, 69658, 97031, 119931, 137133, 154175],
}, {
  name: 'Manufacturing',
  data: [4916, 8064, 9742, 19851, 22490, 30282, 38121, 40434],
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
    categories: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'],
  },
  yAxis: {
    title: { text: 'Number of Employees' },
  },
  plotOptions: {
    line: {
      dataLabels: { enabled: true },
    },
  },
  series: data,
}

const PbLineGraphThousandsSeparator = (props) => (
  <div>
    <PbLineGraph
        options={chartOptions}
        {...props}
    />
  </div>
)

export default PbLineGraphThousandsSeparator
