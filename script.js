const savedScores = JSON.parse(localStorage.getItem('solarScores')) || { red: 0, blue: 0 };
let scores = savedScores;
let currentTeam = 'red'; 
let activeTeamInModal = 'red'; 
let gridState = Array(9).fill(null);
let activeCategories = Object.keys(questionDatabase);
let currentQuestion = null;
let currentGridIndex = null;
let timerInterval = null;
let timeLeft = 10;
let roundBet = 0;
let powerUpsActive = { red: false, blue: false };
let attemptsInModal = 0; 
let usedQuestions = JSON.parse(localStorage.getItem('solarUsedQuestions')) || {};
const SVG_X = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" width="60" height="60"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
const SVG_O = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" width="60" height="60"><circle cx="12" cy="12" r="9"></circle></svg>`;
const setupScreen = document.getElementById('setup-screen');
const startGameBtn = document.getElementById('start-game');
const resetScoresBtn = document.getElementById('reset-scores');
const gridItems = document.querySelectorAll('.grid-item');
const modal = document.getElementById('question-modal');
const modalContent = modal.querySelector('.modal-content');
const modalText = document.getElementById('question-text');
const modalCategory = document.getElementById('modal-category');
const scoreRedText = document.getElementById('score-red');
const scoreBlueText = document.getElementById('score-blue');
const currentCategoryBadge = document.getElementById('current-category');
const timerProgress = document.getElementById('timer-progress');
const roundBetUI = document.getElementById('round-bet-ui');
const triggerAuctionBtn = document.getElementById('trigger-auction');
const modalMiniTimer = document.getElementById('modal-mini-timer');
const turnIndicatorModal = document.getElementById('turn-indicator-modal');
const bettingPhase = document.getElementById('betting-phase');
const questionPhase = document.getElementById('question-phase');
const betInput = document.getElementById('bet-amount');
const confirmBetBtn = document.getElementById('confirm-bet');
const markCorrectBtn = document.getElementById('mark-correct');
const markWrongBtn = document.getElementById('mark-wrong');
const nextQuestionBtn = document.getElementById('next-question');
const revealAnswerBtn = document.getElementById('reveal-answer-btn');
const answerArea = document.getElementById('answer-area');
const answerText = document.getElementById('answer-text');
const anotherQuestionBtn = document.getElementById('another-question-btn');
const toastContainer = document.getElementById('toast-container');
updateUI();
startGameBtn.addEventListener('click', () => {
    setupScreen.classList.remove('active');
    resetBoard();
    showToast('المسابقة نشطة، ابدأ المزاد أولاً', 'info');
});
resetScoresBtn.addEventListener('click', () => {
    if(confirm('تصفير السجل نهائيا؟ (سيتم أيضاً تصفير الأسئلة المستخدمة)')) {
        scores = { red: 0, blue: 0 };
        usedQuestions = {};
        saveScores();
        saveUsedQuestions();
        updateUI();
    }
});
triggerAuctionBtn.addEventListener('click', openAuction);
gridItems.forEach(item => {
    item.addEventListener('click', () => {
        const index = item.dataset.index;
        if (gridState[index] !== null) return;
        if (roundBet === 0) return showToast('يرجى تحديد رهان الجولة أولاً', 'warning');
        currentGridIndex = index;
        openQuestionFlow();
    });
});
function openAuction() {
    modal.classList.add('active');
    bettingPhase.classList.add('active');
    questionPhase.classList.remove('active');
    modalContent.className = 'modal-content';
    betInput.focus();
    betInput.select();
}
confirmBetBtn.addEventListener('click', () => {
    roundBet = parseInt(betInput.value) || 0;
    roundBetUI.innerText = `رهان الجولة: ${roundBet}ن`;
    modal.classList.remove('active');
    showToast('تم اعتماد رهان الجولة النهائية', 'success');
});
function openQuestionFlow() {
    activeTeamInModal = currentTeam; 
    attemptsInModal = 0;
    showQuestion();
}
function showQuestion() {
    clearInterval(timerInterval); 
    const catPool = activeCategories;
    const cat = catPool[Math.floor(Math.random() * catPool.length)];
    let availableQuestions = questionDatabase[cat].filter(q => !usedQuestions[cat]?.includes(q.q));
    if (availableQuestions.length === 0) {
        usedQuestions[cat] = [];
        availableQuestions = questionDatabase[cat];
    }
    answerText.innerText = '';
    answerArea.classList.add('answer-hidden');
    revealAnswerBtn.classList.remove('hidden');
    anotherQuestionBtn.classList.remove('show');
    currentQuestion = availableQuestions[Math.floor(Math.random() * availableQuestions.length)];
    if (!usedQuestions[cat]) usedQuestions[cat] = [];
    usedQuestions[cat].push(currentQuestion.q);
    saveUsedQuestions();
    modalCategory.innerText = cat;
    modalText.innerText = currentQuestion.q;
    answerText.innerText = currentQuestion.a;
    nextQuestionBtn.classList.remove('show');
    bettingPhase.classList.remove('active');
    questionPhase.classList.add('active');
    modal.classList.add('active');
    updateModalTurnUI();
    startTeamTimer();
}
function startTeamTimer() {
    const opponent = activeTeamInModal === 'red' ? 'blue' : 'red';
    const isHalfTimeActive = powerUpsActive[opponent]; 
    const baseTime = isHalfTimeActive ? 5 : 10;
    document.getElementById('timer-circle-ui').style.filter = isHalfTimeActive ? 'drop-shadow(0 0 15px var(--red))' : 'none';
    timerProgress.classList.toggle('time-warning', isHalfTimeActive);
    startTimer(baseTime);
}
function startTimer(seconds) {
    clearInterval(timerInterval);
    timeLeft = seconds;
    const total = seconds;
    updateTimerUI(total);
    timerInterval = setInterval(() => {
        timeLeft--;
        updateTimerUI(total);
        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            handleQuestionTimeout();
        }
    }, 1000);
}
function handleQuestionTimeout() {
    attemptsInModal++;
    if (attemptsInModal === 1) {
        activeTeamInModal = activeTeamInModal === 'red' ? 'blue' : 'red';
        showToast('انتهى الوقت! الدور للفريق الآخر', 'info');
        updateModalTurnUI();
        startTeamTimer(); 
    } else {
        showToast('فشل الجميع! اطلب سؤالاً جديداً', 'warning');
        nextQuestionBtn.classList.add('show');
    }
}
nextQuestionBtn.addEventListener('click', () => {
    activeTeamInModal = currentTeam;
    attemptsInModal = 0;
    showQuestion();
});
revealAnswerBtn.addEventListener('click', () => {
    clearInterval(timerInterval);
    answerArea.classList.remove('answer-hidden');
    revealAnswerBtn.classList.add('hidden');
    anotherQuestionBtn.classList.add('show');
});
anotherQuestionBtn.addEventListener('click', () => {
    activeTeamInModal = currentTeam;
    attemptsInModal = 0;
    showQuestion();
    showToast('تم استدعاء سؤال بديل', 'info');
});
function updateTimerUI(total) {
    modalMiniTimer.innerText = timeLeft;
    const offset = 239 - (timeLeft / total) * 239;
    timerProgress.style.strokeDashoffset = offset;
}
function updateModalTurnUI() {
    modalContent.classList.remove('red-turn', 'blue-turn');
    modalContent.classList.add(activeTeamInModal === 'red' ? 'red-turn' : 'blue-turn');
    turnIndicatorModal.innerText = activeTeamInModal === 'red' ? 'دور الفريق الأحمر' : 'دور الفريق الأزرق';
}
window.adjustScore = (team, amount) => {
    scores[team] += amount;
    saveScores();
    updateUI();
};
window.buyPowerUp = (team) => {
    if (scores[team] < 30) return showToast('رصيدك لا يكفي', 'error');
    if (powerUpsActive[team]) return showToast('الميزة نشطة', 'info');
    scores[team] -= 30;
    powerUpsActive[team] = true;
    saveScores();
    updateUI();
    showToast('تم تفعيل ميزة خصم الوقت', 'success');
};
markCorrectBtn.addEventListener('click', () => {
    clearInterval(timerInterval);
    captureGrid(activeTeamInModal);
    showToast(`إجابة صحيحة للفريق ${activeTeamInModal === 'red' ? 'الأحمر' : 'الأزرق'}!`, 'success');
    finishTurn();
});
markWrongBtn.addEventListener('click', () => {
    handleQuestionTimeout();
});
function captureGrid(team) {
    gridState[currentGridIndex] = team;
    const item = gridItems[currentGridIndex];
    item.className = `grid-item ${team}`;
    item.innerHTML = team === 'red' ? SVG_X : SVG_O;
}
function finishTurn() {
    modal.classList.remove('active');
    currentTeam = currentTeam === 'red' ? 'blue' : 'red'; 
    updateUI();
    checkWinner();
}
function updateUI() {
    scoreRedText.innerText = scores.red;
    scoreBlueText.innerText = scores.blue;
    document.getElementById('score-red-container').classList.toggle('active-turn', currentTeam === 'red');
    document.getElementById('score-blue-container').classList.toggle('active-turn', currentTeam === 'blue');
    document.getElementById('tag-red').classList.toggle('show', powerUpsActive['red']);
    document.getElementById('tag-blue').classList.toggle('show', powerUpsActive['blue']);
    currentCategoryBadge.innerText = currentTeam === 'red' ? 'دور الفريق الأحمر' : 'دور الفريق الأزرق';
}
function checkWinner() {
    const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    let winner = null;
    for (let p of wins) {
        if (gridState[p[0]] && gridState[p[0]] === gridState[p[1]] && gridState[p[0]] === gridState[p[2]]) {
            winner = gridState[p[0]];
            break;
        }
    }
    if (winner) {
        finalizeRound(winner);
    } else if (!gridState.includes(null)) {
        finalizeRound('draw');
    }
}
function finalizeRound(winner) {
    if (winner === 'draw') {
        showToast('تعادل! لا تغيير في النقاط', 'info');
    } else {
        const loser = winner === 'red' ? 'blue' : 'red';
        scores[winner] += roundBet;
        scores[loser] -= roundBet;
        saveScores();
        updateUI();
        showToast(`فوز ${winner === 'red' ? 'الأحمر' : 'الأزرق'} بـ ${roundBet}ن`, 'success');
    }
    powerUpsActive = { red: false, blue: false };
    roundBet = 0;
    roundBetUI.innerText = `رهان الجولة: 0ن`;
    setTimeout(resetBoard, 3000);
}
function resetBoard() {
    gridState = Array(9).fill(null);
    gridItems.forEach(item => {
        item.className = 'grid-item';
        item.innerHTML = '';
    });
    updateUI();
}
function saveScores() {
    localStorage.setItem('solarScores', JSON.stringify(scores));
}
function saveUsedQuestions() {
    localStorage.setItem('solarUsedQuestions', JSON.stringify(usedQuestions));
}
function showToast(message, type) {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerText = message;
    toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
}