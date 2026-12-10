import { Radar } from 'react-chartjs-2'
import { Chart as ChartJS, RadialLinearScale, PointElement, LineElement, Title, Tooltip, Legend } from 'chart.js'

ChartJS.register(RadialLinearScale, PointElement, LineElement, Title, Tooltip, Legend)

const CATEGORY_LABELS = {
  dataSharing:  'Data Sharing',
  thirdParties: 'Third Parties',
  userRights:   'User Rights',
  transparency: 'Transparency',
  security:     'Security'
}

const getGradientColor = (value, min = 0, max = 100) => {
  const t = (value - min) / (max - min)
  if (t < 0.5) {
    const r = 255
    const g = Math.round(255 * (t / 0.5))
    return `rgb(${r},${g},0)`
  }
  const r = Math.round(255 * (1 - (t - 0.5) / 0.5))
  return `rgb(${r},255,0)`
}

export const RadarGraph = ({ categories }) => {
  const keys = Object.keys(CATEGORY_LABELS)
  const labels = keys.map(k => CATEGORY_LABELS[k])
  const data = keys.map(k => categories?.[k]?.score ?? 50)

  const chartData = {
    labels,
    datasets: [{
      label: 'Risk Score',
      data,
      backgroundColor: 'rgba(54, 162, 235, 0.2)',
      borderColor: '#ffffff',
      borderWidth: 3,
      pointRadius: 4,
      pointHoverRadius: 6,
      pointBackgroundColor: data.map(val => getGradientColor(val))
    }]
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      r: {
        pointLabels: {
          color: '#ffffff',
          font: { size: 14 }
        },
        ticks: { display: false },
        grid: { color: 'rgba(255,255,255,0.2)', lineWidth: 2 },
        angleLines: { color: 'rgba(255,255,255,0.2)', lineWidth: 2 },
        min: 0,
        max: 100
      }
    },
    plugins: {
      legend: { labels: { color: '#ffffff' } }
    }
  }

  return (
    <div className="radar-container">
      <Radar options={options} data={chartData} />
    </div>
  )
}
