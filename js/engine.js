class GameEngine {
    static LOGICAL_WIDTH = 960;
    static LOGICAL_HEIGHT = 640;
    static SAVE_KEY = 'loveRPG_save';
    static TYPEWRITER_INTERVAL = 24; // ms per character
    static FADE_DURATION = 320; // ms for scene fade transition

    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.dpr = 1;

        this.currentScene = null;
        this.previousSceneSnapshot = null;
        this.dialogues = [];
        this.currentDialogueIndex = 0;
        this.isDialogueActive = false;

        this.gameState = {
            currentChapter: 1,
            currentScene: 0,
            unlockedChapters: [1],
            unlockedGallery: [],
            flags: {}
        };

        this.keys = {};
        this.lastTime = 0;
        this.elapsedTime = 0;
        this.rafId = null;
        this.isRunning = false;
        this.isPaused = false;
        this.sceneFadeAlpha = 0;
        this.sceneFadeStart = 0;
        this.toastTimer = null;

        // Typewriter state
        this.typingTimer = null;
        this.isTyping = false;
        this.fullText = '';
        this.typedCount = 0;

        // Pre-allocated subtle ambient particles (no per-frame allocations)
        this.motes = this.createAmbientMotes(18);

        // Offscreen canvas for crisp crossfade transitions between scenes
        this.transitionCanvas = document.createElement('canvas');
        this.transitionCanvas.width = GameEngine.LOGICAL_WIDTH;
        this.transitionCanvas.height = GameEngine.LOGICAL_HEIGHT;
        this.transitionCtx = this.transitionCanvas.getContext('2d');

        // Cached DOM refs
        this.dom = {
            container: document.getElementById('game-container'),
            dialogueBox: document.getElementById('dialogue-box'),
            speaker: document.getElementById('dialogue-speaker'),
            speakerWrap: document.getElementById('dialogue-speaker-wrap'),
            text: document.getElementById('dialogue-text'),
            prevBtn: document.getElementById('btn-prev-dialogue'),
            continueIcon: document.getElementById('dialogue-continue'),
            progressBar: document.getElementById('dialogue-progress-bar'),
            faceCanvas: document.getElementById('dialogue-face'),
            faceContainer: document.getElementById('dialogue-face-container'),
            menuOverlay: document.getElementById('menu-overlay'),
            chapterSelect: document.getElementById('chapter-select'),
            gallery: document.getElementById('gallery'),
            titleScreen: document.getElementById('title-screen'),
            endingScreen: document.getElementById('ending-screen'),
            toast: document.getElementById('toast-notification'),
            chapterBadge: document.getElementById('hud-chapter-badge')
        };
        this.faceCtx = this.dom.faceCanvas ? this.dom.faceCanvas.getContext('2d') : null;

        this.setupCanvasResolution();
        this.setupEventListeners();
        this.handleResize();
    }

    createAmbientMotes(count) {
        return Array.from({ length: count }, (_, i) => ({
            x: (i / count) * GameEngine.LOGICAL_WIDTH + Math.random() * 50,
            y: Math.random() * GameEngine.LOGICAL_HEIGHT,
            r: 1.4 + Math.random() * 2.2,
            vy: 0.14 + Math.random() * 0.22,
            vx: -0.08 + Math.random() * 0.16,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.18 + Math.random() * 0.28,
            tint: i % 3 === 0 ? '255, 224, 178' : '255, 210, 228'
        }));
    }

    setupCanvasResolution() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.dpr = dpr;
        this.canvas.width = GameEngine.LOGICAL_WIDTH * dpr;
        this.canvas.height = GameEngine.LOGICAL_HEIGHT * dpr;
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    isOverlayOpen() {
        const overlays = [
            this.dom.titleScreen,
            this.dom.endingScreen,
            this.dom.menuOverlay,
            this.dom.chapterSelect,
            this.dom.gallery
        ];
        return overlays.some(el => el && !el.classList.contains('hidden'));
    }

    setupEventListeners() {
        let resizeFrame = null;
        window.addEventListener('resize', () => {
            if (resizeFrame) return;
            resizeFrame = requestAnimationFrame(() => {
                resizeFrame = null;
                this.handleResize();
            });
        });

        window.addEventListener('keydown', (e) => {
            this.keys[e.key] = true;

            if (e.key === 'Escape') {
                if (this.dom.titleScreen && !this.dom.titleScreen.classList.contains('hidden')) return;
                if (this.dom.endingScreen && !this.dom.endingScreen.classList.contains('hidden')) return;

                if (this.dom.chapterSelect && !this.dom.chapterSelect.classList.contains('hidden')) {
                    this.dom.chapterSelect.classList.add('hidden');
                    this.dom.menuOverlay.classList.remove('hidden');
                } else if (this.dom.gallery && !this.dom.gallery.classList.contains('hidden')) {
                    this.dom.gallery.classList.add('hidden');
                    this.dom.menuOverlay.classList.remove('hidden');
                } else {
                    this.toggleMenu();
                }
                return;
            }

            if (this.isOverlayOpen()) return;

            if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
                e.preventDefault();
                this.advanceDialogue();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                this.previousDialogue();
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.key] = false;
        });

        this.canvas.addEventListener('click', () => {
            if (!this.isOverlayOpen()) {
                this.advanceDialogue();
            }
        });

        if (this.dom.dialogueBox) {
            this.dom.dialogueBox.addEventListener('click', (e) => {
                if (e.target.closest('button')) return;
                if (!this.isOverlayOpen()) {
                    this.advanceDialogue();
                }
            });
        }

        if (this.dom.prevBtn) {
            this.dom.prevBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.previousDialogue();
            });
        }

        document.addEventListener('visibilitychange', () => {
            this.isPaused = document.hidden;
            if (!this.isPaused && this.isRunning) {
                this.lastTime = 0;
            }
        });
    }

    toggleMenu() {
        const menu = this.dom.menuOverlay;
        if (!menu) return;
        menu.classList.toggle('hidden');
    }

    setChapterLabel(label) {
        if (this.dom.chapterBadge) {
            this.dom.chapterBadge.textContent = label || '';
            this.dom.chapterBadge.classList.toggle('hidden', !label);
        }
    }

    captureSceneSnapshot() {
        if (!this.currentScene || !this.currentScene.render) {
            this.previousSceneSnapshot = null;
            return;
        }
        try {
            this.transitionCtx.clearRect(0, 0, GameEngine.LOGICAL_WIDTH, GameEngine.LOGICAL_HEIGHT);
            this.currentScene.render(this.transitionCtx, this.currentDialogueIndex, this.elapsedTime);
            this.previousSceneSnapshot = this.transitionCanvas;
            this.sceneFadeAlpha = 1;
            this.sceneFadeStart = performance.now();
        } catch (err) {
            console.warn('Transition capture skipped:', err);
            this.previousSceneSnapshot = null;
        }
    }

    loadScene(scene, chapterName = '') {
        if (this.currentScene && this.currentScene !== scene) {
            this.captureSceneSnapshot();
        }
        this.currentScene = scene;
        this.dialogues = scene.dialogues || [];
        this.currentDialogueIndex = 0;

        if (chapterName) {
            this.setChapterLabel(chapterName);
        }

        if (this.dialogues.length > 0) {
            this.showDialogue(true);
        } else {
            this.dom.dialogueBox.classList.add('hidden');
            this.isDialogueActive = false;
        }

        this.render();
    }

    getFaceForSpeaker(speaker) {
        return PixelArt.getFaceInfo(speaker);
    }

    stopTyping() {
        if (this.typingTimer) {
            clearInterval(this.typingTimer);
            this.typingTimer = null;
        }
        this.isTyping = false;
    }

    finishTyping() {
        this.stopTyping();
        if (this.dom.text) {
            this.dom.text.textContent = this.fullText;
        }
        if (this.dom.continueIcon) {
            this.dom.continueIcon.classList.remove('typing');
        }
    }

    startTyping(text) {
        this.stopTyping();
        this.fullText = text || '';
        this.typedCount = 0;
        this.dom.text.textContent = '';

        if (!this.fullText) return;

        this.isTyping = true;
        if (this.dom.continueIcon) {
            this.dom.continueIcon.classList.add('typing');
        }

        const chars = Array.from(this.fullText);
        this.typingTimer = setInterval(() => {
            this.typedCount++;
            this.dom.text.textContent = chars.slice(0, this.typedCount).join('');
            if (this.typedCount >= chars.length) {
                this.finishTyping();
            }
        }, GameEngine.TYPEWRITER_INTERVAL);
    }

    showDialogue(animate = true) {
        this.isDialogueActive = true;
        const dialogue = this.dialogues[this.currentDialogueIndex];
        if (!dialogue) return;

        const speakerName = dialogue.speaker || '';
        this.dom.speaker.textContent = speakerName;
        if (this.dom.speakerWrap) {
            this.dom.speakerWrap.classList.toggle('empty', !speakerName);
        }

        // Update speaker portrait with crisp pixel scaling
        const faceData = this.getFaceForSpeaker(speakerName);
        if (this.faceCtx) {
            this.faceCtx.clearRect(0, 0, 144, 144);
            this.faceCtx.imageSmoothingEnabled = false;
            if (faceData.img) {
                if (faceData.flip) {
                    this.faceCtx.save();
                    this.faceCtx.translate(144, 0);
                    this.faceCtx.scale(-1, 1);
                    this.faceCtx.drawImage(faceData.img, 0, 0, 144, 144);
                    this.faceCtx.restore();
                } else {
                    this.faceCtx.drawImage(faceData.img, 0, 0, 144, 144);
                }
                this.dom.faceContainer.classList.remove('no-face');
            } else {
                this.dom.faceContainer.classList.add('no-face');
            }
        }

        // Update progress bar inside dialogue box
        if (this.dom.progressBar && this.dialogues.length > 0) {
            const pct = ((this.currentDialogueIndex + 1) / this.dialogues.length) * 100;
            this.dom.progressBar.style.width = `${pct}%`;
        }

        if (this.dom.prevBtn) {
            this.dom.prevBtn.disabled = this.currentDialogueIndex === 0;
        }

        this.dom.dialogueBox.classList.remove('hidden');

        if (animate) {
            this.startTyping(dialogue.text);
        } else {
            this.fullText = dialogue.text || '';
            this.finishTyping();
        }
    }

    previousDialogue() {
        if (!this.isDialogueActive) return;
        if (this.currentDialogueIndex <= 0) return;

        this.currentDialogueIndex--;
        this.showDialogue(false);
    }

    advanceDialogue() {
        if (!this.isDialogueActive) return;

        // If typewriter is still running, reveal the full line immediately first
        if (this.isTyping) {
            this.finishTyping();
            return;
        }

        this.currentDialogueIndex++;
        if (this.currentDialogueIndex >= this.dialogues.length) {
            this.endDialogue();
        } else {
            this.showDialogue(true);
        }
    }

    endDialogue() {
        this.stopTyping();
        this.isDialogueActive = false;
        this.dom.dialogueBox.classList.add('hidden');

        if (this.currentScene && this.currentScene.onComplete) {
            this.currentScene.onComplete();
        }
    }

    update(deltaTime) {
        const dt = Math.min(Math.max(deltaTime, 0), 100);
        this.elapsedTime += dt;

        // Update ambient floating motes
        const dtFactor = dt / 16.667;
        for (const m of this.motes) {
            m.y -= m.vy * dtFactor;
            m.x += (m.vx + Math.sin(this.elapsedTime * 0.001 + m.phase) * 0.14) * dtFactor;
            if (m.y < -10) {
                m.y = GameEngine.LOGICAL_HEIGHT + 10;
                m.x = Math.random() * GameEngine.LOGICAL_WIDTH;
            }
            if (m.x < -10) m.x = GameEngine.LOGICAL_WIDTH + 10;
            if (m.x > GameEngine.LOGICAL_WIDTH + 10) m.x = -10;
        }

        // Update crossfade transition
        if (this.previousSceneSnapshot) {
            const progress = (performance.now() - this.sceneFadeStart) / GameEngine.FADE_DURATION;
            if (progress >= 1) {
                this.previousSceneSnapshot = null;
                this.sceneFadeAlpha = 0;
            } else {
                // Smooth ease-out curve (1 -> 0)
                this.sceneFadeAlpha = Math.pow(1 - progress, 3);
            }
        }

        if (this.currentScene && this.currentScene.update) {
            this.currentScene.update(dt);
        }
    }

    renderAmbientMotes(ctx) {
        ctx.save();
        for (const m of this.motes) {
            const twinkle = 0.65 + 0.35 * Math.sin(this.elapsedTime * 0.0024 + m.phase);
            const alpha = m.alpha * twinkle;
            ctx.fillStyle = `rgba(${m.tint}, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    render() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, GameEngine.LOGICAL_WIDTH, GameEngine.LOGICAL_HEIGHT);
        ctx.fillStyle = '#141020';
        ctx.fillRect(0, 0, GameEngine.LOGICAL_WIDTH, GameEngine.LOGICAL_HEIGHT);

        if (this.currentScene && this.currentScene.render) {
            this.currentScene.render(ctx, this.currentDialogueIndex, this.elapsedTime);
        }

        // Smooth crossfade from previous scene
        if (this.previousSceneSnapshot && this.sceneFadeAlpha > 0) {
            ctx.save();
            ctx.globalAlpha = this.sceneFadeAlpha;
            ctx.drawImage(this.previousSceneSnapshot, 0, 0, GameEngine.LOGICAL_WIDTH, GameEngine.LOGICAL_HEIGHT);
            ctx.restore();
        }

        // Delicate ambient light particles
        if (this.currentScene) {
            this.renderAmbientMotes(ctx);
        }
    }

    renderWithTime(time) {
        const prev = this.elapsedTime;
        this.elapsedTime = time;
        this.render();
        this.elapsedTime = prev;
    }

    gameLoop(timestamp) {
        if (!this.isRunning) return;

        if (!this.isPaused && (!this.dom.endingScreen || this.dom.endingScreen.classList.contains('hidden'))) {
            if (this.lastTime === 0) {
                this.lastTime = timestamp;
            }
            const deltaTime = timestamp - this.lastTime;
            this.lastTime = timestamp;

            this.update(deltaTime);
            this.render();
        } else {
            this.lastTime = timestamp;
        }

        this.rafId = requestAnimationFrame((t) => this.gameLoop(t));
    }

    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.lastTime = 0;
        this.rafId = requestAnimationFrame((t) => this.gameLoop(t));
    }

    stop() {
        this.isRunning = false;
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }

    notify(message, duration = 2600) {
        const toast = this.dom.toast;
        if (!toast) {
            console.log(message);
            return;
        }
        if (this.toastTimer) {
            clearTimeout(this.toastTimer);
        }
        toast.textContent = message;
        toast.classList.remove('hidden');
        // Force reflow so rapid consecutive toasts animate cleanly
        void toast.offsetWidth;
        toast.classList.add('show');

        this.toastTimer = setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => {
                if (!toast.classList.contains('show')) {
                    toast.classList.add('hidden');
                }
            }, 350);
        }, duration);
    }

    saveGame() {
        try {
            localStorage.setItem(GameEngine.SAVE_KEY, JSON.stringify(this.gameState));
            this.notify('进度已保存！💾');
        } catch (err) {
            console.warn('Failed to save game:', err);
        }
    }

    loadGame() {
        try {
            const save = localStorage.getItem(GameEngine.SAVE_KEY);
            if (!save) return false;
            const parsed = JSON.parse(save);
            if (parsed && typeof parsed === 'object') {
                this.gameState = {
                    currentChapter: parsed.currentChapter || 1,
                    currentScene: parsed.currentScene || 0,
                    unlockedChapters: Array.isArray(parsed.unlockedChapters) && parsed.unlockedChapters.length
                        ? parsed.unlockedChapters
                        : [1],
                    unlockedGallery: Array.isArray(parsed.unlockedGallery) ? parsed.unlockedGallery : [],
                    flags: parsed.flags && typeof parsed.flags === 'object' ? parsed.flags : {}
                };
                return true;
            }
        } catch (err) {
            console.warn('Failed to parse save:', err);
        }
        return false;
    }

    unlockChapter(chapter) {
        if (!this.gameState.unlockedChapters.includes(chapter)) {
            this.gameState.unlockedChapters.push(chapter);
        }
    }

    unlockGalleryItem(item) {
        if (!this.gameState.unlockedGallery.includes(item)) {
            this.gameState.unlockedGallery.push(item);
        }
    }

    showEndingVideo() {
        if (this.dom.endingScreen) {
            this.dom.endingScreen.classList.remove('hidden');
        }
    }

    hideEndingVideo() {
        if (this.dom.endingScreen) {
            this.dom.endingScreen.classList.add('hidden');
        }
    }

    handleResize() {
        const container = this.dom.container;
        if (!container) return;

        const padding = window.innerWidth <= 640 ? 12 : 28;
        const maxWidth = window.innerWidth - padding;
        const maxHeight = window.innerHeight - padding;

        const scale = Math.min(maxWidth / GameEngine.LOGICAL_WIDTH, maxHeight / GameEngine.LOGICAL_HEIGHT, 1.15);
        const newWidth = Math.round(GameEngine.LOGICAL_WIDTH * scale);
        const newHeight = Math.round(GameEngine.LOGICAL_HEIGHT * scale);

        container.style.width = `${newWidth}px`;
        container.style.height = `${newHeight}px`;
    }
}
