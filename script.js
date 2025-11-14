// Canvas setup
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

// State
let points = [];
let centroids = [];
let clusters = [];
let iteration = 0;
let isRunning = false;
let animationId = null;
let calculationLog = [];

// Colors for clusters
const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', 
    '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2',
    '#F8B739', '#52B788'
];

// Event listeners
document.getElementById('canvas').addEventListener('click', addPoint);
document.getElementById('startBtn').addEventListener('click', startKMeans);
document.getElementById('stepBtn').addEventListener('click', stepKMeans);
document.getElementById('resetBtn').addEventListener('click', reset);
document.getElementById('randomBtn').addEventListener('click', generateRandomData);

// Add point on canvas click
function addPoint(e) {
    if (isRunning) return;
    
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    points.push({ x, y, cluster: -1 });
    draw();
}

// Initialize centroids randomly
function initializeCentroids(k) {
    centroids = [];
    const usedIndices = new Set();
    
    while (centroids.length < k && centroids.length < points.length) {
        const randomIndex = Math.floor(Math.random() * points.length);
        if (!usedIndices.has(randomIndex)) {
            usedIndices.add(randomIndex);
            centroids.push({
                x: points[randomIndex].x,
                y: points[randomIndex].y
            });
        }
    }
}

// Calculate Euclidean distance
function distance(p1, p2) {
    return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
}

// Assign points to nearest centroid
function assignClusters() {
    let changed = false;
    let stepLog = {
        type: 'assignment',
        iteration: iteration,
        details: []
    };
    
    points.forEach((point, pointIndex) => {
        let minDist = Infinity;
        let nearestCluster = 0;
        let distances = [];
        
        centroids.forEach((centroid, index) => {
            const dist = distance(point, centroid);
            distances.push({
                cluster: index,
                distance: dist,
                calculation: `√[(${point.x.toFixed(1)} - ${centroid.x.toFixed(1)})² + (${point.y.toFixed(1)} - ${centroid.y.toFixed(1)})²] = ${dist.toFixed(2)}`
            });
            
            if (dist < minDist) {
                minDist = dist;
                nearestCluster = index;
            }
        });
        
        stepLog.details.push({
            pointIndex: pointIndex,
            point: { x: point.x.toFixed(1), y: point.y.toFixed(1) },
            distances: distances,
            assignedCluster: nearestCluster,
            minDistance: minDist.toFixed(2)
        });
        
        if (point.cluster !== nearestCluster) {
            changed = true;
            point.cluster = nearestCluster;
        }
    });
    
    calculationLog.push(stepLog);
    displayCalculations();
    
    return changed;
}

// Update centroid positions
function updateCentroids() {
    let stepLog = {
        type: 'centroid_update',
        iteration: iteration,
        details: []
    };
    
    centroids.forEach((centroid, index) => {
        const clusterPoints = points.filter(p => p.cluster === index);
        const oldCentroid = { x: centroid.x, y: centroid.y };
        
        if (clusterPoints.length > 0) {
            const sumX = clusterPoints.reduce((sum, p) => sum + p.x, 0);
            const sumY = clusterPoints.reduce((sum, p) => sum + p.y, 0);
            
            centroid.x = sumX / clusterPoints.length;
            centroid.y = sumY / clusterPoints.length;
            
            stepLog.details.push({
                cluster: index,
                pointCount: clusterPoints.length,
                oldCentroid: { x: oldCentroid.x.toFixed(2), y: oldCentroid.y.toFixed(2) },
                newCentroid: { x: centroid.x.toFixed(2), y: centroid.y.toFixed(2) },
                calculation: {
                    x: `(${clusterPoints.map(p => p.x.toFixed(1)).join(' + ')}) / ${clusterPoints.length} = ${centroid.x.toFixed(2)}`,
                    y: `(${clusterPoints.map(p => p.y.toFixed(1)).join(' + ')}) / ${clusterPoints.length} = ${centroid.y.toFixed(2)}`
                }
            });
        } else {
            stepLog.details.push({
                cluster: index,
                pointCount: 0,
                message: 'Tidak ada point di cluster ini'
            });
        }
    });
    
    calculationLog.push(stepLog);
    displayCalculations();
}

