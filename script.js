document.addEventListener('DOMContentLoaded', () => {
    const fileInput = document.getElementById('fileInput');
    const audioPlayer = document.getElementById('audioPlayer');
    const playlistElement = document.getElementById('playlist');
    const coverArt = document.getElementById('coverArt');
    const trackTitle = document.getElementById('trackTitle');
    const trackArtist = document.getElementById('trackArtist');
    const seekBar = document.getElementById('seekBar');
    const currentTimeElem = document.getElementById('currentTime');
    const durationElem = document.getElementById('duration');
    const prevBtn = document.getElementById('prevBtn');
    const playPauseBtn = document.getElementById('playPauseBtn');
    const nextBtn = document.getElementById('nextBtn');
    const volumeBar = document.getElementById('volumeBar');
    const visualizer = document.getElementById('visualizer');
    const toggleDarkModeBtn = document.getElementById('toggleDarkMode');
    const themeButtons = document.querySelectorAll('.theme-btn');

    let playlist = [];
    let currentTrackIndex = 0;
    let audioContext, analyser, source, bufferLength, dataArray;
    const colorThief = new ColorThief();
    const { jsmediatags } = window;

    function setupAudioContext() {
        if (audioContext) return;
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        source = audioContext.createMediaElementSource(audioPlayer);
        source.connect(analyser);
        source.connect(audioContext.destination);
        bufferLength = analyser.frequencyBinCount;
        dataArray = new Uint8Array(bufferLength);
        drawVisualizer();
    }

    function drawVisualizer() {
        requestAnimationFrame(drawVisualizer);
        if (!analyser) return;

        analyser.getByteFrequencyData(dataArray);
        const canvasCtx = visualizer.getContext('2d');
        const { width, height } = visualizer;
        canvasCtx.clearRect(0, 0, width, height);

        const barWidth = (width / bufferLength) * 2.5;
        let barHeight;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
            barHeight = dataArray[i] * 0.5;
            const primaryColor = getComputedStyle(document.documentElement).getPropertyValue('--primary-color').trim();
            canvasCtx.fillStyle = primaryColor;
            canvasCtx.fillRect(x, height - barHeight, barWidth, barHeight);
            x += barWidth + 1;
        }
    }

    function handleFileSelect(event) {
        playlist = Array.from(event.target.files);
        if (playlist.length > 0) {
            renderPlaylist();
            loadTrack(0);
        }
    }

    function renderPlaylist() {
        playlistElement.innerHTML = '';
        playlist.forEach((file, index) => {
            const li = document.createElement('li');
            li.className = 'playlist-item';
            li.textContent = file.name.replace('.mp3', '');
            li.dataset.index = index;
            li.addEventListener('click', () => loadTrack(index));
            playlistElement.appendChild(li);
        });
    }

    function loadTrack(index) {
        if (index < 0 || index >= playlist.length) return;
        currentTrackIndex = index;
        const file = playlist[index];
        const fileURL = URL.createObjectURL(file);
        audioPlayer.src = fileURL;

        updateTrackInfo(file);
        updatePlaylistUI();
        audioPlayer.play();
    }

    function updateTrackInfo(file) {
        jsmediatags.read(file, {
            onSuccess: (tag) => {
                const { title, artist, picture } = tag.tags;
                trackTitle.textContent = title || file.name.replace('.mp3', '');
                trackArtist.textContent = artist || 'Unknown Artist';

                if (picture) {
                    const base64String = btoa(String.fromCharCode.apply(null, picture.data));
                    const imageUrl = `data:${picture.format};base64,${base64String}`;
                    coverArt.src = imageUrl;
                    coverArt.onload = () => {
                        const dominantColor = colorThief.getColor(coverArt);
                        updateThemeFromColor(dominantColor);
                    };
                } else {
                    resetCoverArt();
                }
            },
            onError: () => {
                trackTitle.textContent = file.name.replace('.mp3', '');
                trackArtist.textContent = 'Unknown Artist';
                resetCoverArt();
            }
        });
    }

    function resetCoverArt() {
        coverArt.src = "data:image/svg+xml;utf8,<svg xmlns='http://www.w.org/2000/svg' viewBox='0 0 24 24' fill='%237950F2'><path d='M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z'/></svg>";
        updateThemeFromColor([98, 0, 238]);
    }

    function updateThemeFromColor(rgb) {
        const [r, g, b] = rgb;
        document.documentElement.style.setProperty('--primary-color', `rgb(${r}, ${g}, ${b})`);
    }

    function updatePlaylistUI() {
        const items = document.querySelectorAll('.playlist-item');
        items.forEach((item, index) => {
            item.classList.toggle('active', index === currentTrackIndex);
        });
    }

    function playPauseTrack() {
        if (audioContext && audioContext.state === 'suspended') {
            audioContext.resume();
        }
        if (audioPlayer.paused) {
            audioPlayer.play();
        } else {
            audioPlayer.pause();
        }
    }

    function formatTime(seconds) {
        const minutes = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
    }

    // Event Listeners
    fileInput.addEventListener('change', handleFileSelect);
    playPauseBtn.addEventListener('click', () => {
        if (!audioPlayer.src) return;
        if (!audioContext) setupAudioContext();
        playPauseTrack();
    });

    audioPlayer.addEventListener('play', () => {
        playPauseBtn.innerHTML = '<i class="fas fa-pause"></i>';
    });

    audioPlayer.addEventListener('pause', () => {
        playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
    });

    audioPlayer.addEventListener('ended', () => {
        loadTrack((currentTrackIndex + 1) % playlist.length);
    });

    audioPlayer.addEventListener('timeupdate', () => {
        seekBar.value = audioPlayer.currentTime;
        currentTimeElem.textContent = formatTime(audioPlayer.currentTime);
    });

    audioPlayer.addEventListener('loadedmetadata', () => {
        seekBar.max = audioPlayer.duration;
        durationElem.textContent = formatTime(audioPlayer.duration);
    });

    seekBar.addEventListener('input', () => {
        audioPlayer.currentTime = seekBar.value;
    });

    volumeBar.addEventListener('input', (e) => {
        audioPlayer.volume = e.target.value;
    });

    prevBtn.addEventListener('click', () => {
        loadTrack((currentTrackIndex - 1 + playlist.length) % playlist.length);
    });

    nextBtn.addEventListener('click', () => {
        loadTrack((currentTrackIndex + 1) % playlist.length);
    });

    function setDarkMode(enabled) {
        document.body.classList.add('curtain-animating');
        document.body.style.setProperty('--curtain-bg', enabled ? '#121212' : '#FFFFFF');
        setTimeout(() => {
            document.body.classList.toggle('dark-mode', enabled);
            const icon = toggleDarkModeBtn.querySelector('i');
            icon.className = enabled ? 'fas fa-sun' : 'fas fa-moon';
            document.body.classList.remove('curtain-animating');
        }, 600);
    }

    toggleDarkModeBtn.addEventListener('click', () => {
        setDarkMode(!document.body.classList.contains('dark-mode'));
    });

    themeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const theme = btn.dataset.theme;
            let color;
            if (theme === 'green') color = 'rgb(29, 185, 84)';
            else if (theme === 'blue') color = 'rgb(40, 99, 222)';
            else color = '#6200EE';
            document.documentElement.style.setProperty('--primary-color', color);
        });
    });
});
