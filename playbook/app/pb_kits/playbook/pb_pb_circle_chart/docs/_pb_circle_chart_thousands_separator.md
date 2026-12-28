By default, Highcharts separates thousands with a space (`12 345`). Use one of the approaches below to display a comma (`12,345`) instead. Setting `lang` inside a chart's `options` has no effect, because Highcharts only reads it globally.

**All charts (React and Rails)**

Call `Highcharts.setOptions` once in your application's JavaScript entry file, before any charts render. This applies to all charts using the same Highcharts instance, including charts outside Playbook kits.

```javascript
import Highcharts from 'highcharts'

Highcharts.setOptions({
  lang: {
    thousandsSep: ',',
  },
})
```

**A single chart (React only)**

Pass a `chart.numberFormatter` function through the chart's `options`, as shown in the React example. This customizes number formatting without changing the global Highcharts configuration. The empty string check keeps the separator off numbers that Highcharts leaves ungrouped on purpose, such as years on an axis.

`sanitizeOptions` removes functions, including `chart.numberFormatter`. Use `Highcharts.setOptions` for charts that use that prop.

**Rails**

Rails `options` are passed to the chart as JSON, which cannot include JavaScript functions, so `chart.numberFormatter` is not available. Use `Highcharts.setOptions` in your application's JavaScript entry file instead. The Rails example does not include this global configuration, so it displays the default space.

**Custom format strings**

When a custom label or tooltip `format` string sets a number format, include a comma to show the separator, for example `{point.y:,.0f}`. Data labels that use a plain `{point.y}` do not show a separator.
