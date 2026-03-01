/* ============================================
   MATCHDAY HUB — Football Group Tracker
   Application Logic
   ============================================ */

// ============================================
// DATA LAYER
// ============================================

const STORAGE_KEYS = {
    PLAYERS: 'matchday_players',
    GAMES: 'matchday_games',
    VOTES: 'matchday_votes',
    STATS: 'matchday_stats',
};

function loadData(key, fallback = []) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : fallback;
    } catch {
        return fallback;
    }
}

function saveData(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

// State
let players = loadData(STORAGE_KEYS.PLAYERS);
let games = loadData(STORAGE_KEYS.GAMES);
let votes = loadData(STORAGE_KEYS.VOTES); // { gameId, playerId, vote: 'yes'|'maybe'|'no' }
let stats = loadData(STORAGE_KEYS.STATS); // { gameId, playerId, goals: n, assists: n }

let currentTab = 'upcoming';
let countdownInterval = null;

// ============================================
// ID GENERATOR
// ============================================
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ============================================
// NAVIGATION
// ============================================

function showSection(sectionId) {
    // Update nav buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.section === sectionId);
    });

    // Update sections
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
    });
    const target = document.getElementById(`section-${sectionId}`);
    if (target) {
        target.classList.add('active');
    }

    // Close mobile nav
    document.getElementById('mobile-nav').classList.remove('open');

    // Refresh section data
    switch (sectionId) {
        case 'dashboard': renderDashboard(); break;
        case 'games': renderGames(); break;
        case 'leaderboard': renderLeaderboard(); break;
        case 'players': renderPlayers(); break;
    }
}

// Nav button clicks
document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        showSection(btn.dataset.section);
    });
});

// Mobile menu toggle
document.getElementById('mobile-menu-toggle').addEventListener('click', () => {
    document.getElementById('mobile-nav').classList.toggle('open');
});

// ============================================
// TOAST NOTIFICATIONS
// ============================================

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'toastOut 0.3s ease forwards';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ============================================
// HELPERS
// ============================================

function formatDate(dateStr) {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });
}

function formatTime(dateStr) {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
    });
}

function getDateParts(dateStr) {
    const date = new Date(dateStr);
    return {
        day: date.getDate(),
        month: date.toLocaleString('en-US', { month: 'short' }).toUpperCase(),
        weekday: date.toLocaleString('en-US', { weekday: 'short' })
    };
}

function getPositionFullName(pos) {
    const map = { GK: 'Goalkeeper', DEF: 'Defender', MID: 'Midfielder', FWD: 'Forward' };
    return map[pos] || pos;
}

