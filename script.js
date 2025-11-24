// Get references to HTML elements
const rsiPeriodInput = document.getElementById('rsiPeriod');
const numDaysInput = document.getElementById('numDays'); // New input for number of days
const priceInputsContainer = document.getElementById('priceInputs');
const calculateBtn = document.getElementById('calculateBtn');
const candlestickChartDiv = document.getElementById('candlestickChart');
const rsiChartDiv = document.getElementById('rsiChart');

// Global chart references
let candlestickChart = null;
let rsiChart = null;

/**
 * Generates random price data for a given number of days.
 * Each day has an 'open' and 'close' price.
 * @param {number} numDays - The number of days to generate data for.
 * @returns {Array<Object>} An array of price objects ({open, close}).
 */
function generateRandomPrices(numDays) {
    const prices = [];
    let currentPrice = 100; // Starting price

    for (let i = 0; i < numDays; i++) {
        const open = currentPrice;
        // Simulate price movement for the close
        const changePercent = (Math.random() - 0.5) * 4; // Random change between -2% and +2%
        const close = open * (1 + changePercent / 100);
        prices.push({ 
            open: parseFloat(open.toFixed(2)), 
            close: parseFloat(close.toFixed(2)) 
        });
        currentPrice = close; // Next day's open is today's close
    }
    return prices;
}

/**
 * Populates the price input fields in the HTML based on the generated prices.
 * @param {Array<Object>} prices - An array of price objects ({open, close}).
 */
function populatePriceInputs(prices) { 
    priceInputsContainer.innerHTML = ''; // Clear existing inputs

    // Iterate through prices.length to match the generated data points
    for (let i = 0; i < prices.length; i++) { 
        const dayDiv = document.createElement('div');
        dayDiv.className = 'price-item';

        const dayLabel = document.createElement('span');
        dayLabel.className = 'price-label';
        dayLabel.textContent = `Day ${i + 1}`;

        const openInput = document.createElement('input');
        openInput.type = 'number';
        openInput.step = '0.01';
        openInput.placeholder = 'Open';
        openInput.id = `open-${i}`;
        openInput.value = prices[i] ? prices[i].open.toFixed(2) : '';
        openInput.className = 'price-input';

        const closeInput = document.createElement('input');
        closeInput.type = 'number';
        closeInput.step = '0.01';
        closeInput.placeholder = 'Close';
        closeInput.id = `close-${i}`;
        closeInput.value = prices[i] ? prices[i].close.toFixed(2) : '';
        closeInput.className = 'price-input';

        const percentageDiffSpan = document.createElement('span');
        percentageDiffSpan.className = 'price-change';
        
        // Calculate and display percentage difference
        if (prices[i] && prices[i].open !== 0) {
            const diff = ((prices[i].close - prices[i].open) / prices[i].open) * 100;
            percentageDiffSpan.textContent = `${diff.toFixed(2)}%`;
            if (diff > 0) {
                percentageDiffSpan.classList.add('positive');
            } else if (diff < 0) {
                percentageDiffSpan.classList.add('negative');
            }
        } else {
            percentageDiffSpan.textContent = 'N/A';
        }

        dayDiv.appendChild(dayLabel);
        dayDiv.appendChild(openInput);
        dayDiv.appendChild(closeInput);
        dayDiv.appendChild(percentageDiffSpan);
        priceInputsContainer.appendChild(dayDiv);
    }
}

/**
 * Reads the current price values from the input fields.
 * @param {number} numDataPoints - The total number of data points (days) to read.
 * @returns {Array<Object>} An array of objects, each with 'open' and 'close' properties.
 */
function readCurrentPrices(numDataPoints) { 
    const prices = [];
    for (let i = 0; i < numDataPoints; i++) {
        const openInput = document.getElementById(`open-${i}`);
        const closeInput = document.getElementById(`close-${i}`);
        const open = parseFloat(openInput.value) || 0;
        const close = parseFloat(closeInput.value) || 0;
        prices.push({ open, close });
    }
    return prices;
}

