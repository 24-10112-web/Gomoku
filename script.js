const BOARD_SIZE = 19;
const PLAYER = 1; // Black
const COMPUTER = 2; // White
const EMPTY = 0;

let board = [];
let currentPlayer = PLAYER;
let gameActive = false;
let turnCount = 0;
let lastMoveCoords = null;
let lastStoneElement = null;
let gameMode = 'single'; // 'single' or 'multi'

// DOM Elements
const introScreen = document.getElementById('intro-screen');
const gameScreen = document.getElementById('game-screen');
const resultScreen = document.getElementById('result-screen');
const boardElement = document.getElementById('board');
const turnIndicator = document.getElementById('turn-indicator');
const turnCountElement = document.getElementById('turn-count');
const lastMoveElement = document.getElementById('last-move');
const resultMessage = document.getElementById('result-message');
const resultDetail = document.getElementById('result-detail');

// Buttons
document.getElementById('start-single-btn').addEventListener('click', () => startGame('single'));
document.getElementById('start-multi-btn').addEventListener('click', () => startGame('multi'));
document.getElementById('restart-btn').addEventListener('click', () => startGame(gameMode));
document.getElementById('play-again-btn').addEventListener('click', () => startGame(gameMode));

function switchScreen(screenElement) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    screenElement.classList.add('active');
}

function startGame(mode) {
    gameMode = mode;
    board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(EMPTY));
    currentPlayer = PLAYER;
    gameActive = true;
    turnCount = 0;
    lastMoveCoords = null;
    lastStoneElement = null;
    
    renderBoard();
    updateInfoPanel();
    switchScreen(gameScreen);
}

function getCoordinateString(r, c) {
    // 19x19 standard: Columns A-T (skipping I), Rows 1-19 from top to bottom.
    const cols = "ABCDEFGHJKLMNOPQRST";
    return cols[c] + (r + 1);
}

function renderBoard() {
    boardElement.innerHTML = '';
    
    // Hoshi (Star points) on a 19x19 board
    const hoshiPoints = [
        [3,3], [3,9], [3,15],
        [9,3], [9,9], [9,15],
        [15,3], [15,9], [15,15]
    ];

    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            const cell = document.createElement('div');
            cell.classList.add('cell');
            cell.dataset.row = r;
            cell.dataset.col = c;
            
            // Add Hoshi class if it's a star point
            if (hoshiPoints.some(pt => pt[0] === r && pt[1] === c)) {
                cell.classList.add('hoshi');
            }
            
            // Hover effect element
            const ghost = document.createElement('div');
            ghost.classList.add('ghost-stone');
            cell.appendChild(ghost);
            
            cell.addEventListener('click', handleCellClick);
            boardElement.appendChild(cell);
        }
    }
}

function updateInfoPanel() {
    if (currentPlayer === PLAYER) {
        turnIndicator.textContent = gameMode === 'single' ? '흑 (당신)' : '흑 차례';
        turnIndicator.className = 'info-value black-turn';
    } else {
        turnIndicator.textContent = gameMode === 'single' ? '백 (AI 생각중...)' : '백 차례';
        turnIndicator.className = 'info-value white-turn';
    }
    
    turnCountElement.textContent = turnCount + ' 수';
    
    if (lastMoveCoords) {
        lastMoveElement.textContent = getCoordinateString(lastMoveCoords.r, lastMoveCoords.c);
    } else {
        lastMoveElement.textContent = '-';
    }
}

function handleCellClick(e) {
    if (!gameActive) return;
    if (gameMode === 'single' && currentPlayer !== PLAYER) return;
    
    const cell = e.currentTarget;
    const r = parseInt(cell.dataset.row);
    const c = parseInt(cell.dataset.col);
    
    if (board[r][c] !== EMPTY) return;
    
    makeMove(r, c, currentPlayer);
    
    if (checkWin(r, c, currentPlayer)) {
        endGame(currentPlayer);
    } else {
        currentPlayer = currentPlayer === PLAYER ? COMPUTER : PLAYER;
        updateInfoPanel();
        
        if (gameMode === 'single' && currentPlayer === COMPUTER) {
            // Timeout allows UI to render "AI thinking..." before AI blocks the thread
            setTimeout(computerMove, 50);
        }
    }
}

function makeMove(r, c, playerType) {
    board[r][c] = playerType;
    turnCount++;
    lastMoveCoords = {r, c};
    
    const cellIndex = r * BOARD_SIZE + c;
    const cellElement = boardElement.children[cellIndex];
    
    // Remove last-move marker from previous stone
    if (lastStoneElement) {
        lastStoneElement.classList.remove('last-move');
    }
    
    const stone = document.createElement('div');
    stone.classList.add('stone');
    stone.classList.add(playerType === PLAYER ? 'black' : 'white');
    stone.classList.add('last-move');
    
    cellElement.appendChild(stone);
    lastStoneElement = stone;
}

