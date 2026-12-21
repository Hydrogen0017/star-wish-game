class Game {
    constructor() {
        window.game = this;
        this.engine = new GameEngine();
        this.chapters = Chapters.getAllChapters(this.engine);
        this.galleryItems = Gallery.getItems();

        this.currentChapterIndex = 0;
        this.currentSceneIndex = 0;
        this.bgmMuted = false;

        this.dom = {
            titleScreen: document.getElementById('title-screen'),
            menuOverlay: document.getElementById('menu-overlay'),
            chapterSelect: document.getElementById('chapter-select'),
            chapterList: document.getElementById('chapter-list'),
            gallery: document.getElementById('gallery'),
            galleryGrid: document.getElementById('gallery-grid'),
            galleryDetail: document.getElementById('gallery-detail'),
            hudControls: document.getElementById('hud-controls'),
            btnMenu: document.getElementById('btn-menu'),
            btnAudio: document.getElementById('btn-audio'),
            bgm: document.getElementById('bgm'),
            loadingBar: document.getElementById('loading-bar')
        };

        this.setupEventListeners();
        this.setupBgm();
        this.preloadAssets();
    }

    preloadAssets() {
        PixelArt.loadImages((progress) => {
            if (this.dom.loadingBar) {
                this.dom.loadingBar.style.width = `${Math.round(progress * 100)}%`;
            }
        }).then(() => {
            if (this.dom.loadingBar && this.dom.loadingBar.parentElement) {
                this.dom.loadingBar.parentElement.classList.add('done');
            }
        });
    }

    setupBgm() {
        const bgm = this.dom.bgm;
        if (!bgm) return;

        bgm.volume = 0.3;
        const tryPlay = () => {
            if (this.bgmMuted) return;
            bgm.play().catch(() => {
                document.addEventListener('click', () => {
                    if (!this.bgmMuted) {
                        bgm.play().catch(() => {});
                    }
                }, { once: true });
            });
        };

        if (document.readyState === 'complete') {
            tryPlay();
        } else {
            window.addEventListener('load', tryPlay, { once: true });
        }
    }

    toggleAudio() {
        const bgm = this.dom.bgm;
        if (!bgm) return;

        this.bgmMuted = !this.bgmMuted;
        bgm.muted = this.bgmMuted;

        if (!this.bgmMuted) {
            bgm.play().catch(() => {});
        }

        if (this.dom.btnAudio) {
            this.dom.btnAudio.classList.toggle('muted', this.bgmMuted);
        }
    }

    setupEventListeners() {
        const bind = (id, handler) => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('click', handler);
        };

        bind('btn-start', () => this.startGame());
        bind('btn-continue', () => this.hideMenu());
        bind('btn-chapters', () => this.showChapterSelect());
        bind('btn-gallery', () => this.showGallery());
        bind('btn-save', () => this.saveGame());
        bind('btn-back-menu', () => this.backToMenuFromChapter());
        bind('btn-back-gallery', () => this.backToMenuFromGallery());
        bind('btn-menu', (e) => {
            e.stopPropagation();
            this.toggleMenu();
        });
        bind('btn-audio', (e) => {
            e.stopPropagation();
            this.toggleAudio();
        });

        // Allow clicking modal backdrop to close cleanly
        if (this.dom.menuOverlay) {
            this.dom.menuOverlay.addEventListener('click', (e) => {
                if (e.target === this.dom.menuOverlay) this.hideMenu();
            });
        }
        if (this.dom.chapterSelect) {
            this.dom.chapterSelect.addEventListener('click', (e) => {
                if (e.target === this.dom.chapterSelect) this.backToMenuFromChapter();
            });
        }
        if (this.dom.gallery) {
            this.dom.gallery.addEventListener('click', (e) => {
                if (e.target === this.dom.gallery) this.backToMenuFromGallery();
            });
        }
    }

    async startGame() {
        this.dom.titleScreen.classList.add('hidden');
        if (this.dom.hudControls) {
            this.dom.hudControls.classList.remove('hidden');
        }

        this.currentChapterIndex = 0;
        this.currentSceneIndex = 0;
        this.engine.gameState.currentChapter = 1;
        this.engine.gameState.currentScene = 0;

        await PixelArt.loadImages();

        if (!this.bgmMuted && this.dom.bgm) {
            this.dom.bgm.play().catch(() => {});
        }

        this.playScene();
        this.engine.start();
    }

    async loadGame() {
        if (this.engine.loadGame()) {
            this.dom.titleScreen.classList.add('hidden');
            if (this.dom.hudControls) {
                this.dom.hudControls.classList.remove('hidden');
            }

            this.currentChapterIndex = Math.max(0, (this.engine.gameState.currentChapter || 1) - 1);
            this.currentSceneIndex = this.engine.gameState.currentScene || 0;

            await PixelArt.loadImages();

            this.playScene();
            this.engine.start();
        } else {
            this.engine.notify('没有找到存档！');
        }
    }

    getCurrentChapter() {
        return this.chapters[this.currentChapterIndex] || null;
    }

    getCurrentScene() {
        const chapter = this.getCurrentChapter();
        if (chapter && chapter.scenes[this.currentSceneIndex]) {
            return chapter.scenes[this.currentSceneIndex];
        }
        return null;
    }

    playScene() {
        const chapter = this.getCurrentChapter();
        const scene = this.getCurrentScene();
        if (scene) {
            const wrappedScene = this.wrapScene(scene);
            this.engine.loadScene(wrappedScene, chapter ? chapter.name : '');
        }
    }

    wrapScene(scene) {
        const game = this;
        const originalOnComplete = scene.onComplete;

        return {
            ...scene,
            dialogues: scene.dialogues,
            render: scene.render,
            onComplete() {
                if (originalOnComplete) {
                    originalOnComplete.call(scene);
                }

                game.currentSceneIndex++;
                game.engine.gameState.currentScene = game.currentSceneIndex;

                const chapter = game.getCurrentChapter();
                if (!chapter) return;

                if (game.currentSceneIndex >= chapter.scenes.length) {
                    if (game.currentChapterIndex < game.chapters.length - 1) {
                        game.currentChapterIndex++;
                        game.currentSceneIndex = 0;
                        game.engine.gameState.currentChapter = game.currentChapterIndex + 1;
                        game.engine.gameState.currentScene = 0;

                        requestAnimationFrame(() => {
                            game.playScene();
                        });
                    }
                } else {
                    requestAnimationFrame(() => {
                        game.playScene();
                    });
                }
            }
        };
    }

    toggleMenu() {
        if (this.dom.titleScreen && !this.dom.titleScreen.classList.contains('hidden')) return;
        this.engine.toggleMenu();
    }

    hideMenu() {
        this.dom.menuOverlay.classList.add('hidden');
    }

    showChapterSelect() {
        this.dom.menuOverlay.classList.add('hidden');
        this.dom.chapterSelect.classList.remove('hidden');
        this.renderChapterList();
    }

    renderChapterList() {
        const list = this.dom.chapterList;
        if (!list) return;
        list.innerHTML = '';

        this.chapters.forEach((chapter, index) => {
            const unlocked = this.engine.gameState.unlockedChapters.includes(chapter.id);
            const isCurrent = index === this.currentChapterIndex;
            const item = document.createElement('button');
            item.type = 'button';
            item.className = `chapter-item${unlocked ? '' : ' locked'}${isCurrent ? ' active' : ''}`;
            item.disabled = !unlocked;
            item.textContent = chapter.name;

            if (unlocked) {
                item.addEventListener('click', () => {
                    this.currentChapterIndex = index;
                    this.currentSceneIndex = 0;
                    this.engine.gameState.currentChapter = chapter.id;
                    this.engine.gameState.currentScene = 0;
                    this.dom.chapterSelect.classList.add('hidden');
                    this.playScene();
                });
            }

            list.appendChild(item);
        });
    }

    backToMenuFromChapter() {
        this.dom.chapterSelect.classList.add('hidden');
        this.dom.menuOverlay.classList.remove('hidden');
    }

    showGallery() {
        this.dom.menuOverlay.classList.add('hidden');
        this.dom.gallery.classList.remove('hidden');
        this.renderGalleryGrid();
    }

    renderGalleryGrid() {
        const grid = this.dom.galleryGrid;
        const detail = this.dom.galleryDetail;
        if (!grid) return;
        grid.innerHTML = '';
        if (detail) {
            detail.textContent = '';
            detail.classList.add('empty');
        }

        this.galleryItems.forEach((item) => {
            const unlocked = this.engine.gameState.unlockedGallery.includes(item.id);
            const div = document.createElement('button');
            div.type = 'button';
            div.className = `gallery-item${unlocked ? '' : ' locked'}`;
            div.textContent = unlocked ? item.emoji : '🔒';
            div.title = unlocked ? `${item.name}: ${item.description}` : '未解锁';

            const showDetail = () => {
                if (!detail) return;
                detail.textContent = unlocked ? `${item.name}: ${item.description}` : '未解锁';
                detail.classList.remove('empty');
            };

            div.addEventListener('mouseenter', showDetail);
            div.addEventListener('click', showDetail);
            grid.appendChild(div);
        });
    }

    backToMenuFromGallery() {
        this.dom.gallery.classList.add('hidden');
        this.dom.menuOverlay.classList.remove('hidden');
    }

    saveGame() {
        this.engine.saveGame();
    }
}

const game = new Game();