// Single step of K-Means
function stepKMeans() {
    if (points.length === 0) {
        updateStatus('Tambahkan data points terlebih dahulu!');
        return;
    }
    
    const k = parseInt(document.getElementById('clusters').value);
    
    if (iteration === 0) {
        initializeCentroids(k);
        iteration++;
        
        // Log initial centroids
        let initLog = {
            type: 'initialization',
            iteration: 0,
            centroids: centroids.map((c, i) => ({
                cluster: i,
                position: { x: c.x.toFixed(2), y: c.y.toFixed(2) }
            }))
        };
        calculationLog.push(initLog);
        
        // Display initialization
        const calcDiv = document.getElementById('calculations');
        let html = `<div class="step-section">
            <div class="step-title">🚀 Inisialisasi: Pilih Centroid Awal</div>
            <div class="step-content">`;
        
        initLog.centroids.forEach(c => {
            html += `<div class="centroid-info">
                <strong>Centroid Cluster ${c.cluster}</strong>: (${c.position.x}, ${c.position.y})
            </div>`;
        });
        
        html += `<div class="result">
            ${k} centroid dipilih secara random dari data points
        </div></div></div>`;
        
        calcDiv.innerHTML = html;
        draw();
        updateIteration();
        updateStatus('Centroid diinisialisasi');
        return;
    }
    
    const changed = assignClusters();
    updateCentroids();
    
    draw();
    updateIteration();
    
    if (!changed) {
        updateStatus('Konvergen! Clustering selesai.');
        isRunning = false;
        
        // Add convergence message
        const calcDiv = document.getElementById('calculations');
        calcDiv.innerHTML += `<div class="step-section" style="background: #d4edda; border-color: #28a745;">
            <div class="step-title" style="color: #28a745;">✅ Algoritma Konvergen!</div>
            <div class="step-content">
                <p>Tidak ada perubahan assignment pada iterasi ini.</p>
                <p><strong>Clustering selesai dengan ${iteration} iterasi.</strong></p>
            </div>
        </div>`;
        calcDiv.scrollTop = calcDiv.scrollHeight;
    } else {
        updateStatus('Berjalan...');
        iteration++;
    }
}

// Start automatic K-Means
function startKMeans() {
    if (points.length === 0) {
        updateStatus('Tambahkan data points terlebih dahulu!');
        return;
    }
    
    if (isRunning) {
        isRunning = false;
        cancelAnimationFrame(animationId);
        updateStatus('Dihentikan');
        return;
    }
    
    isRunning = true;
    iteration = 0;
    calculationLog = [];
    
    const k = parseInt(document.getElementById('clusters').value);
    initializeCentroids(k);
    
    // Log initial centroids
    let initLog = {
        type: 'initialization',
        iteration: 0,
        centroids: centroids.map((c, i) => ({
            cluster: i,
            position: { x: c.x.toFixed(2), y: c.y.toFixed(2) }
        }))
    };
    calculationLog.push(initLog);
    displayCalculations();
    
    iteration++;
    runKMeans();
}

function runKMeans() {
    if (!isRunning) return;
    
    const changed = assignClusters();
    updateCentroids();
    
    draw();
    updateIteration();
    
    if (!changed) {
        updateStatus('Konvergen! Clustering selesai.');
        isRunning = false;
        
        // Add convergence message
        const calcDiv = document.getElementById('calculations');
        const convergenceHTML = `<div class="step-section" style="background: #d4edda; border-color: #28a745;">
            <div class="step-title" style="color: #28a745;">✅ Algoritma Konvergen!</div>
            <div class="step-content">
                <p>Tidak ada perubahan assignment pada iterasi ini.</p>
                <p><strong>Clustering selesai dengan ${iteration} iterasi.</strong></p>
            </div>
        </div>`;
        calcDiv.innerHTML += convergenceHTML;
        calcDiv.scrollTop = calcDiv.scrollHeight;
    } else {
        updateStatus('Berjalan...');
        iteration++;
        animationId = setTimeout(() => runKMeans(), 800);
    }
}