function getInitials(name) {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

function isUpcoming(game) {
    return new Date(game.date) > new Date() && !game.completed;
}

function getNextGame() {
    const upcoming = games
        .filter(g => isUpcoming(g))
        .sort((a, b) => new Date(a.date) - new Date(b.date));
    return upcoming[0] || null;
}

function getGameVotes(gameId) {
    return votes.filter(v => v.gameId === gameId);
}

function getGameStats(gameId) {
    return stats.filter(s => s.gameId === gameId);
}

function getPlayerById(playerId) {
    return players.find(p => p.id === playerId);
}

function getPlayerTotalGoals(playerId) {
    return stats
        .filter(s => s.playerId === playerId)
        .reduce((sum, s) => sum + (s.goals || 0), 0);
}

function getPlayerTotalAssists(playerId) {
    return stats
        .filter(s => s.playerId === playerId)
        .reduce((sum, s) => sum + (s.assists || 0), 0);
}

function getTotalGoals() {
    return stats.reduce((sum, s) => sum + (s.goals || 0), 0);
}

function getTotalAssists() {
    return stats.reduce((sum, s) => sum + (s.assists || 0), 0);
}

function getCompletedGamesCount() {
    return games.filter(g => g.completed).length;
}

// ============================================
// DASHBOARD
// ============================================

function renderDashboard() {
    // Stats
    document.getElementById('stat-total-games').textContent = getCompletedGamesCount();
    document.getElementById('stat-total-goals').textContent = getTotalGoals();
    document.getElementById('stat-total-players').textContent = players.length;
    document.getElementById('stat-total-assists').textContent = getTotalAssists();

    // Next Game
    renderNextGame();

    // Availability Snapshot
    renderAvailabilitySnapshot();

    // Top Scorer Mini
    renderMiniLeader('top-scorer-mini', 'goals');

    // Top Assist Mini
    renderMiniLeader('top-assist-mini', 'assists');
}

function renderNextGame() {
    const container = document.getElementById('next-game-content');
    const badge = document.getElementById('next-game-badge');
    const nextGame = getNextGame();

    if (!nextGame) {
        container.innerHTML = `
            <div class="next-game-empty">
                <p>No upcoming games scheduled</p>
                <button class="btn btn--primary" onclick="showSection('games')">Schedule a Game</button>
            </div>
        `;
        badge.textContent = 'Upcoming';
        return;
    }

    const parts = getDateParts(nextGame.date);
    const gameDate = new Date(nextGame.date);
    const now = new Date();
    const diff = gameDate - now;

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    const gameVotes = getGameVotes(nextGame.id);
    const yesVotes = gameVotes.filter(v => v.vote === 'yes').length;

    badge.innerHTML = `<span class="badge badge--live">In ${days}d ${hours}h</span>`;

    container.innerHTML = `
        <div class="next-game-info">
            <div class="next-game-title">${nextGame.opponent}</div>
            <div class="next-game-details">
                <div class="next-game-detail">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                    ${parts.weekday}, ${formatDate(nextGame.date)}
                </div>
                <div class="next-game-detail">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                    ${formatTime(nextGame.date)}
                </div>
                ${nextGame.location ? `
                <div class="next-game-detail">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                    ${nextGame.location}
                </div>` : ''}
                <div class="next-game-detail">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                    ${yesVotes} player${yesVotes !== 1 ? 's' : ''} confirmed
                </div>
            </div>
            <div class="next-game-countdown" id="countdown">
                <div class="countdown-unit">
                    <span class="countdown-value" id="cd-days">${days}</span>
                    <span class="countdown-label">Days</span>
                </div>
                <div class="countdown-unit">
                    <span class="countdown-value" id="cd-hours">${hours}</span>
                    <span class="countdown-label">Hours</span>
                </div>
                <div class="countdown-unit">
                    <span class="countdown-value" id="cd-mins">${mins}</span>
                    <span class="countdown-label">Mins</span>
                </div>
            </div>
            <button class="btn btn--primary" onclick="openGameModal('${nextGame.id}')">View Details & Vote</button>
        </div>
    `;

    // Start countdown
    if (countdownInterval) clearInterval(countdownInterval);
    countdownInterval = setInterval(() => {
        const now2 = new Date();
        const diff2 = gameDate - now2;
        if (diff2 <= 0) {
            clearInterval(countdownInterval);
            return;
        }
        const d = Math.floor(diff2 / (1000 * 60 * 60 * 24));
        const h = Math.floor((diff2 % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const m = Math.floor((diff2 % (1000 * 60 * 60)) / (1000 * 60));
        const cdDays = document.getElementById('cd-days');
        const cdHours = document.getElementById('cd-hours');
        const cdMins = document.getElementById('cd-mins');
        if (cdDays) cdDays.textContent = d;
        if (cdHours) cdHours.textContent = h;
        if (cdMins) cdMins.textContent = m;
    }, 60000);
}

function renderAvailabilitySnapshot() {
    const container = document.getElementById('availability-snapshot');
    const nextGame = getNextGame();

    if (!nextGame) {
        container.innerHTML = `<div class="availability-empty"><p>No game to vote on yet</p></div>`;
        return;
    }

    const gameVotes = getGameVotes(nextGame.id);
    const yes = gameVotes.filter(v => v.vote === 'yes').length;
    const maybe = gameVotes.filter(v => v.vote === 'maybe').length;
    const no = gameVotes.filter(v => v.vote === 'no').length;
    const total = players.length || 1;

    container.innerHTML = `
        <div class="availability-summary">
            <div class="avail-bar-group">
                <div class="avail-bar-header">
                    <span class="label">✅ Available</span>
                    <span class="count">${yes} player${yes !== 1 ? 's' : ''}</span>
                </div>
                <div class="avail-bar">
                    <div class="avail-bar-fill avail-bar-fill--yes" style="width: ${(yes / total) * 100}%"></div>
                </div>
            </div>
            <div class="avail-bar-group">
                <div class="avail-bar-header">
                    <span class="label">🤔 Maybe</span>
                    <span class="count">${maybe} player${maybe !== 1 ? 's' : ''}</span>
                </div>
                <div class="avail-bar">
                    <div class="avail-bar-fill avail-bar-fill--maybe" style="width: ${(maybe / total) * 100}%"></div>
                </div>
            </div>
            <div class="avail-bar-group">
                <div class="avail-bar-header">
                    <span class="label">❌ Not Available</span>
                    <span class="count">${no} player${no !== 1 ? 's' : ''}</span>
                </div>
                <div class="avail-bar">
                    <div class="avail-bar-fill avail-bar-fill--no" style="width: ${(no / total) * 100}%"></div>
                </div>
            </div>
        </div>
    `;
}

function renderMiniLeader(containerId, type) {
    const container = document.getElementById(containerId);

    // Get all players sorted by stat
    const sorted = players.map(p => ({
        ...p,
        value: type === 'goals' ? getPlayerTotalGoals(p.id) : getPlayerTotalAssists(p.id)
    })).filter(p => p.value > 0).sort((a, b) => b.value - a.value);

    if (sorted.length === 0) {
        container.innerHTML = `<p class="empty-text">No ${type} recorded yet</p>`;
        return;
    }

    const top = sorted[0];
    container.innerHTML = `
        <div class="mini-leader">
            <div class="mini-leader-avatar player-avatar--${top.position}" style="width:48px;height:48px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:800;color:#fff;">
                ${getInitials(top.name)}
            </div>
            <div class="mini-leader-info">
                <div class="mini-leader-name">${top.name}</div>
                <div class="mini-leader-detail">${getPositionFullName(top.position)} • #${top.number || '—'}</div>
            </div>
            <div class="mini-leader-stat">${top.value}</div>
        </div>
    `;
}

// ============================================
// GAMES
// ============================================

function renderGames() {
    const container = document.getElementById('games-list');
    const filtered = currentTab === 'upcoming'
        ? games.filter(g => isUpcoming(g)).sort((a, b) => new Date(a.date) - new Date(b.date))
        : games.filter(g => g.completed || new Date(g.date) <= new Date()).sort((a, b) => new Date(b.date) - new Date(a.date));

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="card">
                <div class="card-body">
                    <p class="empty-text">No ${currentTab} games</p>
                </div>
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.map(game => {
        const parts = getDateParts(game.date);
        const gameVotes = getGameVotes(game.id);
        const yes = gameVotes.filter(v => v.vote === 'yes').length;
        const maybe = gameVotes.filter(v => v.vote === 'maybe').length;
        const no = gameVotes.filter(v => v.vote === 'no').length;

        return `
            <div class="game-card" onclick="openGameModal('${game.id}')">
                <div class="game-card-left">
                    <div class="game-date-badge">
                        <span class="day">${parts.day}</span>
                        <span class="month">${parts.month}</span>
                    </div>
                    <div class="game-info">
                        <h3>${game.opponent}</h3>
                        <div class="game-meta">
                            <span>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                                ${formatTime(game.date)}
                            </span>
                            ${game.location ? `
                            <span>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                                ${game.location}
                            </span>` : ''}
                        </div>
                    </div>
                </div>
                <div class="game-card-right">
                    <div class="availability-pills">
                        <span class="avail-pill avail-pill--yes">✓ ${yes}</span>
                        <span class="avail-pill avail-pill--maybe">? ${maybe}</span>
                        <span class="avail-pill avail-pill--no">✗ ${no}</span>
                    </div>
                    ${game.completed ? '<span class="badge badge--completed">Completed</span>' : '<span class="badge badge--live">Upcoming</span>'}
                </div>
            </div>
        `;
    }).join('');
}

// Add game form
document.getElementById('add-game-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const opponent = document.getElementById('game-opponent').value.trim();
    const date = document.getElementById('game-date').value;
    const location = document.getElementById('game-location').value.trim();

    if (!opponent || !date) return;

    const game = {
        id: generateId(),
        opponent,
        date,
        location,
        completed: false,
        createdAt: new Date().toISOString()
    };

    games.push(game);
    saveData(STORAGE_KEYS.GAMES, games);

    // Reset form
    e.target.reset();

    showToast(`Game "${opponent}" scheduled!`);
    renderGames();
    renderDashboard();
});

// Game tabs
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentTab = btn.dataset.tab;
        renderGames();
    });
});

