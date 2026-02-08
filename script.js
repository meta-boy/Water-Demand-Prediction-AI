let chartInstance = null;

document.addEventListener('DOMContentLoaded', () => {
    // Set default date to today
    document.getElementById('dateInput').valueAsDate = new Date();

    // Load history from local storage
    loadHistory();
});

function calculateWaterDemand() {
    // 1. Get Inputs
    const date = document.getElementById("dateInput").value;
    const pop = parseFloat(document.getElementById("population").value);
    const temp = parseFloat(document.getElementById("temperature").value);
    const rain = parseFloat(document.getElementById("rainfall").value);
    const season = document.getElementById("season").value;
    const day = document.getElementById("dayType").value;
    const isFestival = document.getElementById("festival").checked;
    const industry = parseFloat(document.getElementById("industrial").value);

    // 2. Validation
    if (!date || isNaN(pop) || isNaN(temp) || isNaN(rain) || !season || !day) {
        showAlert("Please fill in all required fields (Population, Temp, Rainfall, Season, Day Type).", "warning");
        return;
    }

    // Clear alerts
    document.getElementById("alertBox").innerHTML = "";

    // 3. Calculation Logic
    // Base: 150 Liters per person
    // Population is in thousands, result in Million Liters (ML)
    // 1000 people * 150 L = 150,000 L = 0.15 ML
    let baseUsage = pop * 0.15;

    let weatherImpact = 0;
    let seasonImpact = 0;
    let rainImpact = 0;
    let festivalImpact = 0;
    let dayImpact = 0;

    // Weather Factors
    let weatherText = "Normal";
    if (temp > 35) {
        weatherImpact = baseUsage * 0.5; // +50%
        weatherText = "High Heat (+50%)";
    } else if (temp > 25) {
        weatherImpact = baseUsage * 0.2; // +20%
        weatherText = "Warm (+20%)";
    }

    // Rainfall Factors
    if (rain > 50) {
        rainImpact = -(baseUsage * 0.2); // -20%
    } else if (rain > 10) {
        rainImpact = -(baseUsage * 0.1); // -10%
    }

    // Season Factors
    let seasonText = "Normal";
    if (season === "summer") {
        seasonImpact = baseUsage * 0.3; // +30%
        seasonText = "Summer Peak (+30%)";
    } else if (season === "winter") {
        seasonImpact = -(baseUsage * 0.15); // -15%
        seasonText = "Winter Low (-15%)";
    }

    // Day Type Factors
    if (day === "weekend") dayImpact = -(baseUsage * 0.1); // -10% on weekends
    if (day === "holiday") dayImpact = -(baseUsage * 0.2); // -20% on holidays

    // Festival Factor
    if (isFestival) {
        festivalImpact = baseUsage * 0.15; // +15%
    }

    // Industry Usage
    // Max 50 ML capacity for industry in this model
    let industryUsage = (industry / 100) * 50;

    // Total Calculation
    // Ensure we don't go below zero (though unlikely with these numbers)
    let totalDemand = baseUsage + weatherImpact + rainImpact + seasonImpact + dayImpact + festivalImpact + industryUsage;
    if (totalDemand < 0) totalDemand = 0;

    // 4. Update UI Elements
    document.getElementById("resultNumber").innerText = totalDemand.toFixed(2);
    document.getElementById("peopleUse").innerText = baseUsage.toFixed(2);
    document.getElementById("industryUse").innerText = industryUsage.toFixed(2);

    // Update Info Cards
    document.getElementById("weatherEffect").innerText = weatherText;
    document.getElementById("seasonEffect").innerText = seasonText;

    // Toggle Visibility
    document.getElementById("emptyState").style.display = "none";
    document.getElementById("resultBox").style.display = "grid"; // It was grid in CSS
    document.getElementById("chartSection").style.display = "block";

    // 5. Render Chart
    // Group variable factors for cleaner chart
    let variableFactors = Math.max(0, weatherImpact + seasonImpact + festivalImpact + rainImpact + dayImpact);

    // If variable factors are negative (net reduction), we handle it visually or just show base vs actual?
    // Let's keep it simple: Base, Industry, Extra

    let chartData = [baseUsage, industryUsage, variableFactors];
    let chartLabels = ['Residential Base', 'Industrial', 'Variable Factors'];

    updateChart(chartData, chartLabels);

    // Scroll to results on mobile
    if (window.innerWidth < 1024) {
        document.getElementById("resultBox").scrollIntoView({ behavior: 'smooth' });
    }
}

function updateChart(data, labels) {
    const ctx = document.getElementById('demandChart').getContext('2d');

    if (chartInstance) {
        chartInstance.destroy();
    }

    chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: [
                    '#3b82f6', // Blue
                    '#10b981', // Emerald
                    '#f59e0b'  // Amber
                ],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        usePointStyle: true,
                        boxWidth: 8
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let label = context.label || '';
                            if (label) {
                                label += ': ';
                            }
                            if (context.parsed !== null) {
                                label += context.parsed.toFixed(2) + ' ML';
                            }
                            return label;
                        }
                    }
                }
            },
            cutout: '70%'
        }
    });
}

function saveScenario() {
    const date = document.getElementById("dateInput").value;
    const demand = document.getElementById("resultNumber").innerText;

    // Check if a calculation has been done
    if (document.getElementById("emptyState").style.display !== "none") {
        showAlert("Please run a prediction first.", "warning");
        return;
    }

    const historyItem = {
        date: date,
        demand: demand,
        timestamp: new Date().toLocaleTimeString()
    };

    let history = JSON.parse(localStorage.getItem('waterDemandHistory') || '[]');

    // Add to top
    history.unshift(historyItem);

    // Keep max 10
    if (history.length > 10) history.pop();

    localStorage.setItem('waterDemandHistory', JSON.stringify(history));

    loadHistory();
    showAlert("Scenario saved to history!", "success");
}

function loadHistory() {
    let history = JSON.parse(localStorage.getItem('waterDemandHistory') || '[]');
    const tbody = document.querySelector('#forecastTable tbody');
    tbody.innerHTML = '';

    if (history.length === 0) {
        let row = tbody.insertRow();
        row.innerHTML = `<td colspan="3" style="text-align:center; color: #9ca3af;">No history available</td>`;
        return;
    }

    history.forEach(item => {
        let row = tbody.insertRow();
        row.innerHTML = `
            <td>${item.date}</td>
            <td><strong>${item.demand} ML</strong></td>
            <td><span style="font-size: 0.8rem; color: #6b7280;">Saved at ${item.timestamp}</span></td>
        `;
    });
}

function showAlert(message, type) {
    const alertBox = document.getElementById("alertBox");
    alertBox.innerHTML = `
        <div class="alert alert-${type}">
            ${message}
        </div>
    `;

    // Auto hide after 3 seconds
    setTimeout(() => {
        alertBox.innerHTML = '';
    }, 3000);
}
