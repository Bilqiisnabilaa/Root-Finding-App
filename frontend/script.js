const API_URL = '/api';
let currentChart = null;

// Theme Toggle
const themeToggleBtn = document.getElementById('theme-toggle');
const root = document.documentElement;

// Check system preference
if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    root.setAttribute('data-theme', 'dark');
    themeToggleBtn.textContent = '☀️';
}

themeToggleBtn.addEventListener('click', () => {
    const currentTheme = root.getAttribute('data-theme');
    if (currentTheme === 'dark') {
        root.removeAttribute('data-theme');
        themeToggleBtn.textContent = '🌙';
    } else {
        root.setAttribute('data-theme', 'dark');
        themeToggleBtn.textContent = '☀️';
    }
    // Redraw chart to match theme if it exists
    if (currentChart) {
        updateChartTheme();
    }
});

// Tab Switching
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        // Remove active class from all
        tabBtns.forEach(b => b.classList.remove('active'));
        tabContents.forEach(c => c.classList.remove('active'));
        
        // Add active to clicked
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).classList.add('active');
    });
});

// Form Submission
const form = document.getElementById('calc-form');
const submitBtn = document.getElementById('submit-btn');
const alertContainer = document.getElementById('alert-container');
const resultsContainer = document.getElementById('results-container');
const tablesWrapper = document.getElementById('tables-wrapper');
const stepsWrapper = document.getElementById('steps-wrapper');