// ============================================
// GAME MODAL
// ============================================

function openGameModal(gameId) {
    const game = games.find(g => g.id === gameId);
    if (!game) return;

    const overlay = document.getElementById('modal-overlay');
    const content = document.getElementById('modal-content');
    const gameVotes = getGameVotes(gameId);
    const parts = getDateParts(game.date);

    const yesVotes = gameVotes.filter(v => v.vote === 'yes');
    const maybeVotes = gameVotes.filter(v => v.vote === 'maybe');
    const noVotes = gameVotes.filter(v => v.vote === 'no');

    content.innerHTML = `
        <div class="modal-header">
            <h2>${game.opponent}</h2>
        </div>
        <div class="modal-body">
            <div class="next-game-details" style="margin-bottom: 16px;">
                <div class="next-game-detail">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                    ${formatDate(game.date)} at ${formatTime(game.date)}
                </div>
                ${game.location ? `
                <div class="next-game-detail">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                    ${game.location}
                </div>` : ''}
            </div>

            <!-- Vote Section -->
            ${!game.completed ? `
            <div class="vote-section">
                <h3>🗳️ Vote Your Availability</h3>
                <div class="vote-player-select">
                    <select id="vote-player-select">
                        <option value="">Select your name...</option>
                        ${players.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}
                    </select>
                </div>
                <div class="vote-buttons">
                    <button class="btn btn--vote btn--vote-yes" onclick="castVote('${gameId}', 'yes')">✅ I'm In</button>
                    <button class="btn btn--vote btn--vote-maybe" onclick="castVote('${gameId}', 'maybe')">🤔 Maybe</button>
                    <button class="btn btn--vote btn--vote-no" onclick="castVote('${gameId}', 'no')">❌ Can't Make It</button>
                </div>
            </div>` : ''}

            <!-- Votes List -->
            <div class="vote-list">
                ${yesVotes.length > 0 ? `
                <h4>✅ Available (${yesVotes.length})</h4>
                <div class="vote-entries">
                    ${yesVotes.map(v => {
                        const p = getPlayerById(v.playerId);
                        return p ? `<div class="vote-entry"><span class="vote-dot vote-dot--yes"></span>${p.name}</div>` : '';
                    }).join('')}
                </div>` : ''}

                ${maybeVotes.length > 0 ? `
                <h4 style="margin-top:16px">🤔 Maybe (${maybeVotes.length})</h4>
                <div class="vote-entries">
                    ${maybeVotes.map(v => {
                        const p = getPlayerById(v.playerId);
                        return p ? `<div class="vote-entry"><span class="vote-dot vote-dot--maybe"></span>${p.name}</div>` : '';
                    }).join('')}
                </div>` : ''}

                ${noVotes.length > 0 ? `
                <h4 style="margin-top:16px">❌ Not Available (${noVotes.length})</h4>
                <div class="vote-entries">
                    ${noVotes.map(v => {
                        const p = getPlayerById(v.playerId);
                        return p ? `<div class="vote-entry"><span class="vote-dot vote-dot--no"></span>${p.name}</div>` : '';
                    }).join('')}
                </div>` : ''}

                ${gameVotes.length === 0 ? '<p class="empty-text">No votes yet. Be the first!</p>' : ''}
            </div>

            <!-- Game Actions -->
            <div class="modal-game-actions">
                ${!game.completed ? `
                    <button class="btn btn--secondary" onclick="markGameComplete('${gameId}')">
                        ✅ Mark as Completed
                    </button>
                ` : `
                    <button class="btn btn--primary" onclick="openStatsModal('${gameId}')">
                        📊 Record Stats
                    </button>
                `}
                <button class="btn btn--danger" onclick="deleteGame('${gameId}')">
                    🗑️ Delete Game
                </button>
            </div>
        </div>
    `;

    overlay.classList.add('open');
}