/**
 * Calculates the RSI values for a given array of price changes.
 * @param {Array<number>} changes - An array of price changes (close - open).
 * @param {number} period - The RSI period (N).
 * @returns {Array<number|null>} An array of RSI values. The first N-1 values are null.
 */
function calculateRSI(changes, period) {
    const rsiValues = [];
    let gains = 0;
    let losses = 0;

    // Calculate initial average gains and losses
    for (let i = 0; i < period; i++) {
        const change = changes[i];
        if (change >= 0) {
            gains += change;
        } else {
            losses -= change; // Losses are positive numbers
        }
    }

    let avgGain = gains / period;
    let avgLoss = losses / period;

    // First RSI value
    const rs = avgLoss === 0 ? Infinity : avgGain / avgLoss;
    const rsi = 100 - (100 / (1 + rs));
    rsiValues.push(rsi);

    // Calculate subsequent RSI values using the smoothed moving average method
    for (let i = period; i < changes.length; i++) {
        const change = changes[i];
        const currentGain = change >= 0 ? change : 0;
        const currentLoss = change < 0 ? -change : 0;

        avgGain = ((avgGain * (period - 1)) + currentGain) / period;
        avgLoss = ((avgLoss * (period - 1)) + currentLoss) / period;

        const currentRS = avgLoss === 0 ? Infinity : avgGain / avgLoss;
        const currentRSI = 100 - (100 / (1 + currentRS));
        rsiValues.push(currentRSI);
    }

    // Prepend null values for the initial period
    return Array(period - 1).fill(null).concat(rsiValues);
}

/**
 * Draws the candlestick and RSI charts using Plotly.js.
 * @param {Array<Object>} prices - Array of price objects ({open, close}).
 * @param {Array<number|null>} rsiValues - Array of calculated RSI values.
 */