let currentData = null; // Store current payload for exports

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Clear alerts & results
    alertContainer.innerHTML = '';
    resultsContainer.classList.add('hidden');
    tablesWrapper.innerHTML = '';
    if (stepsWrapper) stepsWrapper.innerHTML = '';
    
    // Change button state
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span style="display:inline-block; animation: spin 1s linear infinite;">⏳</span> Menghitung...';

    const payload = {
        function: document.getElementById('function').value,
        a: parseFloat(document.getElementById('a_val').value),
        b: parseFloat(document.getElementById('b_val').value),
        tolerance: parseFloat(document.getElementById('tol_val').value),
        max_iter: parseInt(document.getElementById('max_iter').value),
        method: document.getElementById('method').value
    };
    
    currentData = payload; // Save for export

    try {
        const response = await fetch(`${API_URL}/calculate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || 'Terjadi kesalahan saat menghitung.');
        }
        
        // Convert Python's ** exponent back to ^ for better UI readability
        if (data.expression) {
            data.expression = data.expression.replace(/\*\*/g, '^');
        }

        renderResults(data, payload);
        renderChart(data, payload);
        resultsContainer.classList.remove('hidden');

        // Scroll to results
        resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
        
        // Show success alert
        showAlert(`Fungsi terdeteksi: f(x) = ${data.expression}`, 'success');

    } catch (error) {
        showAlert(error.message, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '🚀 Hitung Akar Sekarang';
    }
});

function showAlert(message, type = 'error') {
    const div = document.createElement('div');
    div.className = `alert ${type === 'error' ? 'alert-error' : 'alert-success'}`;
    div.innerHTML = type === 'error' ? `⚠️ <b>Error:</b> ${message}` : `✅ <b>Sukses:</b> ${message}`;
    alertContainer.appendChild(div);
}

function renderResults(data, payload) {
    if (data.bisection) {
        tablesWrapper.appendChild(createMethodSection('Bisection Method', data.bisection));
        if (stepsWrapper) stepsWrapper.appendChild(createStepsSection('Bisection Method', data.bisection, 'Bisection'));
    }
    if (data.regula_falsi) {
        tablesWrapper.appendChild(createMethodSection('Regula Falsi Method', data.regula_falsi));
        if (stepsWrapper) stepsWrapper.appendChild(createStepsSection('Regula Falsi Method', data.regula_falsi, 'Regula Falsi'));
    }
}

function createMethodSection(title, results) {
    const section = document.createElement('div');
    section.className = 'method-section';
    
    if (results.length === 0) return section;

    const lastIter = results[results.length - 1];
    const root = lastIter.c.toFixed(6);
    const iter = lastIter['Iterasi'];
    const error = lastIter['Error'].toFixed(6);

    // Create Summary Card
    const cardHTML = `
        <h3>🔹 ${title}</h3>
        <div class="result-card">
            <div class="label">Akar Ditemukan:</div>
            <div class="value">${root}</div>
            <hr class="divider" style="margin: 10px 0;">
            <div style="font-size: 0.9rem"><b>Iterasi:</b> ${iter} | <b>Error:</b> ${error}</div>
        </div>
    `;

    // Create Table
    let tableHTML = `
        <div class="table-container">
            <table>
                <thead>
                    <tr>
                        <th>Iter</th>
                        <th>a</th>
                        <th>b</th>
                        <th>c</th>
                        <th>f(a)</th>
                        <th>f(b)</th>
                        <th>f(c)</th>
                        <th>Error</th>
                    </tr>
                </thead>
                <tbody>
    `;

    results.forEach(row => {
        tableHTML += `
            <tr>
                <td>${row['Iterasi']}</td>
                <td>${row['a'].toFixed(6)}</td>
                <td>${row['b'].toFixed(6)}</td>
                <td>${row['c'].toFixed(6)}</td>
                <td>${row['f(a)'].toFixed(6)}</td>
                <td>${row['f(b)'].toFixed(6)}</td>
                <td>${row['f(c)'].toFixed(6)}</td>
                <td>${row['Error'].toFixed(6)}</td>
            </tr>
        `;
    });

    tableHTML += `</tbody></table></div>`;
    
    section.innerHTML = cardHTML + tableHTML;
    return section;
}

function createStepsSection(title, results, type) {
    const section = document.createElement('div');
    section.className = 'method-section';
    
    if (results.length === 0) return section;

    let html = `
        <h3>🔹 Langkah ${title}</h3>
        <div class="steps-container" style="max-height: 600px; overflow-y: auto; padding-right: 10px;">
    `;
    
    results.forEach((row, index) => {
        let formulaC = type === 'Bisection' 
            ? katex.renderToString(`c = \\frac{a + b}{2} = \\frac{${row.a.toFixed(4)} + ${row.b.toFixed(4)}}{2} = \\mathbf{${row.c.toFixed(6)}}`, {throwOnError: false})
            : katex.renderToString(`c = \\frac{a \\cdot f(b) - b \\cdot f(a)}{f(b) - f(a)} = \\frac{(${row.a.toFixed(4)})(${row['f(b)'].toFixed(4)}) - (${row.b.toFixed(4)})(${row['f(a)'].toFixed(4)})}{${row['f(b)'].toFixed(4)} - (${row['f(a)'].toFixed(4)})} = \\mathbf{${row.c.toFixed(6)}}`, {throwOnError: false, displayMode: true});
            
        let fa_fc = row['f(a)'] * row['f(c)'];
        let signCheck = fa_fc < 0 
            ? katex.renderToString(`f(a) \\cdot f(c) = ${fa_fc.toFixed(6)} < 0 \\implies b_{baru} = c = ${row.c.toFixed(6)} \\text{ (a tetap)}`, {throwOnError: false})
            : (fa_fc > 0 ? katex.renderToString(`f(a) \\cdot f(c) = ${fa_fc.toFixed(6)} > 0 \\implies a_{baru} = c = ${row.c.toFixed(6)} \\text{ (b tetap)}`, {throwOnError: false}) : katex.renderToString(`f(a) \\cdot f(c) = 0 \\implies \\text{Akar ditemukan!}`, {throwOnError: false}));

        html += `
        <div class="result-card" style="margin-bottom: 15px; padding: 20px;">
            <h4 style="color: var(--primary-color); margin-bottom: 15px; border-bottom: 1px solid var(--border-color); padding-bottom: 5px;">Iterasi ${row['Iterasi']}</h4>
            <div style="line-height: 2; font-size: 1rem; overflow-x: auto;">
                <div><b>1. Tentukan batas:</b> ${katex.renderToString(`a = ${row.a.toFixed(6)}, \\; b = ${row.b.toFixed(6)}`, {throwOnError: false})}</div>
                <div><b>2. Evaluasi fungsi:</b> ${katex.renderToString(`f(a) = ${row['f(a)'].toFixed(6)}, \\; f(b) = ${row['f(b)'].toFixed(6)}`, {throwOnError: false})}</div>
                <div><b>3. Hitung nilai $c$:</b></div>
                <div style="padding-left: 20px; margin: 10px 0; overflow-x: auto;">${formulaC}</div>
                <div><b>4. Evaluasi $f(c)$:</b> ${katex.renderToString(`f(c) = ${row['f(c)'].toFixed(6)}`, {throwOnError: false})}</div>
                <div><b>5. Error saat ini:</b> ${katex.renderToString(`|\\varepsilon| = ${row['Error'].toFixed(6)}`, {throwOnError: false})}</div>
                <div style="margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--border-color);">
                    <b>6. Penentuan selang berikutnya:</b> 
                    <div style="padding-left: 20px; margin-top: 5px;">
                        ${index < results.length - 1 ? signCheck : `<span style="color: var(--success-color); font-weight: bold;">Kondisi Berhenti Terpenuhi! Akar pada ${katex.renderToString(`c = ${row.c.toFixed(6)}`, {throwOnError: false})}</span>`}
                    </div>
                </div>
            </div>
        </div>`;
    });
    
    html += `</div>`;
    section.innerHTML = html;
    return section;
}

function renderChart(data, payload) {
    const ctx = document.getElementById('resultChart').getContext('2d');
    if (currentChart) {
        currentChart.destroy();
    }

    const isDark = root.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#e0e0e0' : '#2c3e50';
    const gridColor = isDark ? '#444444' : '#ecf0f1';

    let fa = 0;
    let fb = 0;
    if (data.bisection && data.bisection.length > 0) {
        fa = data.bisection[0]['f(a)'];
        fb = data.bisection[0]['f(b)'];
    } else if (data.regula_falsi && data.regula_falsi.length > 0) {
        fa = data.regula_falsi[0]['f(a)'];
        fb = data.regula_falsi[0]['f(b)'];
    }

    let datasets = [];

    // 1. Kurva f(x)
    if (data.graph_points && data.graph_points.length > 0) {
        datasets.push({
            type: 'scatter',
            label: 'Kurva f(x)',
            data: data.graph_points,
            borderColor: '#3498db',
            backgroundColor: 'transparent',
            showLine: true,
            pointRadius: 0,
            borderWidth: 2
        });
    }

    // 2. Garis Batas Bawah (a)
    datasets.push({
        type: 'scatter',
        label: 'Batas bawah (a)',
        data: [{x: payload.a, y: 0}, {x: payload.a, y: fa}],
        borderColor: '#95a5a6',
        showLine: true,
        pointRadius: 0,
        borderWidth: 2,
        borderDash: [5, 5]
    });
    
    // 3. Garis Batas Atas (b)
    datasets.push({
        type: 'scatter',
        label: 'Batas atas (b)',
        data: [{x: payload.b, y: 0}, {x: payload.b, y: fb}],
        borderColor: '#95a5a6',
        showLine: true,
        pointRadius: 0,
        borderWidth: 2,
        borderDash: [5, 5]
    });

    // 4. Titik nilai fungsi pada batas
    datasets.push({
        type: 'scatter',
        label: 'Nilai f(a) & f(b)',
        data: [{x: payload.a, y: fa}, {x: payload.b, y: fb}],
        backgroundColor: '#95a5a6',
        pointRadius: 6,
        pointHoverRadius: 8
    });

    // 5. Titik Akar
    if (data.bisection) {
        let last = data.bisection[data.bisection.length - 1];
        datasets.push({
            type: 'scatter',
            label: 'Akar Bisection',
            data: [{x: last.c, y: 0, fc: last['f(c)']}],
            backgroundColor: '#e74c3c',
            pointRadius: 10,
            pointHoverRadius: 12
        });
    }
    if (data.regula_falsi) {
        let last = data.regula_falsi[data.regula_falsi.length - 1];
        datasets.push({
            type: 'scatter',
            label: 'Akar Regula Falsi',
            data: [{x: last.c, y: 0, fc: last['f(c)']}],
            backgroundColor: '#2ecc71',
            pointRadius: 10,
            pointHoverRadius: 12
        });
    }

    // 6. Garis y=0
    datasets.push({
        type: 'scatter',
        label: 'Garis y = 0',
        data: [{x: data.graph_points[0].x, y: 0}, {x: data.graph_points[data.graph_points.length-1].x, y: 0}],
        borderColor: isDark ? '#ffffff' : '#000000',
        backgroundColor: 'transparent',
        showLine: true,
        pointRadius: 0,
        borderWidth: 1,
        borderDash: [5, 5]
    });

    currentChart = new Chart(ctx, {
        data: {
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: {
                    title: { display: true, text: 'Sumbu X', color: textColor },
                    grid: { color: gridColor },
                    ticks: { color: textColor },
                    type: 'linear',
                    position: 'bottom'
                },
                y: {
                    title: { display: true, text: 'Sumbu Y (f(x))', color: textColor },
                    grid: { color: gridColor },
                    ticks: { color: textColor }
                }
            },
            animation: {
                onComplete: function() {
                    const chartCtx = this.ctx;
                    chartCtx.textAlign = 'center';
                    chartCtx.font = 'bold 12px Inter';
                    
                    let roots = [];
                    this.data.datasets.forEach((dataset, i) => {
                        if (dataset.label.includes('Akar Bisection') || dataset.label.includes('Akar Regula Falsi')) {
                            const meta = this.getDatasetMeta(i);
                            meta.data.forEach((point, index) => {
                                roots.push({
                                    x: dataset.data[index].x,
                                    fc: dataset.data[index].fc,
                                    px: point.x,
                                    py: point.y,
                                    type: dataset.label.includes('Bisection') ? 'Bisection' : 'Regula Falsi',
                                    color: dataset.backgroundColor
                                });
                            });
                        }
                    });

                    // Jika akar berdekatan (selisih < 0.001) gabungkan label
                    if (roots.length === 2 && Math.abs(roots[0].x - roots[1].x) < 0.001) {
                        const px = (roots[0].px + roots[1].px) / 2;
                        const py = roots[0].py;
                        
                        // Gambar leader line
                        chartCtx.beginPath();
                        chartCtx.moveTo(px, py - 12);
                        chartCtx.lineTo(px, py - 25);
                        chartCtx.strokeStyle = isDark ? '#aaaaaa' : '#555555';
                        chartCtx.lineWidth = 1;
                        chartCtx.stroke();

                        chartCtx.fillStyle = isDark ? '#ffffff' : '#2c3e50';
                        chartCtx.textBaseline = 'bottom';
                        chartCtx.font = 'bold 12px Inter';
                        chartCtx.fillText(`Akar ≈ ${roots[0].x.toFixed(6)}`, px, py - 46);
                        chartCtx.font = 'normal 11px Inter';
                        chartCtx.fillText(`f(x) ≈ ${roots[0].fc.toFixed(6)}`, px, py - 34);
                        chartCtx.font = 'italic 10px Inter';
                        chartCtx.fillText(`(Bisection & Regula Falsi identik)`, px, py - 22);
                    } else {
                        roots.forEach(r => {
                            let yPos, lineToY, textY1, textY2;
                            if (r.type === 'Bisection') {
                                yPos = r.py - 12;
                                lineToY = r.py - 25;
                                textY1 = r.py - 40;
                                textY2 = r.py - 27;
                                chartCtx.textBaseline = 'bottom';
                            } else {
                                yPos = r.py + 12;
                                lineToY = r.py + 25;
                                textY1 = r.py + 27;
                                textY2 = r.py + 40;
                                chartCtx.textBaseline = 'top';
                            }
                            
                            // Gambar leader line
                            chartCtx.beginPath();
                            chartCtx.moveTo(r.px, yPos);
                            chartCtx.lineTo(r.px, lineToY);
                            chartCtx.strokeStyle = r.color;
                            chartCtx.lineWidth = 1;
                            chartCtx.stroke();
                            
                            chartCtx.fillStyle = isDark ? '#ffffff' : '#2c3e50';
                            chartCtx.font = 'bold 12px Inter';
                            chartCtx.fillText(`${r.type}: x = ${r.x.toFixed(6)}`, r.px, textY1);
                            chartCtx.font = 'normal 11px Inter';
                            chartCtx.fillText(`f(x) = ${r.fc.toFixed(6)}`, r.px, textY2);
                        });
                    }
                }
            },
            plugins: {
                title: {
                    display: true,
                    text: 'Grafik Fungsi f(x) dan Hasil Pencarian Akar',
                    color: textColor,
                    font: { size: 18, family: 'Inter', weight: 'bold' },
                    padding: { bottom: 5 }
                },
                subtitle: {
                    display: true,
                    text: 'Visualisasi kurva fungsi, batas interval, dan hasil aproksimasi akar menggunakan metode Bisection dan Regula Falsi.',
                    color: textColor,
                    font: { size: 13, family: 'Inter', weight: 'normal' },
                    padding: { bottom: 20 }
                },
                legend: { 
                    display: true,
                    labels: { color: textColor } 
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            if (context.dataset.label.includes('Akar Bisection') || context.dataset.label.includes('Akar Regula Falsi')) {
                                let method = context.dataset.label.includes('Bisection') ? 'Bisection' : 'Regula Falsi';
                                return [
                                    `Metode : ${method}`,
                                    `x      : ${context.parsed.x.toFixed(6)}`,
                                    `f(x)   : ${context.raw.fc.toFixed(6)}`
                                ];
                            }
                            return `${context.dataset.label}: x=${context.parsed.x.toFixed(4)}, y=${context.parsed.y.toFixed(4)}`;
                        }
                    }
                }
            }
        }
    });
}

function updateChartTheme() {
    if (!currentChart) return;
    const isDark = root.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#e0e0e0' : '#2c3e50';
    const gridColor = isDark ? '#444444' : '#ecf0f1';
    
    currentChart.options.scales.x.title.color = textColor;
    currentChart.options.scales.x.grid.color = gridColor;
    currentChart.options.scales.x.ticks.color = textColor;
    
    currentChart.options.scales.y.title.color = textColor;
    currentChart.options.scales.y.grid.color = gridColor;
    currentChart.options.scales.y.ticks.color = textColor;
    
    currentChart.update();
}

// Export Handlers
document.getElementById('btn-export-excel').addEventListener('click', () => downloadFile('excel'));
document.getElementById('btn-export-pdf').addEventListener('click', () => downloadFile('pdf'));

async function downloadFile(type) {
    if (!currentData) return;
    
    const ext = type === 'excel' ? 'xlsx' : 'pdf';
    
    try {
        const response = await fetch(`${API_URL}/export/${type}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(currentData)
        });

        if (!response.ok) throw new Error('Gagal mengunduh file');

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Laporan_Pencarian_Akar.${ext}`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);

    } catch (error) {
        showAlert(error.message, 'error');
    }
}