function closeGameModal() {
    document.getElementById('modal-overlay').classList.remove('open');
}

document.getElementById('modal-close').addEventListener('click', closeGameModal);
document.getElementById('modal-overlay').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeGameModal();
});

// ============================================
// VOTING
// ============================================

function castVote(gameId, vote) {
    const playerSelect = document.getElementById('vote-player-select');
    const playerId = playerSelect.value;

    if (!playerId) {
        showToast('Please select your name first!', 'error');
        return;
    }

    // Remove existing vote for this player on this game
    votes = votes.filter(v => !(v.gameId === gameId && v.playerId === playerId));

    // Add new vote
    votes.push({ gameId, playerId, vote });
    saveData(STORAGE_KEYS.VOTES, votes);

    const player = getPlayerById(playerId);
    const voteLabel = vote === 'yes' ? '✅ Available' : vote === 'maybe' ? '🤔 Maybe' : '❌ Not available';
    showToast(`${player.name} voted: ${voteLabel}`);

    // Re-render modal
    openGameModal(gameId);
    renderDashboard();
}

// ============================================
// GAME MANAGEMENT
// ============================================

function markGameComplete(gameId) {
    const game = games.find(g => g.id === gameId);
    if (game) {
        game.completed = true;
        saveData(STORAGE_KEYS.GAMES, games);
        showToast('Game marked as completed!');
        closeGameModal();
        renderGames();
        renderDashboard();

        // Open stats modal
        setTimeout(() => openStatsModal(gameId), 400);
    }
}