function drawCharts(prices, rsiValues) {
    // Show only the last 35 days
    const displayDays = 35;
    const startIndex = Math.max(0, prices.length - displayDays);
    
    // Get the last 35 days of data for display
    const displayPrices = prices.slice(startIndex);
    const displayRSIValues = rsiValues.slice(startIndex);
    
    const labels = displayPrices.map((_, i) => `Day ${startIndex + i + 1}`);

    // --- Candlestick Chart with Plotly ---
    const candlestickTrace = {
        x: labels,
        open: displayPrices.map(p => p.open),
        // Approximate high and low for candlestick based on open/close
        high: displayPrices.map(p => Math.max(p.open, p.close) + Math.random() * 0.5),
        low: displayPrices.map(p => Math.min(p.open, p.close) - Math.random() * 0.5),
        close: displayPrices.map(p => p.close),
        type: 'candlestick',
        name: 'Price',
        increasing: { line: { color: '#4CAF50' } }, // Green for increasing
        decreasing: { line: { color: '#F44336' } }  // Red for decreasing
    };

    const candlestickLayout = {
        title: {
            text: `Candlestick Chart (Last ${displayDays} Days)`,
            font: { size: 16, color: '#1e293b' }
        },
        xaxis: {
            title: 'Day',
            showgrid: false,
            tickfont: { size: 11, color: '#64748b' },
            gridcolor: '#f1f5f9'
        },
        yaxis: {
            title: 'Price',
            autorange: true,
            type: 'linear',
            tickfont: { size: 11, color: '#64748b' },
            gridcolor: '#f1f5f9'
        },
        margin: { t: 30, b: 30, l: 40, r: 30 },
        height: 260,
        responsive: true,
        plot_bgcolor: '#ffffff',
        paper_bgcolor: '#ffffff',
        hovermode: 'x unified',
        font: { color: '#1e293b' },
        showlegend: false
    };

    Plotly.newPlot(candlestickChartDiv, [candlestickTrace], candlestickLayout);

    // --- RSI Chart with Plotly ---
    const rsiTrace = {
        x: labels,
        y: displayRSIValues,
        mode: 'lines',
        name: 'RSI',
        line: { color: '#3b82f6', width: 2 },
        hovertemplate: 'Day %{x}<br>RSI: %{y:.2f}<extra></extra>' // Custom hover text
    };

    const rsiLayout = {
        title: {
            text: `RSI Indicator (Last ${displayDays} Days)`,
            font: { size: 16, color: '#1e293b' }
        },
        xaxis: {
            title: 'Day',
            showgrid: false,
            tickfont: { size: 11, color: '#64748b' },
            gridcolor: '#f1f5f9'
        },
        yaxis: {
            title: 'RSI Value',
            range: [0, 100],
            dtick: 10,
            tickfont: { size: 11, color: '#64748b' },
            gridcolor: '#f1f5f9'
        },
        margin: { t: 30, b: 30, l: 40, r: 30 },
        height: 260,
        responsive: true,
        plot_bgcolor: '#ffffff',
        paper_bgcolor: '#ffffff',
        hovermode: 'x unified',
        font: { color: '#1e293b' },
        showlegend: false,
        shapes: [
            // Oversold (30)
            {
                type: 'line',
                xref: 'paper', x0: 0, x1: 1,
                yref: 'y', y0: 30, y1: 30,
                line: { color: '#f59e0b', width: 1, dash: 'dash' },
                name: 'Oversold (30)'
            },
            // Midline (50)
            {
                type: 'line',
                xref: 'paper', x0: 0, x1: 1,
                yref: 'y', y0: 50, y1: 50,
                line: { color: '#94a3b8', width: 1, dash: 'dash' },
                name: 'Midline (50)'
            },
            // Overbought (70)
            {
                type: 'line',
                xref: 'paper', x0: 0, x1: 1,
                yref: 'y', y0: 70, y1: 70,
                line: { color: '#ef4444', width: 1, dash: 'dash' },
                name: 'Overbought (70)'
            }
        ]
    };

    Plotly.newPlot(rsiChartDiv, [rsiTrace], rsiLayout);
}

/**
 * Main function to read inputs, calculate RSI, and draw charts.
 */
function calculateAndDraw() {
    const period = parseInt(rsiPeriodInput.value);
    const numDays = parseInt(numDaysInput.value); // Get number of days from new input

    if (isNaN(period) || period < 2) {
        alert('Please enter a valid RSI period (minimum 2).');
        return;
    }

    if (isNaN(numDays) || numDays < 2) {
        alert('Please enter a valid number of days (minimum 2).');
        return;
    }

    // Read current prices from inputs
    const prices = readCurrentPrices(numDays);

    // Check if all price inputs are filled
    const hasEmptyPrices = prices.some(p => p.open === 0 || p.close === 0);
    if (hasEmptyPrices) {
        alert('Please fill in all price fields (both open and close values).');
        return;
    }

    // Calculate price changes
    const changes = prices.map(p => p.close - p.open);

    // Calculate RSI
    const rsiValues = calculateRSI(changes, period);

    // Draw charts
    drawCharts(prices, rsiValues);
}

/**
 * Event listener for the number of days input to dynamically generate price inputs.
 */
numDaysInput.addEventListener('input', () => {
    const numDays = parseInt(numDaysInput.value);
    if (!isNaN(numDays) && numDays > 0) {
        const prices = generateRandomPrices(numDays);
        populatePriceInputs(prices);
    }
});

// Event listener for the calculate button
calculateBtn.addEventListener('click', calculateAndDraw);

// Initialize the page with default values
document.addEventListener('DOMContentLoaded', () => {
    const initialNumDays = parseInt(numDaysInput.value);
    const initialPrices = generateRandomPrices(initialNumDays);
    populatePriceInputs(initialPrices);
    // Auto-calculate and draw charts on page load
    calculateAndDraw();
});
