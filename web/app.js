const form = document.querySelector('#query-form');
const questionInput = document.querySelector('#question');
const submitButton = document.querySelector('#submit-button');
const resultsList = document.querySelector('#results');
const notice = document.querySelector('#notice');
const charts = [];

for (const button of document.querySelectorAll('.example')) {
  button.addEventListener('click', () => {
    questionInput.value = button.textContent;
    questionInput.focus();
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const question = questionInput.value.trim();
  if (!question) return;

  setBusy(true);
  notice.hidden = true;

  try {
    const response = await fetch('/api/consulta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || payload.error || `Error HTTP ${response.status}`);

    renderResult(payload);
  } catch (error) {
    notice.textContent = 'No se pudo obtener la respuesta. El webhook de n8n se conecta en el próximo paso. Detalle: ' + error.message;
    notice.hidden = false;
  } finally {
    setBusy(false);
  }
});

function renderResult(payload) {
  const answer = payload.answer ?? payload.respuesta ?? payload.text ?? 'La consulta terminó, pero n8n no devolvió un campo de respuesta reconocido.';
  const card = document.createElement('article');
  card.className = 'result-card';

  const heading = document.createElement('div');
  heading.className = 'result-heading';
  const headingText = document.createElement('div');
  const eyebrow = document.createElement('p');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = 'Resultado';
  const title = document.createElement('h2');
  title.textContent = payload.title || 'Respuesta';
  headingText.append(eyebrow, title);

  const badge = document.createElement('span');
  badge.className = 'result-badge';
  badge.textContent = 'EcoBici';
  heading.append(headingText, badge);

  const answerText = document.createElement('div');
  answerText.className = 'answer-markdown';
  renderMarkdown(answerText, answer);
  card.append(heading, answerText);
  resultsList.prepend(card);

  const chartData = payload.chart || payload.grafica;
  if (chartData && Array.isArray(chartData.labels) && Array.isArray(chartData.datasets)) {
    if (typeof Chart === 'undefined') {
      const dataNote = document.createElement('p');
      dataNote.className = 'data-note';
      dataNote.textContent = 'La respuesta llegó, pero no se pudo cargar la librería para dibujar la gráfica.';
      card.append(dataNote);
    } else {
      const chartWrap = document.createElement('div');
      chartWrap.className = 'chart-wrap';
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-label', 'Gráfica de la consulta');
      canvas.setAttribute('role', 'img');
      chartWrap.append(canvas);
      card.append(chartWrap);

      const colors = ['#9de5bd', '#80b9f1', '#f5c979', '#e79bce', '#a99df5'];
      const datasets = chartData.datasets.map((dataset, index) => ({
        ...dataset,
        backgroundColor: dataset.backgroundColor || colors[index % colors.length],
        borderColor: dataset.borderColor || colors[index % colors.length],
        borderWidth: 2,
        borderRadius: 5,
        tension: 0.32,
        pointRadius: 3,
      }));
      charts.push(new Chart(canvas, {
        type: chartData.type || 'bar',
        data: { labels: chartData.labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { color: '#c2d0dc', usePointStyle: true, boxWidth: 8 } },
            title: { display: Boolean(chartData.title), text: chartData.title, color: '#f2f7fb', font: { size: 13, weight: '600' } },
          },
          scales: {
            x: { ticks: { color: '#9db0c2' }, grid: { color: '#c6dcf014' } },
            y: { beginAtZero: true, ticks: { color: '#9db0c2' }, grid: { color: '#c6dcf014' } },
          },
        },
      }));
    }
  }

  card.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderMarkdown(container, markdown) {
  const source = String(markdown).replace(/\\([*_`#])/g, '$1');

  if (typeof marked === 'undefined' || typeof DOMPurify === 'undefined') {
    container.textContent = source;
    return;
  }

  const html = marked.parse(source, { gfm: true, breaks: true });
  container.innerHTML = DOMPurify.sanitize(html, { USE_PROFILES: { html: true } });
}

function setBusy(busy) {
  submitButton.disabled = busy;
  submitButton.querySelector('span:first-child').textContent = busy ? 'Consultando…' : 'Consultar';
}