function deleteGame(gameId) {
    if (!confirm('Are you sure you want to delete this game?')) return;

    games = games.filter(g => g.id !== gameId);
    votes = votes.filter(v => v.gameId !== gameId);
    stats = stats.filter(s => s.gameId !== gameId);

    saveData(STORAGE_KEYS.GAMES, games);
    saveData(STORAGE_KEYS.VOTES, votes);
    saveData(STORAGE_KEYS.STATS, stats);

    showToast('Game deleted');
    closeGameModal();
    renderGames();
    renderDashboard();
}

// ============================================
// STATS MODAL
// ============================================

function openStatsModal(gameId) {
    const game = games.find(g => g.id === gameId);
    if (!game) return;

    const overlay = document.getElementById('stats-modal-overlay');
    const content = document.getElementById('stats-modal-content');

    // Get existing stats for this game
    const gameStats = getGameStats(gameId);

    content.innerHTML = `
        <div class="modal-header">
            <h2>📊 Record Stats — ${game.opponent}</h2>
        </div>
        <div class="modal-body">
            <p style="color: var(--text-secondary); margin-bottom: 20px; font-size: 14px;">
                Enter goals and assists for each player who participated.
            </p>
            <div class="stats-form" id="stats-form">
                ${players.map(p => {
                    const existing = gameStats.find(s => s.playerId === p.id);
                    return `
                    <div class="stats-form-row">
                        <span class="player-name-label">${p.name}</span>
                        <div class="stat-input-group">
                            <label>⚽</label>
                            <input type="number" min="0" max="50" value="${existing ? existing.goals : 0}" 
                                   data-player="${p.id}" data-type="goals">
                        </div>
                        <div class="stat-input-group">
                            <label>🎯</label>
                            <input type="number" min="0" max="50" value="${existing ? existing.assists : 0}" 
                                   data-player="${p.id}" data-type="assists">
                        </div>
                    </div>`;
                }).join('')}
            </div>
            <div style="margin-top: 20px; display: flex; gap: 12px;">
                <button class="btn btn--primary btn--lg" onclick="saveStats('${gameId}')">Save Stats</button>
                <button class="btn btn--secondary" onclick="closeStatsModal()">Cancel</button>
            </div>
        </div>
    `;

    overlay.classList.add('open');
}