function getRelevantCells() {
    // Only evaluate cells near existing stones (max dist = 2)
    const candidates = new Set();
    const bounds = 2;
    let hasStones = false;
    
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if (board[r][c] !== EMPTY) {
                hasStones = true;
                for (let i = -bounds; i <= bounds; i++) {
                    for (let j = -bounds; j <= bounds; j++) {
                        const nr = r + i;
                        const nc = c + j;
                        if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === EMPTY) {
                            candidates.add(`${nr},${nc}`);
                        }
                    }
                }
            }
        }
    }
    
    if (!hasStones) {
        return [{r: 9, c: 9}]; // Center if board empty
    }
    
    return Array.from(candidates).map(str => {
        const [r, c] = str.split(',').map(Number);
        return {r, c};
    });
}

function computerMove() {
    if (!gameActive) return;

    let move = null;
    const candidateCells = getRelevantCells();
    const evaluatedCandidates = [];
    
    let winMove = null;
    let blockMove = null;
    
    for (const {r, c} of candidateCells) {
        // Can AI win?
        board[r][c] = COMPUTER;
        if (checkWin(r, c, COMPUTER, false)) winMove = {r, c};
        board[r][c] = EMPTY;
        
        // Can Player win next?
        board[r][c] = PLAYER;
        if (checkWin(r, c, PLAYER, false)) blockMove = {r, c};
        board[r][c] = EMPTY;
    }
    
    if (winMove) {
        move = winMove;
    } else if (blockMove) {
        move = blockMove;
    } else {
        // Evaluate candidates
        for (const {r, c} of candidateCells) {
            const score = evaluateMove(r, c);
            evaluatedCandidates.push({r, c, score: score + Math.random()}); // rand for tie-break
        }
        
        evaluatedCandidates.sort((a, b) => b.score - a.score);
        if (evaluatedCandidates.length > 0) {
            move = evaluatedCandidates[0];
        } else {
            endGame(EMPTY);
            return;
        }
    }
    
    makeMove(move.r, move.c, COMPUTER);
    
    if (checkWin(move.r, move.c, COMPUTER, true)) {
        endGame(COMPUTER);
    } else {
        currentPlayer = PLAYER;
        updateInfoPanel();
    }
}

function evaluateMove(r, c) {
    let score = 0;
    const dirs = [[0,1], [1,0], [1,1], [1,-1]];
    
    dirs.forEach(([dr, dc]) => {
        let playerConsecutive = 0;
        let compConsecutive = 0;
        
        for (let i = -4; i <= 4; i++) {
            if (i === 0) continue;
            const nr = r + dr * i;
            const nc = c + dc * i;
            
            if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE) {
                if (board[nr][nc] === PLAYER) {
                    playerConsecutive++;
                } else if (board[nr][nc] === COMPUTER) {
                    compConsecutive++;
                }
            }
        }
        
        score += compConsecutive * 10;
        score += playerConsecutive * 8;
    });
    
    const centerDist = Math.abs(r - Math.floor(BOARD_SIZE/2)) + Math.abs(c - Math.floor(BOARD_SIZE/2));
    score += (20 - centerDist);
    
    return score;
}

function checkWin(r, c, playerType, highlight = true) {
    const dirs = [[0,1], [1,0], [1,1], [1,-1]];
    
    for (let [dr, dc] of dirs) {
        let count = 1;
        let winningStones = [{r, c}];
        
        // Forward
        for (let i = 1; i < 5; i++) {
            const nr = r + dr * i;
            const nc = c + dc * i;
            if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === playerType) {
                count++;
                winningStones.push({r: nr, c: nc});
            } else {
                break;
            }
        }
        
        // Backward
        for (let i = 1; i < 5; i++) {
            const nr = r - dr * i;
            const nc = c - dc * i;
            if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === playerType) {
                count++;
                winningStones.push({r: nr, c: nc});
            } else {
                break;
            }
        }
        
        if (count >= 5) {
            if (highlight && gameActive) highlightWinningStones(winningStones);
            return true;
        }
    }
    return false;
}

function highlightWinningStones(stones) {
    stones.forEach(({r, c}) => {
        const cellIndex = r * BOARD_SIZE + c;
        const stoneElement = boardElement.children[cellIndex].querySelector('.stone');
        if (stoneElement) {
            stoneElement.classList.add('winning');
        }
    });
}

function endGame(winner) {
    gameActive = false;
    setTimeout(() => {
        if (winner === PLAYER) {
            resultMessage.textContent = '흑 불계승!';
            resultMessage.style.color = '#111';
            resultDetail.textContent = gameMode === 'single' ? `당신이 ${turnCount}수 만에 승리했습니다.` : `흑돌이 ${turnCount}수 만에 승리했습니다.`;
        } else if (winner === COMPUTER) {
            resultMessage.textContent = '백 불계승!';
            resultMessage.style.color = '#555';
            resultDetail.textContent = gameMode === 'single' ? `AI가 ${turnCount}수 만에 승리했습니다.` : `백돌이 ${turnCount}수 만에 승리했습니다.`;
        } else {
            resultMessage.textContent = '무승부!';
            resultMessage.style.color = '#333';
            resultDetail.textContent = '더 이상 돌을 놓을 곳이 없습니다.';
        }
        switchScreen(resultScreen);
    }, 1500); 
}

// Initialize
window.addEventListener('DOMContentLoaded', () => {
    switchScreen(introScreen);
});
