(function () {
    'use strict';

    // === 1. Самопечатающийся заголовок вкладки: РАСПИСАНИЕ -> ЕСЕНОВ -> КОЛЛЕДЖ ===
    (function initTitleTypewriter() {
        const TITLE_WORDS = ['РАСПИСАНИЕ', 'ЕСЕНОВ', 'КОЛЛЕДЖ'];
        let wordIdx = 0;
        let idx = 1;
        let deleting = false;

        function tick() {
            const word = TITLE_WORDS[wordIdx];
            document.title = word.slice(0, idx) || word[0];
            if (!deleting) {
                if (idx < word.length) {
                    idx++;
                    setTimeout(tick, 200);
                } else {
                    deleting = true;
                    setTimeout(tick, 1000);
                }
            } else {
                if (idx > 1) {
                    idx--;
                    setTimeout(tick, 130);
                } else {
                    deleting = false;
                    wordIdx = (wordIdx + 1) % TITLE_WORDS.length;
                    setTimeout(tick, 320);
                }
            }
        }
        tick();
    })();

    const DAYS = window.SCHEDULE_DAYS || [];
    const DATA = window.SCHEDULE_DATA || {};
    const GROUP_NAMES = Object.keys(DATA);

    const SKINS = [
        {
            group: 'Обычный (по умолчанию)',
            items: [
                { id: 'default-dark',  name: 'Обычный тёмный',  vendor: '', kind: 'default', swatch: '#0b0d10' },
                { id: 'default-light', name: 'Обычный светлый', vendor: '', kind: 'default', swatch: '#f3f5f8' }
            ]
        },
        {
            group: 'Игровые и консоли',
            items: [
                { id: 'nes-pokemon', name: 'Pokemon 8-bit (NES.css)',   vendor: './vendor/nes.min.css',   kind: 'nes',     swatch: '#ffcb05' },
                { id: 'nes-classic', name: 'NES Classic (NES.css)',     vendor: './vendor/nes.min.css',   kind: 'nes',     swatch: '#209cee' },
                { id: 'gameboy-dmg', name: 'GameBoy DMG-01',            vendor: '',                         kind: 'default', swatch: '#9bbc0f' },
                { id: 'psone',       name: 'PlayStation 1 (PSone.css)', vendor: './vendor/psone.min.css', kind: 'default', swatch: '#003791' },
                { id: 'rpgui',       name: 'Fantasy RPG',               vendor: '',                         kind: 'default', swatch: '#9c7a38' },
                { id: 'minecraft',   name: 'Minecraft Pixel',           vendor: '',                         kind: 'default', swatch: '#5c9e31' }
            ]
        },
        {
            group: 'Ретро ОС (90-е и 2000-е)',
            items: [
                { id: 'win98',       name: 'Windows 98 (98.css)',       vendor: './vendor/98.css',        kind: 'os',      swatch: '#008080' },
                { id: 'winxp',       name: 'Windows XP (XP.css)',       vendor: './vendor/xp.css',        kind: 'os',      swatch: '#0054e3' },
                { id: 'win7',        name: 'Windows 7 Aero (7.css)',    vendor: './vendor/7.css',         kind: 'os',      swatch: '#4eb1e6' },
                { id: 'mac-system',  name: 'Mac OS 7 (system.css)',     vendor: './vendor/system.css',    kind: 'os',      swatch: '#d4d4d4' },
                { id: 'winamp-2000', name: 'Winamp 2000',               vendor: '',                         kind: 'default', swatch: '#23232b' }
            ]
        },
        {
            group: 'Аниме и Y2K',
            items: [
                { id: 'anime-eva',    name: 'Evangelion NERV',          vendor: '', kind: 'default', swatch: '#ff5500' },
                { id: 'anime-p5',     name: 'Persona 5 Red',            vendor: '', kind: 'default', swatch: '#d90429' },
                { id: 'anime-miku',   name: 'Hatsune Miku Cyan',        vendor: '', kind: 'default', swatch: '#39c5bb' },
                { id: 'anime-sakura', name: 'Sakura Anime',             vendor: '', kind: 'default', swatch: '#f472b6' },
                { id: 'y2k-chrome',   name: 'Y2K 2000s Web',            vendor: '', kind: 'default', swatch: '#38bdf8' },
                { id: 'vaporwave',    name: 'Vaporwave 90s',            vendor: '', kind: 'default', swatch: '#ff71ce' }
            ]
        },
        {
            group: 'Терминал и Хакинг',
            items: [
                { id: 'terminal-green', name: 'Terminal Matrix',        vendor: './vendor/terminal.min.css', kind: 'default', swatch: '#00ff66' },
                { id: 'terminal-amber', name: 'Amber CRT 1984',         vendor: './vendor/terminal.min.css', kind: 'default', swatch: '#ffb000' },
                { id: 'tuicss-dos',     name: 'MS-DOS / BIOS (TuiCss)', vendor: './vendor/tuicss.min.css',   kind: 'default', swatch: '#0000aa' },
                { id: 'kali-hacker',    name: 'Kali CyberSec',          vendor: '',                          kind: 'default', swatch: '#00d4ff' },
                { id: 'dracula',        name: 'Dracula IDE',            vendor: '',                          kind: 'default', swatch: '#bd93f9' },
                { id: 'tokyo-night',    name: 'Tokyo Night',            vendor: '',                          kind: 'default', swatch: '#7aa2f7' },
                { id: 'catppuccin',     name: 'Catppuccin Mocha',       vendor: '',                          kind: 'default', swatch: '#cba6f7' }
            ]
        },
        {
            group: 'Необрутализм и Скетч',
            items: [
                { id: 'brutal-yellow', name: 'Neobrutalism Yellow',     vendor: '',                       kind: 'default', swatch: '#fef08a' },
                { id: 'brutal-pink',   name: 'Neobrutalism Pink',       vendor: '',                       kind: 'default', swatch: '#fbcfe8' },
                { id: 'brutal-acid',   name: 'Neobrutalism Acid Lime',  vendor: '',                       kind: 'default', swatch: '#d9f99d' },
                { id: 'paper-sketch',  name: 'Paper Sketch (PaperCSS)', vendor: './vendor/paper.min.css', kind: 'paper',   swatch: '#f5f5f0' }
            ]
        }
    ];

    const FLAT_SKINS = {};
    SKINS.forEach(function (g) {
        g.items.forEach(function (item) { FLAT_SKINS[item.id] = item; });
    });

    const root = document.documentElement;
    const vendorCss = document.getElementById('vendorCss');
    const groupSelect = document.getElementById('groupSelect');
    const daysBar = document.getElementById('daysBar');
    const summaryBar = document.getElementById('summaryBar');
    const scheduleContainer = document.getElementById('scheduleContainer');
    const liveBanner = document.getElementById('liveBanner');
    const copyDayBtn = document.getElementById('copyDayBtn');

    // Модалки
    const openFiltersBtn = document.getElementById('openFiltersBtn');
    const openThemeBtn = document.getElementById('openThemeBtn');
    const filtersModal = document.getElementById('filtersModal');
    const themeModal = document.getElementById('themeModal');
    const themeListContainer = document.getElementById('themeListContainer');

    // Первый выбор группы на телефоне
    const onboardingModal = document.getElementById('onboardingModal');
    const onboardingSearch = document.getElementById('onboardingSearch');
    const onboardingGroupList = document.getElementById('onboardingGroupList');

    // Поиск и фильтры
    const searchInput = document.getElementById('searchInput');
    const mobileSearchInput = document.getElementById('mobileSearchInput');
    const globalSearchToggle = document.getElementById('globalSearchToggle');
    const hideEmptyToggle = document.getElementById('hideEmptyToggle');
    const resetFiltersBtn = document.getElementById('resetFiltersBtn');

    const DAY_INFO = {
        'ДҮЙСЕНБІ': { ru: 'Понедельник', short: 'Пн', kz: 'Дүйсенбі' },
        'СЕЙСЕНБІ': { ru: 'Вторник', short: 'Вт', kz: 'Сейсенбі' },
        'СӘРСЕНБІ': { ru: 'Среда', short: 'Ср', kz: 'Сәрсенбі' },
        'БЕЙСЕНБІ': { ru: 'Четверг', short: 'Чт', kz: 'Бейсенбі' },
        'ЖҰМА':     { ru: 'Пятница', short: 'Пт', kz: 'Жұма' }
    };

    const jsDay = new Date().getDay();
    const todayName = (jsDay >= 1 && jsDay <= 5) ? DAYS[jsDay - 1] : null;
    const isMobile = function () { return window.innerWidth <= 768; };

    const savedGroup = localStorage.getItem('yessenov_group');
    let selectedGroup = (savedGroup && DATA[savedGroup])
        ? savedGroup
        : (GROUP_NAMES.includes('ИТ-24-1') ? 'ИТ-24-1' : GROUP_NAMES[0]);

    let selectedSkin = localStorage.getItem('yessenov_skin') || 'default-dark';
    if (!FLAT_SKINS[selectedSkin]) selectedSkin = 'default-dark';

    let selectedDay = isMobile() ? (todayName || DAYS[0]) : null;

    // --- Модальные окна ---
    function openModal(modal) { modal.hidden = false; }
    function closeModal(modal) { modal.hidden = true; }

    openFiltersBtn.addEventListener('click', function () { openModal(filtersModal); });
    openThemeBtn.addEventListener('click', function () { openModal(themeModal); });

    document.querySelectorAll('[data-close]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            const target = document.getElementById(this.getAttribute('data-close'));
            if (target) closeModal(target);
        });
    });

    [filtersModal, themeModal].forEach(function (modal) {
        modal.addEventListener('click', function (e) {
            if (e.target === modal) closeModal(modal);
        });
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            closeModal(filtersModal);
            closeModal(themeModal);
        }
    });

    // --- Выбор группы на телефоне при первом входе ---
    function renderOnboardingGroups(query) {
        const q = (query || '').trim().toLowerCase();
        onboardingGroupList.innerHTML = '';
        GROUP_NAMES
            .filter(function (g) { return !q || g.toLowerCase().includes(q); })
            .forEach(function (group) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'group-pick-btn';
                btn.textContent = group;
                btn.addEventListener('click', function () {
                    selectedGroup = group;
                    groupSelect.value = group;
                    localStorage.setItem('yessenov_group', group);
                    closeModal(onboardingModal);
                    renderLiveBanner();
                    renderSchedule();
                });
                onboardingGroupList.appendChild(btn);
            });
    }

    if (isMobile() && (!savedGroup || !DATA[savedGroup])) {
        renderOnboardingGroups('');
        openModal(onboardingModal);
    }

    onboardingSearch.addEventListener('input', function () {
        renderOnboardingGroups(this.value);
    });

    // --- Список тем внутри модалки ---
    function renderThemeModal() {
        themeListContainer.innerHTML = '';
        SKINS.forEach(function (group) {
            const section = document.createElement('div');
            const title = document.createElement('div');
            title.className = 'theme-group-title';
            title.textContent = group.group;
            section.appendChild(title);

            const grid = document.createElement('div');
            grid.className = 'theme-grid';

            group.items.forEach(function (item) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'theme-option' + (item.id === selectedSkin ? ' active' : '');
                btn.innerHTML =
                    '<span class="theme-swatch" style="background:' + item.swatch + '"></span>' +
                    '<span>' + item.name + '</span>';
                btn.addEventListener('click', function () {
                    applySkin(item.id);
                    renderThemeModal();
                    closeModal(themeModal);
                });
                grid.appendChild(btn);
            });

            section.appendChild(grid);
            themeListContainer.appendChild(section);
        });
    }

    function applySkin(skinId) {
        const skin = FLAT_SKINS[skinId] || FLAT_SKINS['default-dark'];
        selectedSkin = skin.id;
        root.setAttribute('data-skin', skin.id);
        vendorCss.setAttribute('href', skin.vendor || '');
        localStorage.setItem('yessenov_skin', skin.id);
        openThemeBtn.textContent = isMobile() ? 'Тема' : ('Тема: ' + skin.name.split(' (')[0]);
        renderSchedule();
    }

    function parseTimeRange(timeStr) {
        const parts = timeStr.split('-').map(function (s) { return s.trim(); });
        if (parts.length !== 2) return null;
        function toMins(hhmm) {
            const p = hhmm.split(':').map(Number);
            return p[0] * 60 + p[1];
        }
        return { start: toMins(parts[0]), end: toMins(parts[1]) };
    }

    function formatMins(mins) {
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        return h > 0 ? (h + ' ч ' + m + ' мин') : (m + ' мин');
    }

    function detectLessonType(subject) {
        const s = (subject || '').toLowerCase();
        if (s.includes('лек')) return { label: 'Лекция', isPr: false };
        if (s.includes('пр')) return { label: 'Практика', isPr: true };
        return null;
    }

    GROUP_NAMES.forEach(function (group) {
        const opt = document.createElement('option');
        opt.value = group;
        opt.textContent = group;
        if (group === selectedGroup) opt.selected = true;
        groupSelect.appendChild(opt);
    });

    groupSelect.addEventListener('change', function () {
        selectedGroup = this.value;
        localStorage.setItem('yessenov_group', selectedGroup);
        renderLiveBanner();
        renderSchedule();
    });

    // Синхронизация поиска (десктоп-модалка и мобильная шапка)
    searchInput.addEventListener('input', function () {
        mobileSearchInput.value = this.value;
        renderSchedule();
    });
    mobileSearchInput.addEventListener('input', function () {
        searchInput.value = this.value;
        renderSchedule();
    });

    globalSearchToggle.addEventListener('change', renderSchedule);
    hideEmptyToggle.addEventListener('change', renderSchedule);

    resetFiltersBtn.addEventListener('click', function () {
        searchInput.value = '';
        mobileSearchInput.value = '';
        globalSearchToggle.checked = false;
        hideEmptyToggle.checked = true;
        renderSchedule();
    });

    copyDayBtn.addEventListener('click', function () {
        const dayKey = selectedDay || todayName || DAYS[0];
        const info = DAY_INFO[dayKey] || { ru: dayKey, kz: dayKey };
        const daySchedule = (DATA[selectedGroup] && DATA[selectedGroup][dayKey]) || [];
        const lines = [selectedGroup + ' — ' + info.ru + ' (' + info.kz + ')'];
        daySchedule.forEach(function (l) {
            if (!l.subject) return;
            lines.push(l.time + ' | ' + l.subject + (l.teacher ? ' (' + l.teacher + ')' : '') + (l.room ? ' — ' + l.room : ''));
        });
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(lines.join('\n')).then(function () {
                copyDayBtn.textContent = 'Скопировано ✓';
                setTimeout(function () { copyDayBtn.textContent = 'Копировать день'; }, 1800);
            });
        }
    });

    function renderLiveBanner() {
        if (!todayName) {
            liveBanner.className = 'live-pill';
            liveBanner.innerHTML = '<span class="live-dot"></span><span class="live-text">Выходной — сегодня пар нет</span>';
            return;
        }
        const now = new Date();
        const nowMins = now.getHours() * 60 + now.getMinutes();
        const todayLessons = (DATA[selectedGroup] && DATA[selectedGroup][todayName]) || [];
        const activeLessons = todayLessons.filter(function (l) { return Boolean(l.subject); });

        let current = null;
        let next = null;

        for (let i = 0; i < activeLessons.length; i++) {
            const range = parseTimeRange(activeLessons[i].time);
            if (!range) continue;
            if (nowMins >= range.start && nowMins <= range.end) {
                current = { lesson: activeLessons[i], left: range.end - nowMins };
                break;
            }
            if (nowMins < range.start && !next) {
                next = { lesson: activeLessons[i], wait: range.start - nowMins };
            }
        }

        if (current) {
            liveBanner.className = 'live-pill is-active';
            liveBanner.innerHTML =
                '<span class="live-dot"></span>' +
                '<span class="live-text">Сейчас: <strong>' + current.lesson.subject + '</strong>' +
                (current.lesson.room ? ' • ' + current.lesson.room : '') + '</span>' +
                '<span class="live-timer">осталось ' + formatMins(current.left) + '</span>';
        } else if (next) {
            liveBanner.className = 'live-pill';
            liveBanner.innerHTML =
                '<span class="live-dot"></span>' +
                '<span class="live-text">Следующая: <strong>' + next.lesson.subject + '</strong>' +
                (next.lesson.room ? ' • ' + next.lesson.room : '') + '</span>' +
                '<span class="live-timer">через ' + formatMins(next.wait) + '</span>';
        } else {
            liveBanner.className = 'live-pill';
            liveBanner.innerHTML = '<span class="live-dot"></span><span class="live-text">На сегодня пары закончились (' + selectedGroup + ')</span>';
        }
    }

    function renderDaysBar() {
        daysBar.innerHTML = '';
        const compact = isMobile();
        DAYS.forEach(function (day) {
            const info = DAY_INFO[day] || { ru: day, short: day, kz: day };
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'day-tab' + (day === selectedDay ? ' active' : '');
            btn.textContent = compact ? info.short : info.ru;
            btn.addEventListener('click', function () {
                selectedDay = (selectedDay === day) ? null : day;
                renderDaysBar();
                renderSchedule();
            });
            daysBar.appendChild(btn);
        });
    }

    function updateFilterBadge() {
        let count = 0;
        if (searchInput.value.trim()) count++;
        if (globalSearchToggle.checked) count++;
        if (!hideEmptyToggle.checked) count++;
        openFiltersBtn.textContent = count > 0 ? ('Фильтры (' + count + ')') : 'Фильтры';
    }

    function renderSchedule() {
        updateFilterBadge();

        const query = searchInput.value.trim().toLowerCase();
        const isGlobal = globalSearchToggle.checked && query.length > 0;
        const hideEmpty = hideEmptyToggle.checked;

        const daysToShow = (selectedDay === null || query) ? DAYS : [selectedDay];
        const skin = FLAT_SKINS[selectedSkin] || FLAT_SKINS['default-dark'];

        scheduleContainer.className = 'week-grid' + (daysToShow.length === 1 ? ' single-day' : '');
        const now = new Date();
        const nowMins = now.getHours() * 60 + now.getMinutes();

        scheduleContainer.innerHTML = '';
        let totalLessons = 0;

        daysToShow.forEach(function (day) {
            const info = DAY_INFO[day] || { ru: day, kz: day };
            const collected = [];
            const groupsToScan = isGlobal ? GROUP_NAMES : [selectedGroup];

            groupsToScan.forEach(function (grp) {
                const rawLessons = (DATA[grp] && DATA[grp][day]) || [];
                rawLessons.forEach(function (l) {
                    if (hideEmpty && !l.subject) return;
                    if (query) {
                        const hay = (grp + ' ' + l.subject + ' ' + l.teacher + ' ' + l.room + ' ' + l.time).toLowerCase();
                        if (!hay.includes(query)) return;
                    }
                    collected.push({ group: grp, lesson: l });
                });
            });

            if ((query || hideEmpty) && collected.length === 0) return;

            const activeCount = collected.filter(function (x) { return Boolean(x.lesson.subject); }).length;
            totalLessons += activeCount;

            const isToday = day === todayName;
            const col = document.createElement('div');
            col.className = 'day-column' + (isToday ? ' is-today' : '');

            if (skin.kind === 'nes') col.classList.add('nes-container', 'is-rounded');
            if (skin.kind === 'os') col.classList.add('window');
            if (skin.kind === 'paper') col.classList.add('paper');

            const header = document.createElement('div');
            if (skin.kind === 'os') {
                header.className = 'day-header title-bar';
                header.innerHTML =
                    '<div class="title-bar-text">' + info.ru + ' (' + activeCount + ')</div>' +
                    '<div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div>';
            } else {
                header.className = 'day-header';
                header.innerHTML =
                    '<div class="day-title-wrap"><span class="day-name-ru">' + info.ru + '</span>' +
                    '<span class="day-name-kz">' + info.kz + ' • Пар: ' + activeCount + '</span></div>' +
                    (isToday ? '<span class="today-badge">Сегодня</span>' : '');
            }
            col.appendChild(header);

            const list = document.createElement('div');
            list.className = 'lesson-list' + (skin.kind === 'os' ? ' window-body' : '');

            collected.forEach(function (item) {
                const lesson = item.lesson;
                const isEmpty = !lesson.subject;
                const range = parseTimeRange(lesson.time);
                const isNow = Boolean(!isEmpty && !isGlobal && isToday && range && nowMins >= range.start && nowMins <= range.end);

                const card = document.createElement('div');
                card.className = 'lesson-card' + (isEmpty ? ' is-empty' : '') + (isNow ? ' is-now' : '');

                const topRow = document.createElement('div');
                topRow.className = 'lesson-top';

                const timeEl = document.createElement('span');
                timeEl.className = 'lesson-time';
                timeEl.textContent = lesson.time;

                const roomEl = document.createElement('span');
                if (lesson.room) {
                    const isOnline = lesson.room.toLowerCase().includes('онлайн');
                    roomEl.className = 'room-badge' + (isOnline ? ' is-online' : '');
                    roomEl.textContent = lesson.room;
                } else {
                    roomEl.className = 'room-badge';
                    roomEl.textContent = '—';
                }

                topRow.appendChild(timeEl);
                topRow.appendChild(roomEl);
                card.appendChild(topRow);

                const subjEl = document.createElement('div');
                subjEl.className = 'lesson-subject';
                subjEl.textContent = isEmpty ? 'Окно (нет пары)' : lesson.subject;
                card.appendChild(subjEl);

                const bottomRow = document.createElement('div');
                bottomRow.className = 'lesson-bottom';

                const teacherEl = document.createElement('span');
                teacherEl.className = 'lesson-teacher';
                teacherEl.textContent = lesson.teacher || '';
                bottomRow.appendChild(teacherEl);

                const badges = document.createElement('div');
                badges.className = 'badges-row';

                if (isGlobal) {
                    const grpTag = document.createElement('span');
                    grpTag.className = 'group-tag';
                    grpTag.textContent = item.group;
                    badges.appendChild(grpTag);
                }

                const lessonType = detectLessonType(lesson.subject);
                if (lessonType) {
                    const typeTag = document.createElement('span');
                    typeTag.className = 'type-tag' + (lessonType.isPr ? ' is-pr' : '');
                    typeTag.textContent = lessonType.label;
                    badges.appendChild(typeTag);
                }

                if (badges.children.length > 0) bottomRow.appendChild(badges);
                card.appendChild(bottomRow);
                list.appendChild(card);
            });

            col.appendChild(list);
            scheduleContainer.appendChild(col);
        });

        if (!scheduleContainer.children.length) {
            const empty = document.createElement('div');
            empty.className = 'empty-state';
            empty.textContent = 'По запросу ничего не найдено.';
            scheduleContainer.appendChild(empty);
        }

        summaryBar.innerHTML =
            '<span>' + (isGlobal ? 'Все 15 групп' : 'Группа: <strong>' + selectedGroup + '</strong>') + '</span>' +
            '<span>Пар: <strong>' + totalLessons + '</strong></span>';
    }

    renderLiveBanner();
    renderDaysBar();
    renderThemeModal();
    applySkin(selectedSkin);
    setInterval(renderLiveBanner, 60000);

    let lastMobile = isMobile();
    window.addEventListener('resize', function () {
        const nowMobile = isMobile();
        if (nowMobile !== lastMobile) {
            lastMobile = nowMobile;
            selectedDay = nowMobile ? (todayName || DAYS[0]) : null;
            openThemeBtn.textContent = nowMobile ? 'Тема' : ('Тема: ' + FLAT_SKINS[selectedSkin].name.split(' (')[0]);
            renderDaysBar();
            renderSchedule();
        }
    });
})();