function closeStatsModal() {
    document.getElementById('stats-modal-overlay').classList.remove('open');
}

document.getElementById('stats-modal-close').addEventListener('click', closeStatsModal);
document.getElementById('stats-modal-overlay').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeStatsModal();
});

function saveStats(gameId) {
    const form = document.getElementById('stats-form');
    const inputs = form.querySelectorAll('input[type="number"]');

    // Remove existing stats for this game
    stats = stats.filter(s => s.gameId !== gameId);

    // Collect new stats
    const playerStats = {};
    inputs.forEach(input => {
        const playerId = input.dataset.player;
        const type = input.dataset.type;
        const value = parseInt(input.value) || 0;

        if (!playerStats[playerId]) {
            playerStats[playerId] = { gameId, playerId, goals: 0, assists: 0 };
        }
        playerStats[playerId][type] = value;
    });

    // Only save stats for players who have goals or assists
    Object.values(playerStats).forEach(ps => {
        if (ps.goals > 0 || ps.assists > 0) {
            stats.push(ps);
        }
    });

    saveData(STORAGE_KEYS.STATS, stats);
    showToast('Stats saved!');
    closeStatsModal();
    renderDashboard();
    renderLeaderboard();
}

// ============================================
// LEADERBOARD
// ============================================

function renderLeaderboard() {
    renderLeaderboardList('goals-leaderboard', 'goals');
    renderLeaderboardList('assists-leaderboard', 'assists');
}

function renderLeaderboardList(containerId, type) {
    const container = document.getElementById(containerId);

    const sorted = players.map(p => ({
        ...p,
        value: type === 'goals' ? getPlayerTotalGoals(p.id) : getPlayerTotalAssists(p.id)
    })).filter(p => p.value > 0).sort((a, b) => b.value - a.value);

    if (sorted.length === 0) {
        container.innerHTML = `<p class="empty-text">No ${type} recorded yet</p>`;
        return;
    }

    container.innerHTML = `
        <div class="leaderboard-list">
            ${sorted.map((p, i) => `
                <div class="leaderboard-item ${i === 0 ? 'leaderboard-item--top' : ''}">
                    <div class="lb-rank ${i < 3 ? `lb-rank--${i + 1}` : ''}">${i + 1}</div>
                    <div class="lb-player-info">
                        <div class="lb-player-name">${p.name}</div>
                        <div class="lb-player-position">${getPositionFullName(p.position)}</div>
                    </div>
                    <div class="lb-stat">${p.value}</div>
                </div>
            `).join('')}
        </div>
    `;
}

// ============================================
// PLAYERS
// ============================================

function renderPlayers() {
    const container = document.getElementById('players-grid');

    if (players.length === 0) {
        container.innerHTML = `
            <div class="card" style="grid-column: 1 / -1;">
                <div class="card-body">
                    <p class="empty-text">No players added yet. Add your squad above!</p>
                </div>
            </div>
        `;
        return;
    }

    container.innerHTML = players.map(p => {
        const goals = getPlayerTotalGoals(p.id);
        const assists = getPlayerTotalAssists(p.id);
        const gamesPlayed = new Set(stats.filter(s => s.playerId === p.id).map(s => s.gameId)).size;

        return `
            <div class="player-card">
                <div class="player-avatar player-avatar--${p.position}">
                    ${getInitials(p.name)}
                    ${p.number ? `<span class="player-number">${p.number}</span>` : ''}
                </div>
                <div class="player-name">${p.name}</div>
                <div class="player-position">${getPositionFullName(p.position)}</div>
                <div class="player-stats">
                    <div class="player-stat">
                        <span class="player-stat-value">${goals}</span>
                        <span class="player-stat-label">Goals</span>
                    </div>
                    <div class="player-stat">
                        <span class="player-stat-value">${assists}</span>
                        <span class="player-stat-label">Assists</span>
                    </div>
                    <div class="player-stat">
                        <span class="player-stat-value">${gamesPlayed}</span>
                        <span class="player-stat-label">Games</span>
                    </div>
                </div>
                <div class="player-card-actions">
                    <button class="btn btn--secondary btn--sm" onclick="editPlayer('${p.id}')">Edit</button>
                    <button class="btn btn--danger btn--sm" onclick="removePlayer('${p.id}')">Remove</button>
                </div>
            </div>
        `;
    }).join('');
}

