/* ==========================================================================
   Neon Snake - Retro Modern Arcade JavaScript
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // --- Canvas & Core Config ---
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    
    // Virtual game grid settings
    const GRID_SIZE = 20; // 20x20 grid cells
    const CELL_SIZE = canvas.width / GRID_SIZE; // 20 pixels per cell
    
    // --- DOM Elements ---
    const currentScoreEl = document.getElementById('currentScore');
    const highScoreEl = document.getElementById('highScore');
    const finalScoreValEl = document.getElementById('finalScoreVal');
    const newHighScoreAlertEl = document.getElementById('newHighScoreAlert');
    
    // Overlay Screens
    const startScreen = document.getElementById('startScreen');
    const pauseScreen = document.getElementById('pauseScreen');
    const gameOverScreen = document.getElementById('gameOverScreen');
    
    // Buttons
    const startButton = document.getElementById('startButton');
    const resumeButton = document.getElementById('resumeButton');
    const restartButton = document.getElementById('restartButton');
    const menuButton = document.getElementById('menuButton');
    const muteButton = document.getElementById('muteButton');
    const pauseButton = document.getElementById('pauseButton');
    
    // Icons
    const soundOnIcon = document.getElementById('soundOnIcon');
    const soundMutedIcon = document.getElementById('soundMutedIcon');
    
    // Settings Groups
    const difficultyGroup = document.getElementById('difficultyGroup');
    const skinGroup = document.getElementById('skinGroup');
    
    // Mobile touch D-pad
    const touchUp = document.getElementById('touchUp');
    const touchDown = document.getElementById('touchDown');
    const touchLeft = document.getElementById('touchLeft');
    const touchRight = document.getElementById('touchRight');

    // --- Audio Web API Setup ---
    let audioCtx = null;
    let isMuted = localStorage.getItem('neonSnake_muted') === 'true';

    // Update sound icon display initially
    if (isMuted) {
        soundOnIcon.classList.add('hidden');
        soundMutedIcon.classList.remove('hidden');
    }

    /**
     * Play synthesized retro sounds using the browser Web Audio API.
     * No external sound file assets required!
     * @param {string} type - The sound type ('eat', 'die', 'turn', 'highscore', 'click')
     */
    function playSound(type) {
        if (isMuted) return;
        
        try {
            // Lazy initialization of AudioContext on user interaction
            if (!audioCtx) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (audioCtx.state === 'suspended') {
                audioCtx.resume();
            }
            
            const now = audioCtx.currentTime;
            
            switch (type) {
                case 'eat': {
                    // Quick high-pitch retro chime sweep
                    const osc = audioCtx.createOscillator();
                    const gain = audioCtx.createGain();
                    osc.connect(gain);
                    gain.connect(audioCtx.destination);
                    
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(523.25, now); // C5
                    osc.frequency.exponentialRampToValueAtTime(987.77, now + 0.12); // B5
                    
                    gain.gain.setValueAtTime(0.12, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
                    
                    osc.start(now);
                    osc.stop(now + 0.13);
                    break;
                }
                case 'turn': {
                    // Low key subtle click sound
                    const osc = audioCtx.createOscillator();
                    const gain = audioCtx.createGain();
                    osc.connect(gain);
                    gain.connect(audioCtx.destination);
                    
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(110, now); // A2
                    osc.frequency.exponentialRampToValueAtTime(55, now + 0.05); // A1
                    
                    gain.gain.setValueAtTime(0.08, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
                    
                    osc.start(now);
                    osc.stop(now + 0.06);
                    break;
                }
                case 'die': {
                    // Deep laser style descending pitch sweep
                    const osc = audioCtx.createOscillator();
                    const gain = audioCtx.createGain();
                    osc.connect(gain);
                    gain.connect(audioCtx.destination);
                    
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(320, now);
                    osc.frequency.linearRampToValueAtTime(60, now + 0.45);
                    
                    gain.gain.setValueAtTime(0.15, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
                    
                    osc.start(now);
                    osc.stop(now + 0.46);
                    break;
                }
                case 'highscore': {
                    // Success arpeggio sequence (C major chords)
                    const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
                    notes.forEach((freq, index) => {
                        const osc = audioCtx.createOscillator();
                        const gain = audioCtx.createGain();
                        osc.connect(gain);
                        gain.connect(audioCtx.destination);
                        
                        osc.type = 'sine';
                        osc.frequency.setValueAtTime(freq, now + index * 0.07);
                        gain.gain.setValueAtTime(0.08, now + index * 0.07);
                        gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.07 + 0.14);
                        
                        osc.start(now + index * 0.07);
                        osc.stop(now + index * 0.07 + 0.15);
                    });
                    break;
                }
                case 'click': {
                    // UI tick sound
                    const osc = audioCtx.createOscillator();
                    const gain = audioCtx.createGain();
                    osc.connect(gain);
                    gain.connect(audioCtx.destination);
                    
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(600, now);
                    gain.gain.setValueAtTime(0.05, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
                    
                    osc.start(now);
                    osc.stop(now + 0.05);
                    break;
                }
            }
        } catch (error) {
            console.warn("AudioContext playback blocked/failed: ", error);
        }
    }

    // --- Local Storage Game Properties ---
    let highScore = parseInt(localStorage.getItem('neonSnake_highScore')) || 0;
    highScoreEl.textContent = formatScore(highScore);

    let difficulty = localStorage.getItem('neonSnake_difficulty') || 'medium';
    let currentSkin = localStorage.getItem('neonSnake_skin') || 'lime';

    // Difficulty settings to dictate step delay in milliseconds
    const DIFFICULTY_SPEEDS = {
        easy: 120,    // 8.3 ticks per second
        medium: 80,   // 12.5 ticks per second
        hard: 50      // 20 ticks per second
    };

    // --- Snake Skins & HSL Theme Coordinates ---
    const SKIN_THEMES = {
        lime: { primary: '#39ff14', glow: 'rgba(57, 255, 20, 0.35)', head: '#2bff00', bodyEnd: '#176900' },
        cyan: { primary: '#00f3ff', glow: 'rgba(0, 243, 255, 0.35)', head: '#00ccff', bodyEnd: '#005577' },
        pink: { primary: '#ff007f', glow: 'rgba(255, 0, 127, 0.35)', head: '#ff0055', bodyEnd: '#77003c' },
        orange: { primary: '#ff5e00', glow: 'rgba(255, 94, 0, 0.35)', head: '#ff3c00', bodyEnd: '#772c00' }
    };

    // Apply the active settings to DOM layout
    applyDifficultyUI(difficulty);
    applySkinTheme(currentSkin);

    // --- Game Engine Variables ---
    let snake = [];
    let direction = 'RIGHT';
    let nextDirection = 'RIGHT'; // Queue next movement to avoid instant double-input collision
    let food = { x: 0, y: 0 };
    let score = 0;
    
    let isGameActive = false;
    let isPaused = false;
    let isGameOver = false;
    let newHighScoreAchieved = false;
    
    let lastTickTime = 0;
    let particles = [];

    // --- Particle Explosion System ---
    class Particle {
        constructor(x, y, color) {
            this.x = x;
            this.y = y;
            this.color = color;
            
            // Radially blow outward
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 3 + 1;
            this.vx = Math.cos(angle) * speed;
            this.vy = Math.sin(angle) * speed;
            
            this.radius = Math.random() * 2 + 1;
            this.alpha = 1.0;
            this.decay = Math.random() * 0.05 + 0.03;
        }

        update() {
            this.x += this.vx;
            this.y += this.vy;
            // Drag deceleration
            this.vx *= 0.96;
            this.vy *= 0.96;
            this.alpha -= this.decay;
        }

        draw(ctx) {
            ctx.save();
            ctx.globalAlpha = this.alpha;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fillStyle = this.color;
            ctx.shadowBlur = 8;
            ctx.shadowColor = this.color;
            ctx.fill();
            ctx.restore();
        }
    }

    function spawnFoodParticles(x, y, color) {
        // Center position of the grid cell
        const centerX = x * CELL_SIZE + CELL_SIZE / 2;
        const centerY = y * CELL_SIZE + CELL_SIZE / 2;
        for (let i = 0; i < 12; i++) {
            particles.push(new Particle(centerX, centerY, color));
        }
    }

    // --- Setting Applicators & UI Updates ---
    function formatScore(val) {
        return String(val).padStart(3, '0');
    }

    function applyDifficultyUI(diff) {
        difficulty = diff;
        localStorage.setItem('neonSnake_difficulty', diff);
        
        // Remove active state from all buttons in difficulty group
        difficultyGroup.querySelectorAll('.btn-select').forEach(btn => {
            if (btn.dataset.difficulty === diff) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }

    function applySkinTheme(skinName) {
        currentSkin = skinName;
        localStorage.setItem('neonSnake_skin', skinName);
        
        // Apply active class to selection dots
        skinGroup.querySelectorAll('.color-dot').forEach(dot => {
            if (dot.dataset.skin === skinName) {
                dot.classList.add('active');
            } else {
                dot.classList.remove('active');
            }
        });

        // Set layout variables on document root
        const theme = SKIN_THEMES[skinName];
        document.documentElement.style.setProperty('--skin-color', theme.primary);
        document.documentElement.style.setProperty('--skin-glow', theme.glow);
    }

    // --- Game Logic ---
    function initGame() {
        // Starting coordinates (Centered horizontally, top half)
        snake = [
            { x: 10, y: 10 },
            { x: 9, y: 10 },
            { x: 8, y: 10 }
        ];
        
        direction = 'RIGHT';
        nextDirection = 'RIGHT';
        score = 0;
        newHighScoreAchieved = false;
        particles = [];
        
        currentScoreEl.textContent = formatScore(score);
        currentScoreEl.classList.remove('text-glow');
        
        spawnFood();
        
        isGameActive = true;
        isPaused = false;
        isGameOver = false;
        
        pauseButton.classList.remove('hidden');
    }

    function spawnFood() {
        let proposedFood = null;
        let isOnSnake = true;
        
        // Loop until food spawns on an empty cell
        while (isOnSnake) {
            proposedFood = {
                x: Math.floor(Math.random() * GRID_SIZE),
                y: Math.floor(Math.random() * GRID_SIZE)
            };
            
            // Check if coordinates overlap snake
            isOnSnake = snake.some(segment => segment.x === proposedFood.x && segment.y === proposedFood.y);
        }
        
        food = proposedFood;
    }

    function update() {
        // Lock direction
        direction = nextDirection;
        
        // Calculate new head position
        const head = { ...snake[0] };
        
        switch (direction) {
            case 'UP': head.y--; break;
            case 'DOWN': head.y++; break;
            case 'LEFT': head.x--; break;
            case 'RIGHT': head.x++; break;
        }
        
        // Collision Detection: Walls
        if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) {
            endGame();
            return;
        }
        
        // Collision Detection: Self
        if (snake.some(segment => segment.x === head.x && segment.y === head.y)) {
            endGame();
            return;
        }
        
        // Add new head segment
        snake.unshift(head);
        
        // Food Collision
        if (head.x === food.x && head.y === food.y) {
            score += 10;
            currentScoreEl.textContent = formatScore(score);
            
            // Spawning visual particles on the food coordinate
            const theme = SKIN_THEMES[currentSkin];
            spawnFoodParticles(food.x, food.y, theme.primary);
            
            playSound('eat');
            
            // Check for highscore achievement
            if (score > highScore) {
                if (!newHighScoreAchieved) {
                    newHighScoreAchieved = true;
                    playSound('highscore');
                    currentScoreEl.classList.add('text-glow');
                }
                highScore = score;
                highScoreEl.textContent = formatScore(highScore);
                localStorage.setItem('neonSnake_highScore', highScore);
            }
            
            spawnFood();
        } else {
            // Remove tail if food wasn't eaten to maintain length
            snake.pop();
        }
    }

    function endGame() {
        isGameActive = false;
        isGameOver = true;
        pauseButton.classList.add('hidden');
        playSound('die');
        
        finalScoreValEl.textContent = score;
        
        if (newHighScoreAchieved) {
            newHighScoreAlertEl.classList.remove('hidden');
        } else {
            newHighScoreAlertEl.classList.add('hidden');
        }
        
        gameOverScreen.classList.add('active');
    }

    function togglePause() {
        if (!isGameActive || isGameOver) return;
        
        isPaused = !isPaused;
        playSound('click');
        
        if (isPaused) {
            pauseScreen.classList.add('active');
        } else {
            pauseScreen.classList.remove('active');
            // Reset frame timer clock to prevent jumps after resuming
            lastTickTime = performance.now();
        }
    }

    // --- Canvas Drawing Functions ---
    function clearCanvas() {
        ctx.fillStyle = '#070913';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Draw elegant cyberpunk background grid lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
        ctx.lineWidth = 1;
        
        for (let i = 0; i <= GRID_SIZE; i++) {
            const coord = i * CELL_SIZE;
            // Vertical lines
            ctx.beginPath();
            ctx.moveTo(coord, 0);
            ctx.lineTo(coord, canvas.height);
            ctx.stroke();
            
            // Horizontal lines
            ctx.beginPath();
            ctx.moveTo(0, coord);
            ctx.lineTo(canvas.width, coord);
            ctx.stroke();
        }
    }

    function drawSnake() {
        const theme = SKIN_THEMES[currentSkin];
        
        // Draw segments starting from the tail upwards to avoid overlap glitches
        for (let i = snake.length - 1; i >= 0; i--) {
            const segment = snake[i];
            
            // Segment rendering coordinates
            const x = segment.x * CELL_SIZE;
            const y = segment.y * CELL_SIZE;
            const isHead = i === 0;
            
            ctx.save();
            
            // Generate neon color gradient across the body
            const ratio = i / (snake.length - 1 || 1);
            ctx.fillStyle = isHead ? theme.head : interpolateColor(theme.primary, theme.bodyEnd, ratio);
            
            // Neon Glow on Snake Head
            if (isHead) {
                ctx.shadowBlur = 12;
                ctx.shadowColor = theme.primary;
            }
            
            // Render Segment Box
            const pad = 1.5; // Padding for segmented look
            const size = CELL_SIZE - pad * 2;
            
            // Drawing rounded capsules for body segments
            drawRoundedRect(x + pad, y + pad, size, size, isHead ? 6 : 4);
            ctx.fill();
            
            // Draw cute neon eyes on the head to match directional movement
            if (isHead) {
                ctx.fillStyle = '#070913'; // Eye backing
                ctx.shadowBlur = 0;
                
                const eyeRadius = CELL_SIZE * 0.12;
                const eyeOffset = CELL_SIZE * 0.25;
                
                let eye1 = { x: 0, y: 0 };
                let eye2 = { x: 0, y: 0 };
                
                switch (direction) {
                    case 'UP':
                        eye1 = { x: x + eyeOffset, y: y + eyeOffset };
                        eye2 = { x: x + CELL_SIZE - eyeOffset, y: y + eyeOffset };
                        break;
                    case 'DOWN':
                        eye1 = { x: x + eyeOffset, y: y + CELL_SIZE - eyeOffset };
                        eye2 = { x: x + CELL_SIZE - eyeOffset, y: y + CELL_SIZE - eyeOffset };
                        break;
                    case 'LEFT':
                        eye1 = { x: x + eyeOffset, y: y + eyeOffset };
                        eye2 = { x: x + eyeOffset, y: y + CELL_SIZE - eyeOffset };
                        break;
                    case 'RIGHT':
                        eye1 = { x: x + CELL_SIZE - eyeOffset, y: y + eyeOffset };
                        eye2 = { x: x + CELL_SIZE - eyeOffset, y: y + CELL_SIZE - eyeOffset };
                        break;
                }
                
                // Draw left/right pupils
                ctx.beginPath();
                ctx.arc(eye1.x, eye1.y, eyeRadius, 0, Math.PI * 2);
                ctx.arc(eye2.x, eye2.y, eyeRadius, 0, Math.PI * 2);
                ctx.fill();
                
                // Neon glow highlights inside eyes
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(eye1.x, eye1.y, eyeRadius * 0.4, 0, Math.PI * 2);
                ctx.arc(eye2.x, eye2.y, eyeRadius * 0.4, 0, Math.PI * 2);
                ctx.fill();
            }
            
            ctx.restore();
        }
    }

    function drawFood() {
        const theme = SKIN_THEMES[currentSkin];
        const x = food.x * CELL_SIZE + CELL_SIZE / 2;
        const y = food.y * CELL_SIZE + CELL_SIZE / 2;
        
        // Pulse animation factor based on timeframe sine
        const pulse = 1 + Math.sin(performance.now() / 150) * 0.08;
        const radius = (CELL_SIZE * 0.38) * pulse;
        
        ctx.save();
        
        // Neon Glow Food Shadows
        ctx.shadowBlur = 15;
        ctx.shadowColor = theme.primary;
        
        // Draw bright inner gradient sphere
        const grad = ctx.createRadialGradient(x, y, 1, x, y, radius);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.3, theme.primary);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }

    // Helper functions for graphics layout rendering
    function drawRoundedRect(x, y, w, h, r) {
        if (w < 2 * r) r = w / 2;
        if (h < 2 * r) r = h / 2;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    /**
     * Interpolates between two hex colors.
     */
    function interpolateColor(color1, color2, factor) {
        const hex = c => parseInt(c, 16);
        const r1 = hex(color1.substring(1, 3));
        const g1 = hex(color1.substring(3, 5));
        const b1 = hex(color1.substring(5, 7));

        const r2 = hex(color2.substring(1, 3));
        const g2 = hex(color2.substring(3, 5));
        const b2 = hex(color2.substring(5, 7));

        const r = Math.round(r1 + factor * (r2 - r1));
        const g = Math.round(g1 + factor * (g2 - g1));
        const b = Math.round(b1 + factor * (b2 - b1));

        return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    }

    // --- Main Rendering Loop (Capped FPS based on difficulty) ---
    function gameLoop(timestamp) {
        requestAnimationFrame(gameLoop);
        
        // Update particles regardless of game status (for cool fading effects)
        particles.forEach((p, idx) => {
            p.update();
            if (p.alpha <= 0) particles.splice(idx, 1);
        });

        if (!isGameActive || isPaused || isGameOver) {
            // Draw backgrounds and existing items in frozen state (with particles active)
            clearCanvas();
            drawFood();
            drawSnake();
            particles.forEach(p => p.draw(ctx));
            return;
        }
        
        const tickDelay = DIFFICULTY_SPEEDS[difficulty];
        const elapsed = timestamp - lastTickTime;
        
        if (elapsed >= tickDelay) {
            // Adjust loop time frame base
            lastTickTime = timestamp - (elapsed % tickDelay);
            update();
        }
        
        clearCanvas();
        drawFood();
        drawSnake();
        particles.forEach(p => p.draw(ctx));
    }

    // --- User Keyboard Input System ---
    function handleKeyDown(e) {
        const key = e.key.toLowerCase();
        
        // Prevent arrows / Space from scrolling the browser window
        if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(e.key)) {
            e.preventDefault();
        }
        
        if (!isGameActive || isPaused || isGameOver) {
            if (e.key === "Escape" || e.key === " ") {
                if (isPaused) togglePause();
            }
            return;
        }

        let tempDirection = direction;
        
        if (key === 'arrowup' || key === 'w') {
            if (direction !== 'DOWN') tempDirection = 'UP';
        } else if (key === 'arrowdown' || key === 's') {
            if (direction !== 'UP') tempDirection = 'DOWN';
        } else if (key === 'arrowleft' || key === 'a') {
            if (direction !== 'RIGHT') tempDirection = 'LEFT';
        } else if (key === 'arrowright' || key === 'd') {
            if (direction !== 'LEFT') tempDirection = 'RIGHT';
        } else if (e.key === 'Escape' || e.key === ' ') {
            togglePause();
            return;
        }
        
        // Store next processed state and play click sound on valid movement redirection
        if (tempDirection !== direction) {
            nextDirection = tempDirection;
            playSound('turn');
        }
    }

    // Mobile D-pad movement requests
    function triggerDirectionChange(newDir) {
        if (!isGameActive || isPaused || isGameOver) return;
        
        let tempDirection = direction;
        
        if (newDir === 'UP' && direction !== 'DOWN') tempDirection = 'UP';
        if (newDir === 'DOWN' && direction !== 'UP') tempDirection = 'DOWN';
        if (newDir === 'LEFT' && direction !== 'RIGHT') tempDirection = 'LEFT';
        if (newDir === 'RIGHT' && direction !== 'LEFT') tempDirection = 'RIGHT';
        
        if (tempDirection !== direction) {
            nextDirection = tempDirection;
            playSound('turn');
        }
    }

    // --- Attach Event Listeners ---
    
    // Core Keypress
    window.addEventListener('keydown', handleKeyDown);
    
    // D-pad Controllers
    touchUp.addEventListener('click', () => triggerDirectionChange('UP'));
    touchDown.addEventListener('click', () => triggerDirectionChange('DOWN'));
    touchLeft.addEventListener('click', () => triggerDirectionChange('LEFT'));
    touchRight.addEventListener('click', () => triggerDirectionChange('RIGHT'));

    // Start Screen Setting Handlers
    difficultyGroup.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON') {
            playSound('click');
            applyDifficultyUI(e.target.dataset.difficulty);
        }
    });

    skinGroup.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON') {
            playSound('click');
            applySkinTheme(e.target.dataset.skin);
        }
    });

    // Button Submissions
    startButton.addEventListener('click', () => {
        playSound('click');
        startScreen.classList.remove('active');
        initGame();
    });

    resumeButton.addEventListener('click', () => {
        togglePause();
    });

    restartButton.addEventListener('click', () => {
        playSound('click');
        gameOverScreen.classList.remove('active');
        initGame();
    });

    menuButton.addEventListener('click', () => {
        playSound('click');
        gameOverScreen.classList.remove('active');
        startScreen.classList.add('active');
    });

    pauseButton.addEventListener('click', () => {
        togglePause();
    });

    // Mute/Unmute Toggle
    muteButton.addEventListener('click', () => {
        isMuted = !isMuted;
        localStorage.setItem('neonSnake_muted', isMuted);
        
        // Lazy initialize AudioContext on user button interaction if unmuting
        if (!isMuted && !audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }

        if (isMuted) {
            soundOnIcon.classList.add('hidden');
            soundMutedIcon.classList.remove('hidden');
        } else {
            soundOnIcon.classList.remove('hidden');
            soundMutedIcon.classList.add('hidden');
            playSound('click');
        }
    });

    // Run Engine Game loop initial kickoff
    requestAnimationFrame(gameLoop);
});