// Display calculations
function displayCalculations() {
    const calcDiv = document.getElementById('calculations');
    let html = '';
    
    calculationLog.forEach((log, logIndex) => {
        if (log.type === 'assignment') {
            html += `<div class="step-section">
                <div class="step-title">📍 Iterasi ${log.iteration}: Assignment Points ke Cluster</div>
                <div class="step-content">`;
            
            // Show only first 5 points to avoid clutter
            const pointsToShow = Math.min(5, log.details.length);
            for (let i = 0; i < pointsToShow; i++) {
                const detail = log.details[i];
                html += `<div class="point-calc">
                    <strong>Point ${i + 1}</strong> (${detail.point.x}, ${detail.point.y})<br>`;
                
                detail.distances.forEach(d => {
                    const isMin = d.cluster === detail.assignedCluster;
                    html += `<div class="distance-calc" style="${isMin ? 'color: #28a745; font-weight: 600;' : ''}">
                        Cluster ${d.cluster}: ${d.calculation}
                    </div>`;
                });
                
                html += `<div class="result" style="margin-top: 5px; padding: 5px;">
                    ✓ Assigned ke Cluster ${detail.assignedCluster} (jarak: ${detail.minDistance})
                </div></div>`;
            }
            
            if (log.details.length > pointsToShow) {
                html += `<p style="color: #666; font-style: italic; margin-top: 10px;">
                    ... dan ${log.details.length - pointsToShow} point lainnya
                </p>`;
            }
            
            html += `</div></div>`;
        } else if (log.type === 'centroid_update') {
            html += `<div class="step-section">
                <div class="step-title">🎯 Iterasi ${log.iteration}: Update Posisi Centroid</div>
                <div class="step-content">`;
            
            log.details.forEach(detail => {
                if (detail.pointCount > 0) {
                    html += `<div class="centroid-info">
                        <strong>Cluster ${detail.cluster}</strong> (${detail.pointCount} points)<br>
                        <div class="formula">
                            Centroid X = ${detail.calculation.x}<br>
                            Centroid Y = ${detail.calculation.y}
                        </div>
                        <div style="margin-top: 8px;">
                            Centroid lama: (${detail.oldCentroid.x}, ${detail.oldCentroid.y})<br>
                            <strong style="color: #28a745;">Centroid baru: (${detail.newCentroid.x}, ${detail.newCentroid.y})</strong>
                        </div>
                    </div>`;
                } else {
                    html += `<div class="centroid-info" style="background: #f8d7da; border-color: #f5c6cb;">
                        <strong>Cluster ${detail.cluster}</strong>: ${detail.message}
                    </div>`;
                }
            });
            
            html += `</div></div>`;
        }
    });
    
    if (html === '') {
        html = '<p class="placeholder">Klik "Step by Step" atau "Mulai K-Means" untuk melihat perhitungan detail</p>';
    }
    
    calcDiv.innerHTML = html;
    calcDiv.scrollTop = calcDiv.scrollHeight;
}

// Reset everything
function reset() {
    points = [];
    centroids = [];
    iteration = 0;
    isRunning = false;
    calculationLog = [];
    if (animationId) {
        clearTimeout(animationId);
    }
    draw();
    updateIteration();
    updateStatus('Siap');
    displayCalculations();
}

// Generate random data
function generateRandomData() {
    reset();
    const numPoints = 30; // Reduced for better calculation display
    const numClusters = 3;
    
    for (let i = 0; i < numClusters; i++) {
        const centerX = Math.random() * (canvas.width - 200) + 100;
        const centerY = Math.random() * (canvas.height - 200) + 100;
        
        for (let j = 0; j < numPoints / numClusters; j++) {
            const angle = Math.random() * Math.PI * 2;
            const radius = Math.random() * 60 + 20;
            
            points.push({
                x: centerX + Math.cos(angle) * radius,
                y: centerY + Math.sin(angle) * radius,
                cluster: -1
            });
        }
    }
    
    draw();
    updateStatus('Data random dibuat - ' + points.length + ' points');
}

// Draw everything
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw lines from points to centroids
    if (centroids.length > 0) {
        points.forEach(point => {
            if (point.cluster >= 0) {
                ctx.strokeStyle = colors[point.cluster] + '40';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(point.x, point.y);
                ctx.lineTo(centroids[point.cluster].x, centroids[point.cluster].y);
                ctx.stroke();
            }
        });
    }
    
    // Draw points
    points.forEach(point => {
        ctx.fillStyle = point.cluster >= 0 ? colors[point.cluster] : '#333';
        ctx.beginPath();
        ctx.arc(point.x, point.y, 6, 0, Math.PI * 2);
        ctx.fill();
    });
    
    // Draw centroids
    centroids.forEach((centroid, index) => {
        ctx.fillStyle = colors[index];
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(centroid.x, centroid.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Draw X in center
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(centroid.x - 5, centroid.y - 5);
        ctx.lineTo(centroid.x + 5, centroid.y + 5);
        ctx.moveTo(centroid.x + 5, centroid.y - 5);
        ctx.lineTo(centroid.x - 5, centroid.y + 5);
        ctx.stroke();
    });
}

// Update UI
function updateIteration() {
    document.getElementById('iteration').textContent = iteration;
}

function updateStatus(status) {
    document.getElementById('status').textContent = status;
}

// Initial draw
draw();