// Add player form
document.getElementById('add-player-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('player-name').value.trim();
    const position = document.getElementById('player-position').value;
    const number = document.getElementById('player-number').value;

    if (!name) return;

    // Check for duplicate name
    if (players.find(p => p.name.toLowerCase() === name.toLowerCase())) {
        showToast('A player with this name already exists!', 'error');
        return;
    }

    const player = {
        id: generateId(),
        name,
        position,
        number: number ? parseInt(number) : null,
        createdAt: new Date().toISOString()
    };

    players.push(player);
    saveData(STORAGE_KEYS.PLAYERS, players);

    e.target.reset();
    showToast(`${name} added to the squad!`);
    renderPlayers();
    renderDashboard();
});

function removePlayer(playerId) {
    const player = getPlayerById(playerId);
    if (!player) return;
    if (!confirm(`Remove ${player.name} from the squad?`)) return;

    players = players.filter(p => p.id !== playerId);
    votes = votes.filter(v => v.playerId !== playerId);
    stats = stats.filter(s => s.playerId !== playerId);

    saveData(STORAGE_KEYS.PLAYERS, players);
    saveData(STORAGE_KEYS.VOTES, votes);
    saveData(STORAGE_KEYS.STATS, stats);

    showToast(`${player.name} removed`);
    renderPlayers();
    renderDashboard();
    renderLeaderboard();
}

function editPlayer(playerId) {
    const player = getPlayerById(playerId);
    if (!player) return;

    const overlay = document.getElementById('modal-overlay');
    const content = document.getElementById('modal-content');

    content.innerHTML = `
        <div class="modal-header">
            <h2>✏️ Edit Player</h2>
        </div>
        <div class="modal-body">
            <form id="edit-player-form" style="display: flex; flex-direction: column; gap: 16px;">
                <div class="form-group">
                    <label for="edit-player-name">Name</label>
                    <input type="text" id="edit-player-name" value="${player.name}" required>
                </div>
                <div class="form-group">
                    <label for="edit-player-position">Position</label>
                    <select id="edit-player-position">
                        <option value="GK" ${player.position === 'GK' ? 'selected' : ''}>Goalkeeper</option>
                        <option value="DEF" ${player.position === 'DEF' ? 'selected' : ''}>Defender</option>
                        <option value="MID" ${player.position === 'MID' ? 'selected' : ''}>Midfielder</option>
                        <option value="FWD" ${player.position === 'FWD' ? 'selected' : ''}>Forward</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="edit-player-number">Number</label>
                    <input type="number" id="edit-player-number" value="${player.number || ''}" min="1" max="99">
                </div>
                <div style="display: flex; gap: 12px;">
                    <button type="submit" class="btn btn--primary">Save Changes</button>
                    <button type="button" class="btn btn--secondary" onclick="closeGameModal()">Cancel</button>
                </div>
            </form>
        </div>
    `;

    overlay.classList.add('open');

    document.getElementById('edit-player-form').addEventListener('submit', (e) => {
        e.preventDefault();
        player.name = document.getElementById('edit-player-name').value.trim();
        player.position = document.getElementById('edit-player-position').value;
        player.number = document.getElementById('edit-player-number').value ? parseInt(document.getElementById('edit-player-number').value) : null;

        saveData(STORAGE_KEYS.PLAYERS, players);
        showToast('Player updated!');
        closeGameModal();
        renderPlayers();
        renderDashboard();
        renderLeaderboard();
    });
}

// ============================================
// KEYBOARD SHORTCUTS
// ============================================

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeGameModal();
        closeStatsModal();
    }
});

// ============================================
// INITIAL RENDER
// ============================================

function init() {
    renderDashboard();
    renderGames();
    renderLeaderboard();
    renderPlayers();
}

init();
