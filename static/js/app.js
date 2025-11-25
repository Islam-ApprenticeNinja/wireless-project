document.addEventListener('DOMContentLoaded', () => {
    // Navigation
    const navBtns = document.querySelectorAll('.nav-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    // Wi-Fi Elements
    const scanWifiBtn = document.getElementById('scan-wifi-btn');
    const wifiStatusMsg = document.getElementById('wifi-status-msg');
    const wifiResultsGrid = document.getElementById('wifi-results-grid');

    // Bluetooth Elements
    const scanBtBtn = document.getElementById('scan-bt-btn');
    const btStatusMsg = document.getElementById('bt-status-msg');
    const btResultsGrid = document.getElementById('bt-results-grid');

    // Spectrum Elements
    const refreshSpectrumBtn = document.getElementById('refresh-spectrum-btn');
    const spectrumCanvas = document.getElementById('spectrumChart');
    let spectrumChart = null;
    let spectrumInterval = null;

    // Tab Switching Logic
    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            navBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(t => t.classList.remove('active'));

            btn.classList.add('active');
            const tabId = btn.dataset.tab;
            document.getElementById(tabId).classList.add('active');

            // Auto-load spectrum if that tab is selected
            if (tabId === 'spectrum') {
                loadSpectrumData();
                startSpectrumAutoRefresh();
            } else {
                stopSpectrumAutoRefresh();
            }
        });
    });

    // --- Wi-Fi Logic ---
    scanWifiBtn.addEventListener('click', async () => {
        if (scanWifiBtn.classList.contains('scanning')) return;

        scanWifiBtn.classList.add('scanning');
        wifiStatusMsg.textContent = 'Scanning for Wi-Fi networks...';
        wifiResultsGrid.innerHTML = '';

        try {
            const response = await fetch('/api/scan/wifi');
            const networks = await response.json();

            scanWifiBtn.classList.remove('scanning');
            wifiStatusMsg.textContent = `Found ${networks.length} networks`;
            renderWifiNetworks(networks);

        } catch (error) {
            console.error('Wi-Fi Scan failed:', error);
            scanWifiBtn.classList.remove('scanning');
            wifiStatusMsg.textContent = 'Scan failed. Please try again.';
        }
    });

    function renderWifiNetworks(networks) {
        if (networks.length === 0) {
            wifiResultsGrid.innerHTML = '<div class="status-msg">No networks found.</div>';
            return;
        }

        networks.forEach((net, index) => {
            const card = document.createElement('div');
            card.className = 'network-card';
            card.style.animationDelay = `${index * 0.05}s`;

            let signalClass = 'weak';
            const signalVal = parseInt(net.signal.replace('%', ''));
            if (signalVal > 70) signalClass = 'strong';
            else if (signalVal > 40) signalClass = 'medium';

            card.innerHTML = `
                <div class="card-header">
                    <div>
                        <div class="ssid">${net.ssid || 'Hidden Network'}</div>
                        <div class="bssid">${net.bssid}</div>
                    </div>
                    <div class="signal-badge ${signalClass}">
                        ${net.signal}
                    </div>
                </div>
                <div class="card-details">
                    <div class="detail-item">
                        <span class="detail-label">Channel</span>
                        <span class="detail-value">${net.channel}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Auth</span>
                        <span class="detail-value">${net.authentication}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Encryption</span>
                        <span class="detail-value">${net.encryption}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Type</span>
                        <span class="detail-value">${net.radio_type}</span>
                    </div>
                </div>
            `;
            wifiResultsGrid.appendChild(card);
        });
    }

    // --- Bluetooth Logic ---
    scanBtBtn.addEventListener('click', async () => {
        if (scanBtBtn.classList.contains('scanning')) return;

        scanBtBtn.classList.add('scanning');
        btStatusMsg.textContent = 'Scanning for Bluetooth devices...';
        btResultsGrid.innerHTML = '';

        try {
            const response = await fetch('/api/scan/bluetooth');
            const devices = await response.json();

            scanBtBtn.classList.remove('scanning');
            btStatusMsg.textContent = `Found ${devices.length} devices`;
            renderBluetoothDevices(devices);

        } catch (error) {
            console.error('Bluetooth Scan failed:', error);
            scanBtBtn.classList.remove('scanning');
            btStatusMsg.textContent = 'Scan failed. Please try again.';
        }
    });

    function renderBluetoothDevices(devices) {
        if (devices.length === 0) {
            btResultsGrid.innerHTML = '<div class="status-msg">No devices found.</div>';
            return;
        }

        devices.forEach((dev, index) => {
            const card = document.createElement('div');
            card.className = 'network-card';
            card.style.animationDelay = `${index * 0.05}s`;

            let signalClass = 'weak';
            if (dev.rssi > -60) signalClass = 'strong';
            else if (dev.rssi > -80) signalClass = 'medium';

            card.innerHTML = `
                <div class="card-header">
                    <div>
                        <div class="ssid">${dev.name}</div>
                        <div class="bssid">${dev.address}</div>
                    </div>
                    <div class="signal-badge ${signalClass}">
                        ${dev.rssi} dBm
                    </div>
                </div>
                <div class="card-details">
                    <div class="detail-item" style="grid-column: span 2;">
                        <span class="detail-label">Details</span>
                        <span class="detail-value" style="font-size: 0.8rem; word-break: break-all;">${dev.details}</span>
                    </div>
                </div>
            `;
            btResultsGrid.appendChild(card);
        });
    }

    // --- Spectrum Logic ---
    refreshSpectrumBtn.addEventListener('click', loadSpectrumData);

    function startSpectrumAutoRefresh() {
        if (spectrumInterval) clearInterval(spectrumInterval);
        spectrumInterval = setInterval(loadSpectrumData, 2000); // Refresh every 2 seconds
        refreshSpectrumBtn.classList.add('scanning'); // Keep spinning while auto-refreshing
    }

    function stopSpectrumAutoRefresh() {
        if (spectrumInterval) clearInterval(spectrumInterval);
        spectrumInterval = null;
        refreshSpectrumBtn.classList.remove('scanning');
    }

    async function loadSpectrumData() {
        try {
            const response = await fetch('/api/scan/wifi');
            const networks = await response.json();
            renderSpectrumChart(networks);
        } catch (error) {
            console.error('Spectrum load failed:', error);
        }
    }

    function renderSpectrumChart(networks) {
        // 2.4GHz Channel to Frequency Mapping (approximate)
        // Ch 1 = 2412 MHz, spacing 5 MHz. Width ~20MHz (+/- 10 from center)
        const getCenterFreq = (ch) => 2407 + (ch * 5);

        const datasets = networks
            .filter(net => {
                const ch = parseInt(net.channel);
                return ch >= 1 && ch <= 14; // Focus on 2.4GHz for this visualization
            })
            .map(net => {
                const ch = parseInt(net.channel);
                const centerFreq = getCenterFreq(ch);
                // Map 100% -> -30dBm (strong), 0% -> -100dBm (weak)
                const signalPercent = parseInt(net.signal.replace('%', ''));
                const dbm = -100 + (signalPercent * 0.7);

                // Create a bell curve shape
                // 3 points: Start (Center-11), Peak (Center), End (Center+11)
                return {
                    label: net.ssid || `Hidden (${net.bssid})`,
                    data: [
                        { x: centerFreq - 11, y: -100 },
                        { x: centerFreq, y: dbm },
                        { x: centerFreq + 11, y: -100 }
                    ],
                    borderColor: stringToColor(net.ssid || net.bssid),
                    backgroundColor: stringToColor(net.ssid || net.bssid) + '20', // Low opacity fill
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4, // Makes it curvy
                    pointRadius: 0
                };
            });

        if (spectrumChart) {
            spectrumChart.data.datasets = datasets;
            spectrumChart.update('none'); // 'none' mode for smooth animation
        } else {
            spectrumChart = new Chart(spectrumCanvas, {
                type: 'line',
                data: { datasets: datasets },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: {
                        duration: 1000,
                        easing: 'easeOutQuart'
                    },
                    scales: {
                        x: {
                            type: 'linear',
                            position: 'bottom',
                            min: 2400,
                            max: 2484,
                            title: {
                                display: true,
                                text: 'Frequency (MHz) / Channel',
                                color: '#94a3b8'
                            },
                            ticks: {
                                color: '#94a3b8',
                                stepSize: 5,
                                callback: function (value) {
                                    // Convert freq back to channel for labels if it matches a center freq
                                    const ch = (value - 2407) / 5;
                                    return Number.isInteger(ch) && ch >= 1 && ch <= 14 ? `Ch ${ch}` : '';
                                }
                            },
                            grid: { color: 'rgba(255, 255, 255, 0.1)' }
                        },
                        y: {
                            min: -100,
                            max: -30,
                            title: {
                                display: true,
                                text: 'Signal Strength (dBm)',
                                color: '#94a3b8'
                            },
                            ticks: { color: '#94a3b8' },
                            grid: { color: 'rgba(255, 255, 255, 0.1)' }
                        }
                    },
                    plugins: {
                        legend: {
                            labels: { color: '#f8fafc' },
                            position: 'bottom'
                        },
                        tooltip: {
                            callbacks: {
                                label: function (context) {
                                    return `${context.dataset.label}: ${context.parsed.y.toFixed(0)} dBm`;
                                }
                            }
                        }
                    }
                }
            });
        }
    }

    // Helper to generate consistent colors from strings
    function stringToColor(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = str.charCodeAt(i) + ((hash << 5) - hash);
        }
        const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
        return '#' + '00000'.substring(0, 6 - c.length) + c;
    }
});
