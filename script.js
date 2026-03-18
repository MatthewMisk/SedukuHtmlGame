document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const boardEl = document.querySelector('.sudoku-board');
    const numpadEl = document.querySelector('.sudoku-numpad');
    const timerEl = document.querySelector('.sudoku-timer');
    const scoreEl = document.querySelector('.sudoku-score');
    const errorsEl = document.querySelector('.sudoku-errors');
    const difficultySelect = document.querySelector('.sudoku-difficulty');
    const themeToggle = document.querySelector('.sudoku-theme-toggle');
    const hintBtn = document.querySelector('.sudoku-hint-btn');
    const eraserBtn = document.querySelector('.sudoku-eraser-btn');
    const notesBtn = document.querySelector('.sudoku-notes-btn');
    const modalEl = document.querySelector('.sudoku-modal');
    const restartBtn = document.querySelector('.sudoku-restart-btn');

    // Safety Checks
    if (!boardEl || !numpadEl || !timerEl || !scoreEl || !errorsEl) return;

    // Game State
    let solution = [];
    let current = [];
    let initial =[];
    let notes =[];
    let noteMode = false;
    let selectedR = -1;
    let selectedC = -1;
    let timer = 0;
    let timerInterval = null;
    let errorsCount = 0;
    let scoreVal = 0;

    // Sudoku Generator Logic
    const SudokuCore = {
        BLANK: 0,
        isValid(board, row, col, num) {
            for (let x = 0; x < 9; x++) {
                if (board[row][x] === num) return false;
                if (board[x][col] === num) return false;
            }
            let startRow = row - (row % 3);
            let startCol = col - (col % 3);
            for (let i = 0; i < 3; i++) {
                for (let j = 0; j < 3; j++) {
                    if (board[i + startRow][j + startCol] === num) return false;
                }
            }
            return true;
        },
        fillBoard(board) {
            for (let i = 0; i < 9; i++) {
                for (let j = 0; j < 9; j++) {
                    if (board[i][j] === this.BLANK) {
                        let nums =[1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5);
                        for (let num of nums) {
                            if (this.isValid(board, i, j, num)) {
                                board[i][j] = num;
                                if (this.fillBoard(board)) return true;
                                board[i][j] = this.BLANK;
                            }
                        }
                        return false;
                    }
                }
            }
            return true;
        },
        countSolutions(board, limit = 2) {
            for (let r = 0; r < 9; r++) {
                for (let c = 0; c < 9; c++) {
                    if (board[r][c] === this.BLANK) {
                        let count = 0;
                        for (let num = 1; num <= 9; num++) {
                            if (this.isValid(board, r, c, num)) {
                                board[r][c] = num;
                                count += this.countSolutions(board, limit);
                                board[r][c] = this.BLANK;
                                if (count >= limit) return count;
                            }
                        }
                        return count;
                    }
                }
            }
            return 1;
        },
        generate(difficulty) {
            let sol = Array.from({ length: 9 }, () => Array(9).fill(0));
            this.fillBoard(sol);
            
            let puzzle = sol.map(row => [...row]);
            let targetBlanks = difficulty === 'hard' ? 50 : difficulty === 'medium' ? 40 : 30;
            
            let positions = Array.from({ length: 81 }, (_, i) => i).sort(() => Math.random() - 0.5);
            
            let blanks = 0;
            for (let pos of positions) {
                if (blanks >= targetBlanks) break;
                let r = Math.floor(pos / 9);
                let c = pos % 9;
                
                if (puzzle[r][c] !== this.BLANK) {
                    let backup = puzzle[r][c];
                    puzzle[r][c] = this.BLANK;
                    
                    if (this.countSolutions(puzzle) !== 1) {
                        puzzle[r][c] = backup; // Restore if not unique
                    } else {
                        blanks++;
                    }
                }
            }
            return { solution: sol, puzzle };
        }
    };

    function formatTime(seconds) {
        const m = Math.floor(seconds / 60).toString().padStart(2, '0');
        const s = (seconds % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    }

    function updateStats() {
        if (timerEl) timerEl.textContent = formatTime(timer);
        if (scoreEl) scoreEl.textContent = `Score: ${scoreVal}`;
        if (errorsEl) errorsEl.textContent = `Errors: ${errorsCount}`;
    }

    function initBoardDOM() {
        boardEl.textContent = '';
        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                const cell = document.createElement('div');
                cell.className = 'sudoku-cell';
                cell.dataset.row = r;
                cell.dataset.col = c;
                cell.setAttribute('role', 'button');
                cell.setAttribute('tabindex', '0');
                
                cell.addEventListener('click', () => {
                    selectedR = r;
                    selectedC = c;
                    updateSelectionDOM();
                });
                
                boardEl.appendChild(cell);
            }
        }
    }

    function updateSelectionDOM() {
        document.querySelectorAll('.sudoku-cell').forEach(el => {
            el.classList.remove('sudoku-selected');
            if (parseInt(el.dataset.row) === selectedR && parseInt(el.dataset.col) === selectedC) {
                el.classList.add('sudoku-selected');
            }
        });
    }

    function updateBoardDOM() {
        const cells = document.querySelectorAll('.sudoku-cell');
        cells.forEach(cell => {
            const r = parseInt(cell.dataset.row);
            const c = parseInt(cell.dataset.col);
            
            cell.classList.remove('sudoku-fixed', 'sudoku-user-input');
            cell.textContent = '';
            
            if (initial[r][c] !== 0) {
                cell.textContent = initial[r][c];
                cell.classList.add('sudoku-fixed');
            } else if (current[r][c] !== 0) {
                cell.textContent = current[r][c];
                cell.classList.add('sudoku-user-input');
            } else if (notes[r] && notes[r][c] && notes[r][c].length > 0) {
                const notesGrid = document.createElement('div');
                notesGrid.className = 'sudoku-notes-grid';
                for (let i = 1; i <= 9; i++) {
                    const noteCell = document.createElement('div');
                    noteCell.className = 'sudoku-note-cell';
                    noteCell.textContent = notes[r][c].includes(i) ? i : '';
                    notesGrid.appendChild(noteCell);
                }
                cell.appendChild(notesGrid);
            }
        });
    }

    function renderNumpad() {
        numpadEl.textContent = '';
        for (let i = 1; i <= 9; i++) {
            const btn = document.createElement('button');
            btn.className = 'sudoku-btn sudoku-numpad-btn';
            btn.type = 'button';
            btn.textContent = i;
            btn.addEventListener('click', () => handleInput(i));
            numpadEl.appendChild(btn);
        }
    }

    function triggerAnim(element, animClass) {
        if (!element) return;
        element.classList.remove(animClass);
        void element.offsetWidth; // trigger reflow
        element.classList.add(animClass);
        setTimeout(() => {
            if (element) element.classList.remove(animClass);
        }, 600);
    }

    function checkAnimations(r, c, num) {
        let rowComplete = true;
        let colComplete = true;
        let boxComplete = true;
        
        for(let i = 0; i < 9; i++) {
            if(current[r][i] !== solution[r][i]) rowComplete = false;
            if(current[i][c] !== solution[i][c]) colComplete = false;
        }
        
        let startR = r - (r % 3);
        let startC = c - (c % 3);
        for(let i = 0; i < 3; i++) {
            for(let j = 0; j < 3; j++) {
                if(current[startR + i][startC + j] !== solution[startR + i][startC + j]) boxComplete = false;
            }
        }

        const cells = document.querySelectorAll('.sudoku-cell');
        
        if(rowComplete) {
            scoreVal += 100;
            cells.forEach(cell => {
                if(parseInt(cell.dataset.row) === r) triggerAnim(cell, 'sudoku-anim-pulse');
            });
        }
        if(colComplete) {
            scoreVal += 100;
            cells.forEach(cell => {
                if(parseInt(cell.dataset.col) === c) triggerAnim(cell, 'sudoku-anim-pulse');
            });
        }
        if(boxComplete) {
            scoreVal += 100;
            cells.forEach(cell => {
                const cr = parseInt(cell.dataset.row);
                const cc = parseInt(cell.dataset.col);
                if(cr >= startR && cr < startR + 3 && cc >= startC && cc < startC + 3) {
                    triggerAnim(cell, 'sudoku-anim-pulse');
                }
            });
        }

        let digitCount = 0;
        for(let i = 0; i < 9; i++) {
            for(let j = 0; j < 9; j++) {
                if(current[i][j] === num && current[i][j] === solution[i][j]) digitCount++;
            }
        }
        if(digitCount === 9) {
            scoreVal += 50;
            cells.forEach(cell => {
                if(current[parseInt(cell.dataset.row)][parseInt(cell.dataset.col)] === num) {
                    triggerAnim(cell, 'sudoku-anim-jump');
                }
            });
        }
        updateStats();
    }

    function saveGame() {
        const state = {
            initial, current, solution, notes,
            timer, errorsCount, scoreVal,
            difficulty: difficultySelect ? difficultySelect.value : 'easy'
        };
        localStorage.setItem('sudoku_pwa_save', JSON.stringify(state));
    }

    function loadGame() {
        const saved = localStorage.getItem('sudoku_pwa_save');
        if (saved) {
            try {
                const state = JSON.parse(saved);
                initial = state.initial;
                current = state.current;
                solution = state.solution;
                notes = state.notes || Array.from({ length: 9 }, () => Array.from({ length: 9 }, () =>[]));
                timer = state.timer;
                errorsCount = state.errorsCount;
                scoreVal = state.scoreVal;
                if (difficultySelect) difficultySelect.value = state.difficulty;
                return true;
            } catch (e) {
                console.error('Save file corrupted', e);
            }
        }
        return false;
    }

    function checkWin() {
        let isWin = true;
        for(let r = 0; r < 9; r++) {
            for(let c = 0; c < 9; c++) {
                if(current[r][c] !== solution[r][c]) {
                    isWin = false;
                    break;
                }
            }
        }
        if(isWin) {
            clearInterval(timerInterval);
            scoreVal += Math.max(0, 1000 - timer * 2); 
            localStorage.removeItem('sudoku_pwa_save');
            
            const finalTime = document.querySelector('.sudoku-modal-time');
            const finalScore = document.querySelector('.sudoku-modal-final-score');
            const finalErrors = document.querySelector('.sudoku-modal-error-count');
            
            if(modalEl && finalTime && finalScore && finalErrors) {
                finalTime.textContent = `Time: ${formatTime(timer)}`;
                finalScore.textContent = `Score: ${scoreVal}`;
                finalErrors.textContent = `Errors: ${errorsCount}`;
                modalEl.classList.remove('sudoku-hidden');
            }
        }
    }

    function handleInput(num) {
        if (selectedR === -1 || selectedC === -1) return;
        if (initial[selectedR][selectedC] !== 0) return; 
        
        if (noteMode) {
            if (current[selectedR][selectedC] !== 0) return;
            const cellNotes = notes[selectedR][selectedC];
            const index = cellNotes.indexOf(num);
            if (index > -1) cellNotes.splice(index, 1);
            else cellNotes.push(num);
            updateBoardDOM();
            saveGame();
            return;
        }

        if (current[selectedR][selectedC] === solution[selectedR][selectedC]) return; 

        if (num === solution[selectedR][selectedC]) {
            current[selectedR][selectedC] = num;
            notes[selectedR][selectedC] =[]; // Clear notes on correct placement
            scoreVal += 10;
            updateBoardDOM();
            checkAnimations(selectedR, selectedC, num);
            saveGame();
            checkWin();
        } else {
            errorsCount++;
            scoreVal = Math.max(0, scoreVal - 50);
            updateStats();
            saveGame();
            
            const cells = document.querySelectorAll('.sudoku-cell');
            cells.forEach(cell => {
                if (parseInt(cell.dataset.row) === selectedR && parseInt(cell.dataset.col) === selectedC) {
                    triggerAnim(cell, 'sudoku-anim-error');
                }
            });
        }
    }

    function eraseCell() {
        if (selectedR === -1 || selectedC === -1) return;
        if (initial[selectedR][selectedC] !== 0) return;
        current[selectedR][selectedC] = 0;
        notes[selectedR][selectedC] =[];
        updateBoardDOM();
        saveGame();
    }

    function toggleNoteMode() {
        noteMode = !noteMode;
        if (notesBtn) {
            notesBtn.textContent = `Notes: ${noteMode ? 'On' : 'Off'}`;
            notesBtn.classList.toggle('sudoku-note-active', noteMode);
        }
    }

    function initGame(forceNew = false) {
        if (forceNew || !loadGame()) {
            const diff = difficultySelect ? difficultySelect.value : 'easy';
            const generated = SudokuCore.generate(diff);
            solution = generated.solution;
            initial = generated.puzzle.map(r => [...r]);
            current = generated.puzzle.map(r => [...r]);
            notes = Array.from({ length: 9 }, () => Array.from({ length: 9 }, () =>[]));
            timer = 0;
            errorsCount = 0;
            scoreVal = 0;
            saveGame();
        }
        
        selectedR = -1;
        selectedC = -1;
        
        updateStats();
        clearInterval(timerInterval);
        timerInterval = setInterval(() => {
            timer++;
            updateStats();
            if (timer % 5 === 0) saveGame(); // Save timer periodically
        }, 1000);
        
        initBoardDOM();
        updateBoardDOM();
        renderNumpad();
    }

    // Event Listeners
    if (eraserBtn) eraserBtn.addEventListener('click', eraseCell);
    
    if (notesBtn) notesBtn.addEventListener('click', toggleNoteMode);

    if (hintBtn) {
        hintBtn.addEventListener('click', () => {
            if (selectedR === -1 || selectedC === -1) return;
            if (initial[selectedR][selectedC] !== 0 || current[selectedR][selectedC] !== 0) return;
            scoreVal = Math.max(0, scoreVal - 20); 
            
            // Temporarily disable note mode to force placement
            const wasNoteMode = noteMode;
            noteMode = false;
            handleInput(solution[selectedR][selectedC]);
            noteMode = wasNoteMode;
        });
    }

    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', newTheme);
        });
    }

    if (difficultySelect) {
        difficultySelect.addEventListener('change', () => initGame(true));
    }

    if (restartBtn) {
        restartBtn.addEventListener('click', () => {
            if (modalEl) modalEl.classList.add('sudoku-hidden');
            initGame(true);
        });
    }

    // Keyboard Support
    document.addEventListener('keydown', (e) => {
        if (modalEl && !modalEl.classList.contains('sudoku-hidden')) return;
        
        if (e.key >= '1' && e.key <= '9') {
            handleInput(parseInt(e.key));
        } else if (e.key === 'ArrowUp') {
            selectedR = selectedR === -1 ? 8 : (selectedR - 1 + 9) % 9;
            selectedC = selectedC === -1 ? 0 : selectedC;
            updateSelectionDOM();
        } else if (e.key === 'ArrowDown') {
            selectedR = selectedR === -1 ? 0 : (selectedR + 1) % 9;
            selectedC = selectedC === -1 ? 0 : selectedC;
            updateSelectionDOM();
        } else if (e.key === 'ArrowLeft') {
            selectedC = selectedC === -1 ? 8 : (selectedC - 1 + 9) % 9;
            selectedR = selectedR === -1 ? 0 : selectedR;
            updateSelectionDOM();
        } else if (e.key === 'ArrowRight') {
            selectedC = selectedC === -1 ? 0 : (selectedC + 1) % 9;
            selectedR = selectedR === -1 ? 0 : selectedR;
            updateSelectionDOM();
        } else if (e.key === 'Backspace' || e.key === 'Delete') {
            eraseCell();
        } else if (e.key.toLowerCase() === 'n') {
            toggleNoteMode();
        }
    });

    // Register Service Worker for PWA Offline Capability
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js').catch(err => {
                console.error('SW registration failed: ', err);
            });
        });
    }

    // Start Game
    initGame();
});