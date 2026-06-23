const API_BASE = 'http://localhost:8000';

// UUID Generator
function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

document.getElementById('gen-uuid-btn').addEventListener('click', () => {
    document.getElementById('txId').value = 'tx_' + generateUUID();
});

// Auto-generate initial UUID
document.getElementById('txId').value = 'tx_' + generateUUID();

function showMessage(elementId, message, type) {
    const el = document.getElementById(elementId);
    el.textContent = message;
    el.className = 'message msg-' + type;
    setTimeout(() => { el.textContent = ''; }, 5000);
}

// Transaction Submit
document.getElementById('tx-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const userId = document.getElementById('userId').value;
    const amount = parseFloat(document.getElementById('amount').value);
    const txId = document.getElementById('txId').value;
    const btn = document.getElementById('submit-btn');

    try {
        btn.disabled = true;
        btn.textContent = 'Processing...';

        const response = await fetch(`${API_BASE}/transaction`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ transaction_id: txId, user_id: userId, amount: amount })
        });

        const data = await response.json();

        if (response.ok) {
            if (data.status === 'ignored') {
                showMessage('tx-message', data.message, 'ignored');
            } else {
                showMessage('tx-message', data.message, 'success');
                // Generate a new idempotency key on success
                document.getElementById('txId').value = 'tx_' + generateUUID();
                document.getElementById('amount').value = '';
            }
            loadRanking();
        } else {
            showMessage('tx-message', data.detail || 'An error occurred', 'error');
        }
    } catch (error) {
        showMessage('tx-message', 'Failed to connect to server', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Submit Transaction';
    }
});

// Check Summary
document.getElementById('summary-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const userId = document.getElementById('summaryUserId').value;
    const resultCard = document.getElementById('summary-result');
    
    try {
        const response = await fetch(`${API_BASE}/summary/${userId}`);
        const data = await response.json();

        if (response.ok) {
            document.getElementById('res-points').textContent = data.total_points.toLocaleString();
            document.getElementById('res-count').textContent = data.transaction_count.toLocaleString();
            document.getElementById('res-active').textContent = new Date(data.last_active).toLocaleString();
            resultCard.classList.remove('hidden');
            showMessage('summary-message', '', 'success');
        } else {
            resultCard.classList.add('hidden');
            showMessage('summary-message', data.detail || 'User not found', 'error');
        }
    } catch (error) {
        resultCard.classList.add('hidden');
        showMessage('summary-message', 'Failed to connect to server', 'error');
    }
});

// Load Ranking
async function loadRanking() {
    try {
        const response = await fetch(`${API_BASE}/ranking`);
        const data = await response.json();
        
        const tbody = document.querySelector('#ranking-table tbody');
        tbody.innerHTML = '';
        
        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align: center;">No rankings available yet</td></tr>';
            return;
        }

        data.forEach(user => {
            const tr = document.createElement('tr');
            
            let rankClass = 'rank-other';
            if (user.rank === 1) rankClass = 'rank-badge';
            else if (user.rank === 2) rankClass = 'rank-badge rank-2';
            else if (user.rank === 3) rankClass = 'rank-badge rank-3';

            tr.innerHTML = `
                <td><span class="${rankClass}">${user.rank}</span></td>
                <td>${user.user_id}</td>
                <td><strong>${user.total_points.toLocaleString()}</strong></td>
                <td>${user.transaction_count.toLocaleString()}</td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error('Failed to load ranking:', error);
    }
}

document.getElementById('refresh-btn').addEventListener('click', loadRanking);

// Initial load
loadRanking();
// Refresh ranking every 5 seconds
setInterval(loadRanking, 5000);
