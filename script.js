/* =========================================================
   AKHIL'S BIRTHDAY — SCRIPT.JS
   Vanilla JS only. No frameworks, no build step.
   ========================================================= */

document.addEventListener('DOMContentLoaded', () => {

  /* ---------------------------------------------------------
     1. LOADING SCREEN
     Hides itself after the intro animation, then boots the app.
  --------------------------------------------------------- */
  const loadingScreen = document.getElementById('loading-screen');
  window.setTimeout(() => {
    loadingScreen.classList.add('hide');
    startAmbientParticles();
    startLiveClock();
    startCinemaIntro();
  }, 2200);

  /* ---------------------------------------------------------
     1b. CINEMATIC STUDIO INTRO
     An original "streaming special" style opener: a glowing logo
     letter zooms in with a synthesized dramatic sound, then title
     cards fade in — "Presenting / AKHIL / Birthday Special / 2026".
     (Not the real Netflix logo/sound — those are trademarked, so
     this is a fresh, similarly-dramatic design of our own.)
  --------------------------------------------------------- */
  const cinemaIntro = document.getElementById('cinema-intro');
  const cinemaSkipBtn = document.getElementById('cinema-skip');
  const CINEMA_TOTAL_MS = 6200; // matches the last CSS title-card animation finishing

  function playCinemaSound(){
    try{
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const beats = [
        { time: 0,    gain: 0.14 },
        { time: 0.9,  gain: 0.14 },
        { time: 1.75, gain: 0.24 } // the big "DUN"
      ];
      beats.forEach(b => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(95, ctx.currentTime + b.time);
        osc.frequency.exponentialRampToValueAtTime(52, ctx.currentTime + b.time + 0.4);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + b.time);
        gain.gain.linearRampToValueAtTime(b.gain, ctx.currentTime + b.time + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + b.time + 0.55);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + b.time);
        osc.stop(ctx.currentTime + b.time + 0.6);
      });
    } catch (err) {
      // Browsers block audio without a prior user gesture — that's fine,
      // the visual intro still plays perfectly without sound.
    }
  }

  let cinemaFinished = false;
  function startCinemaIntro(){
    cinemaIntro.classList.add('active');
    playCinemaSound();
    setTimeout(finishCinemaIntro, CINEMA_TOTAL_MS);
  }

  function finishCinemaIntro(){
    if (cinemaFinished) return;
    cinemaFinished = true;
    cinemaIntro.classList.add('fade-out');
    setTimeout(startUniverseAnimation, 900);
  }

  cinemaSkipBtn.addEventListener('click', finishCinemaIntro);

  /* ---------------------------------------------------------
     2b. UNIVERSE ANIMATION INTRO
     A field of stars fades in on a black screen, drifts together
     to spell "AKHIL", holds, reforms into "Happy Birthday", holds,
     then fades away to reveal the site underneath.
  --------------------------------------------------------- */
  const universeScreen = document.getElementById('universe-screen');
  const universeCanvas = document.getElementById('universe-canvas');
  const universeSkipBtn = document.getElementById('universe-skip');
  const uCtx = universeCanvas.getContext('2d');

  let universeParticles = [];
  let universeRunning = false;
  let universeStartTime = 0;
  let universeFinished = false;

  // Timeline (ms, relative to animation start)
  const U_STARS_APPEAR   = 1500;   // stars gently fade in, just twinkling
  const U_FORM_NAME      = 1800;   // stars travel to form "AKHIL"
  const U_HOLD_NAME      = 1700;   // hold "AKHIL"
  const U_FORM_WISH      = 1800;   // travel to form "Happy Birthday"
  const U_HOLD_WISH      = 1900;   // hold "Happy Birthday"
  const T_NAME_START  = U_STARS_APPEAR;
  const T_NAME_HOLD   = T_NAME_START + U_FORM_NAME;
  const T_WISH_START  = T_NAME_HOLD + U_HOLD_NAME;
  const T_WISH_HOLD   = T_WISH_START + U_FORM_WISH;
  const T_END         = T_WISH_HOLD + U_HOLD_WISH;

  function resizeUniverseCanvas(){
    universeCanvas.width = window.innerWidth;
    universeCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeUniverseCanvas);
  resizeUniverseCanvas();

  // Sample the silhouette of a piece of text into an array of {x,y} points
  function sampleTextPoints(text, fontSize, maxPoints){
    const w = universeCanvas.width;
    const h = universeCanvas.height;
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const octx = off.getContext('2d');
    octx.fillStyle = '#fff';
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.font = `700 ${fontSize}px 'Cormorant Garamond', Georgia, serif`;
    octx.fillText(text, w / 2, h / 2);

    const data = octx.getImageData(0, 0, w, h).data;
    const step = Math.max(2, Math.floor(w / 320)); // sampling density scales with screen size
    const points = [];
    for (let y = 0; y < h; y += step){
      for (let x = 0; x < w; x += step){
        const alpha = data[(y * w + x) * 4 + 3];
        if (alpha > 140) points.push({ x, y });
      }
    }
    // Shuffle so particles get assigned to random spots across the letters
    for (let i = points.length - 1; i > 0; i--){
      const j = Math.floor(Math.random() * (i + 1));
      [points[i], points[j]] = [points[j], points[i]];
    }
    return points.slice(0, maxPoints);
  }

  function buildUniverseParticles(){
    const count = Math.min(420, Math.floor((universeCanvas.width * universeCanvas.height) / 3200));
    universeParticles = [];
    for (let i = 0; i < count; i++){
      universeParticles.push({
        x: Math.random() * universeCanvas.width,
        y: Math.random() * universeCanvas.height,
        homeX: Math.random() * universeCanvas.width,
        homeY: Math.random() * universeCanvas.height,
        target: null,           // current formation target ({x,y}) or null = idle background star
        r: Math.random() * 1.4 + 0.7,
        appearAt: Math.random() * U_STARS_APPEAR,
        appeared: false,
        opacity: 0,
        twinklePhase: Math.random() * Math.PI * 2
      });
    }
  }

  function assignTargets(points){
    // Give as many particles as possible a target point on the text;
    // the rest stay idle, gently drifting as ambient background stars.
    for (let i = 0; i < universeParticles.length; i++){
      universeParticles[i].target = points[i] || null;
    }
  }

  function startUniverseAnimation(){
    buildUniverseParticles();
    universeRunning = true;
    universeStartTime = performance.now();

    const namePoints = sampleTextPoints('AKHIL', Math.max(70, Math.floor(universeCanvas.width / 6.2)), universeParticles.length);
    const wishFontSize = Math.max(34, Math.floor(universeCanvas.width / 14));
    const wishPoints = sampleTextPoints('Happy Birthday', wishFontSize, universeParticles.length);

    let namesAssigned = false;
    let wishAssigned = false;

    function frame(now){
      const elapsed = now - universeStartTime;
      uCtx.clearRect(0, 0, universeCanvas.width, universeCanvas.height);

      if (!namesAssigned && elapsed >= T_NAME_START){
        assignTargets(namePoints);
        namesAssigned = true;
      }
      if (!wishAssigned && elapsed >= T_WISH_START){
        assignTargets(wishPoints);
        wishAssigned = true;
      }

      universeParticles.forEach(p => {
        // Fade in gradually so stars appear to switch on one by one
        if (!p.appeared){
          if (elapsed >= p.appearAt){ p.appeared = true; }
        }
        if (p.appeared && p.opacity < 1) p.opacity = Math.min(1, p.opacity + 0.035);

        if (p.target){
          p.x += (p.target.x - p.x) * 0.07;
          p.y += (p.target.y - p.y) * 0.07;
        } else if (elapsed > T_NAME_START) {
          // idle stars drift slowly so the background still feels alive
          p.x += (p.homeX - p.x) * 0.01;
          p.y += (p.homeY - p.y) * 0.01;
        }

        p.twinklePhase += 0.02;
        const twinkle = 0.55 + 0.45 * Math.sin(p.twinklePhase);
        const alpha = p.opacity * (p.target ? 1 : twinkle * 0.6);

        if (alpha <= 0.01) return;
        uCtx.beginPath();
        uCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        uCtx.fillStyle = `rgba(247,223,160,${alpha})`;
        uCtx.shadowBlur = p.target ? 7 : 4;
        uCtx.shadowColor = 'rgba(240,196,104,0.8)';
        uCtx.fill();
      });
      uCtx.shadowBlur = 0;

      if (elapsed >= T_END){
        finishUniverseAnimation();
        return;
      }
      if (universeRunning) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function finishUniverseAnimation(){
    if (universeFinished) return;
    universeFinished = true;
    universeRunning = false;
    universeScreen.classList.add('fade-out');
    document.body.classList.remove('intro-active');
    typewrite(lockHeading, 42);
  }

  universeSkipBtn.addEventListener('click', finishUniverseAnimation);

  /* ---------------------------------------------------------
     2c. LIVE DATE + CLOCK (top right of screen 1)
  --------------------------------------------------------- */
  const dateEl = document.getElementById('live-date');
  const clockEl = document.getElementById('live-clock');

  function startLiveClock(){
    updateClock();
    setInterval(updateClock, 1000);
  }

  function updateClock(){
    const now = new Date();
    const dateOpts = { weekday:'short', day:'2-digit', month:'short', year:'numeric' };
    dateEl.textContent = now.toLocaleDateString('en-GB', dateOpts);

    let h = now.getHours();
    const m = String(now.getMinutes()).padStart(2,'0');
    const s = String(now.getSeconds()).padStart(2,'0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12; h = h === 0 ? 12 : h;
    clockEl.textContent = `${String(h).padStart(2,'0')}:${m}:${s} ${ampm}`;
  }

  /* ---------------------------------------------------------
     3. THEME TOGGLE (dark / light)
  --------------------------------------------------------- */
  const themeToggle = document.getElementById('theme-toggle');
  themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('light-mode');
  });

  /* ---------------------------------------------------------
     4. MUSIC TOGGLE (default OFF)
  --------------------------------------------------------- */
  const musicToggle = document.getElementById('music-toggle');
  const bgMusic = document.getElementById('bg-music');
  let musicPlaying = false;

  musicToggle.addEventListener('click', () => {
    musicPlaying = !musicPlaying;
    musicToggle.classList.toggle('playing', musicPlaying);
    if (musicPlaying){
      bgMusic.volume = 0.35;
      bgMusic.play().catch(() => { /* autoplay restrictions — ignore silently */ });
    } else {
      bgMusic.pause();
    }
  });

  /* ---------------------------------------------------------
     5. AMBIENT FLOATING PARTICLES (tiny glowing stars)
  --------------------------------------------------------- */
  const particleCanvas = document.getElementById('particles-canvas');
  const pCtx = particleCanvas.getContext('2d');
  let particles = [];

  function resizeCanvas(){
    particleCanvas.width = window.innerWidth;
    particleCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function makeParticles(count){
    particles = [];
    for (let i = 0; i < count; i++){
      particles.push({
        x: Math.random() * particleCanvas.width,
        y: Math.random() * particleCanvas.height,
        r: Math.random() * 1.6 + 0.4,
        speed: Math.random() * 0.25 + 0.05,
        drift: (Math.random() - 0.5) * 0.15,
        alpha: Math.random() * 0.6 + 0.2,
        twinkle: Math.random() * 0.02 + 0.005,
        phase: Math.random() * Math.PI * 2,
        gold: Math.random() > 0.7
      });
    }
  }

  function startAmbientParticles(){
    makeParticles(Math.min(90, Math.floor(window.innerWidth / 12)));
    animateParticles();
  }

  function animateParticles(){
    pCtx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
    particles.forEach(p => {
      p.phase += p.twinkle;
      const twinkleAlpha = p.alpha * (0.6 + 0.4 * Math.sin(p.phase));
      pCtx.beginPath();
      pCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      pCtx.fillStyle = p.gold
        ? `rgba(240,196,104,${twinkleAlpha})`
        : `rgba(255,255,255,${twinkleAlpha})`;
      pCtx.shadowBlur = 6;
      pCtx.shadowColor = p.gold ? 'rgba(240,196,104,0.6)' : 'rgba(255,255,255,0.5)';
      pCtx.fill();

      p.y -= p.speed;
      p.x += p.drift;
      if (p.y < -5) p.y = particleCanvas.height + 5;
      if (p.x < -5) p.x = particleCanvas.width + 5;
      if (p.x > particleCanvas.width + 5) p.x = -5;
    });
    requestAnimationFrame(animateParticles);
  }

  /* ---------------------------------------------------------
     6. SPARKLE CURSOR TRAIL
  --------------------------------------------------------- */
  const sparkleLayer = document.getElementById('sparkle-layer');
  let lastSparkle = 0;

  window.addEventListener('mousemove', (e) => {
    const now = Date.now();
    if (now - lastSparkle < 45) return; // throttle
    lastSparkle = now;

    const dot = document.createElement('div');
    dot.className = 'sparkle-dot';
    dot.style.left = `${e.clientX}px`;
    dot.style.top = `${e.clientY}px`;
    sparkleLayer.appendChild(dot);
    setTimeout(() => dot.remove(), 900);
  });

  /* ---------------------------------------------------------
     7. RIPPLE EFFECT ON BUTTONS
  --------------------------------------------------------- */
  document.querySelectorAll('.ripple-btn').forEach(btn => {
    btn.addEventListener('click', function(e){
      const rect = this.getBoundingClientRect();
      const ripple = document.createElement('span');
      const size = Math.max(rect.width, rect.height);
      ripple.className = 'ripple';
      ripple.style.width = ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      this.appendChild(ripple);
      setTimeout(() => ripple.remove(), 650);
    });
  });

  /* ---------------------------------------------------------
     8. TYPEWRITER EFFECT FOR HEADINGS
  --------------------------------------------------------- */
  function typewrite(el, speed = 45){
    const text = el.dataset.text || el.textContent;
    el.textContent = '';
    let i = 0;
    (function tick(){
      if (i <= text.length){
        el.textContent = text.slice(0, i);
        i++;
        setTimeout(tick, speed);
      }
    })();
  }

  /* Lock screen heading types itself out once the universe intro
     has finished (triggered from the universe animation below) */
  const lockHeading = document.querySelector('#screen-lock .typewriter-heading');

  /* ---------------------------------------------------------
     9. SCREEN NAVIGATION HELPERS
  --------------------------------------------------------- */
  const screens = {
    lock: document.getElementById('screen-lock'),
    greet: document.getElementById('screen-greet'),
    birthday: document.getElementById('screen-birthday')
  };

  function goToScreen(name){
    Object.values(screens).forEach(s => {
      s.classList.remove('active-screen');
    });
    screens[name].classList.add('active-screen');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------------------------------------------------------
     10. LOCK SCREEN LOGIC — DOB PASSWORD
  --------------------------------------------------------- */
  const lockForm = document.getElementById('lock-form');
  const dobInput = document.getElementById('dob-input');
  const lockError = document.getElementById('lock-error');
  const lockCard = document.querySelector('.lock-card');
  const doorOverlay = document.getElementById('door-overlay');
  const CORRECT_DOB = '20/07/2005';

  // Auto-insert slashes as the user types digits
  dobInput.addEventListener('input', () => {
    let digits = dobInput.value.replace(/\D/g, '').slice(0, 8);
    let formatted = digits;
    if (digits.length > 4) formatted = `${digits.slice(0,2)}/${digits.slice(2,4)}/${digits.slice(4)}`;
    else if (digits.length > 2) formatted = `${digits.slice(0,2)}/${digits.slice(2)}`;
    dobInput.value = formatted;
  });

  lockForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const value = dobInput.value.trim();

    if (value === CORRECT_DOB){
      lockError.classList.remove('show');
      unlockSequence();
    } else {
      lockError.classList.add('show');
      lockCard.classList.remove('shake');
      // force reflow so the animation can restart
      void lockCard.offsetWidth;
      lockCard.classList.add('shake');
    }
  });

  function unlockSequence(){
    doorOverlay.classList.add('active');
    setTimeout(() => {
      goToScreen('greet');
    }, 650);
    setTimeout(() => {
      doorOverlay.classList.remove('active');
    }, 1300);
  }

  /* ---------------------------------------------------------
     11. SCREEN 2 — UNLOCK SURPRISE BUTTON
  --------------------------------------------------------- */
  const unlockSurpriseBtn = document.getElementById('unlock-surprise-btn');
  unlockSurpriseBtn.addEventListener('click', () => {
    burstConfetti(140);
    setTimeout(() => {
      goToScreen('birthday');
      launchBirthdayEffects();
    }, 550);
  });

  /* ---------------------------------------------------------
     12. BIRTHDAY SCREEN EFFECTS
  --------------------------------------------------------- */
  const birthdayHeading = document.querySelector('#screen-birthday .typewriter-heading');
  let birthdayEffectsFired = false;

  function launchBirthdayEffects(){
    if (birthdayEffectsFired) return;
    birthdayEffectsFired = true;

    setTimeout(() => typewrite(birthdayHeading, 38), 200);
    burstConfetti(180);
    runFireworks(5000);
    spawnBalloons(10);
    spawnFloatingEmojis(18);
  }

  const fireworksBtn = document.getElementById('fireworks-btn');
  fireworksBtn.addEventListener('click', () => {
    runFireworks(5000);
    burstConfetti(120);
    spawnBalloons(6);
  });

  /* ---------------------------------------------------------
     13. GIFT BOX → CAKE REVEAL
  --------------------------------------------------------- */
  const giftBox = document.getElementById('gift-box');
  giftBox.addEventListener('click', () => {
    const opening = !giftBox.classList.contains('opened');
    giftBox.classList.toggle('opened');
    if (opening){
      burstConfetti(60);
    }
  });

  /* ---------------------------------------------------------
     13b. MYSTERY GIFT BOXES (meme / compliment / quote / wish)
     Each box picks a random line from its own bank every time
     it's opened, so Akhil can keep clicking for more.
  --------------------------------------------------------- */
  const mysteryContent = {
    meme: [
      "Scientists still haven't figured out how you turn every group project into a comedy show. Legendary work.",
      "Breaking news: local man discovers gray hair, blames it entirely on his own bad decisions, not stress.",
      "You have the unique skill of making 'I'll be there in 5 minutes' mean anywhere between 5 and 50.",
      "Somewhere, a WiFi router is working overtime just to keep up with how much you're online.",
      "You're proof that 'main character energy' also comes with 'forgets where he kept his phone' energy."
    ],
    compliment: [
      "You're the friend who remembers the small stuff, and that's rarer than people admit.",
      "Anyone lucky enough to be your friend basically got a free upgrade to their life.",
      "You make hard days lighter just by being around — not everyone can do that.",
      "You're sharp, you're loyal, and somehow still humble about both. Annoyingly good combo.",
      "Whatever room you walk into, it's a little more fun the second you're in it."
    ],
    quote: [
      "\"Good things take time. Great things take snacks and a solid group chat.\"",
      "\"Confidence is walking in like you already know the WiFi password.\"",
      "\"Not all heroes wear capes. Some just show up on time with food.\"",
      "\"The best plans are the ones made at 1 AM and somehow actually happen.\"",
      "\"Success is 1% inspiration, 99% refusing to admit you're lost while driving.\""
    ],
    wish: [
      "May your Wi-Fi be strong, your chai be hot, and your birthday cake be bigger than your problems.",
      "Here's to another year of bad jokes, good memories, and you somehow still winning at everything.",
      "Wishing you a year where your plans actually work out and your favorite food never runs out.",
      "May this year bring you fewer Monday mornings and a lot more reasons to celebrate.",
      "Hope this year hands you exactly the kind of wins you've been quietly working for."
    ]
  };

  const mysteryReveal = document.getElementById('mystery-reveal');
  const mysteryRevealTag = document.getElementById('mystery-reveal-tag');
  const mysteryRevealText = document.getElementById('mystery-reveal-text');

  const mysteryTagLabels = {
    meme: '😂 Meme',
    compliment: '💛 Compliment',
    quote: '💬 Quote',
    wish: '🎂 Birthday Wish'
  };

  document.querySelectorAll('.mystery-box').forEach(box => {
    box.addEventListener('click', () => {
      const category = box.dataset.category;
      const isFlipped = box.classList.contains('flipped');

      // Closing this box — just flip it back, leave the panel as is.
      if (isFlipped){
        box.classList.remove('flipped');
        return;
      }

      // Opening: flip any other open box closed first (one at a time).
      document.querySelectorAll('.mystery-box.flipped').forEach(other => {
        other.classList.remove('flipped');
      });
      box.classList.add('flipped');

      const bank = mysteryContent[category];
      const line = bank[Math.floor(Math.random() * bank.length)];

      mysteryRevealTag.textContent = mysteryTagLabels[category];
      mysteryRevealText.textContent = line;
      mysteryReveal.classList.remove('show');
      void mysteryReveal.offsetWidth; // restart the reveal animation
      mysteryReveal.classList.add('show');

      // little confetti pop for extra delight
      burstConfetti(35);
    });
  });

  /* ---------------------------------------------------------
     14. FLOATING BALLOONS
  --------------------------------------------------------- */
  const balloonLayer = document.getElementById('balloon-layer');
  const balloonColors = ['#2952D6', '#F0C468', '#4F7CFF', '#F7DFA0'];

  function spawnBalloons(count){
    for (let i = 0; i < count; i++){
      setTimeout(() => {
        const balloon = document.createElement('div');
        balloon.className = 'balloon';
        const left = Math.random() * 92;
        const duration = 9 + Math.random() * 6;
        const color = balloonColors[Math.floor(Math.random() * balloonColors.length)];
        balloon.style.left = `${left}vw`;
        balloon.style.background = `linear-gradient(160deg, ${color}, ${color}cc)`;
        balloon.style.animationDuration = `${duration}s`;
        balloonLayer.appendChild(balloon);
        setTimeout(() => balloon.remove(), duration * 1000 + 200);
      }, i * 400);
    }
  }

  /* ---------------------------------------------------------
     15. FLOATING BIRTHDAY EMOJIS
  --------------------------------------------------------- */
  const emojiLayer = document.getElementById('emoji-layer');
  const birthdayEmojis = ['🎉','🎈','🎂','✨','🎁','🥳','⭐'];

  function spawnFloatingEmojis(count){
    for (let i = 0; i < count; i++){
      setTimeout(() => {
        const emoji = document.createElement('div');
        emoji.className = 'floating-emoji';
        emoji.textContent = birthdayEmojis[Math.floor(Math.random() * birthdayEmojis.length)];
        const left = Math.random() * 96;
        const duration = 6 + Math.random() * 5;
        emoji.style.left = `${left}vw`;
        emoji.style.animationDuration = `${duration}s`;
        emojiLayer.appendChild(emoji);
        setTimeout(() => emoji.remove(), duration * 1000 + 200);
      }, i * 350);
    }

    // keep a gentle steady stream going on the birthday screen
    if (screens.birthday.classList.contains('active-screen')){
      setTimeout(() => {
        if (screens.birthday.classList.contains('active-screen')) spawnFloatingEmojis(4);
      }, count * 350 + 4000);
    }
  }

  /* ---------------------------------------------------------
     16. CONFETTI + FIREWORKS — shared canvas
  --------------------------------------------------------- */
  const fxCanvas = document.getElementById('fx-canvas');
  const fxCtx = fxCanvas.getContext('2d');
  let fxParticles = [];
  let fxAnimating = false;

  function resizeFxCanvas(){
    fxCanvas.width = window.innerWidth;
    fxCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeFxCanvas);
  resizeFxCanvas();

  const confettiColors = ['#F0C468', '#2952D6', '#4F7CFF', '#F7DFA0', '#FFFFFF'];

  function burstConfetti(count){
    for (let i = 0; i < count; i++){
      fxParticles.push({
        type: 'confetti',
        x: fxCanvas.width / 2 + (Math.random() - 0.5) * 200,
        y: fxCanvas.height * 0.35,
        vx: (Math.random() - 0.5) * 9,
        vy: Math.random() * -9 - 3,
        gravity: 0.22,
        size: Math.random() * 6 + 4,
        color: confettiColors[Math.floor(Math.random() * confettiColors.length)],
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 12,
        life: 0,
        maxLife: 130 + Math.random() * 40
      });
    }
    ensureFxLoop();
  }

  function spawnFirework(){
    const x = Math.random() * fxCanvas.width * 0.7 + fxCanvas.width * 0.15;
    const y = Math.random() * fxCanvas.height * 0.4 + fxCanvas.height * 0.1;
    const color = confettiColors[Math.floor(Math.random() * confettiColors.length)];
    const count = 46;
    for (let i = 0; i < count; i++){
      const angle = (Math.PI * 2 * i) / count;
      const speed = Math.random() * 3.5 + 2;
      fxParticles.push({
        type: 'firework',
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 0.05,
        size: Math.random() * 2.5 + 1.5,
        color,
        life: 0,
        maxLife: 55 + Math.random() * 20
      });
    }
    ensureFxLoop();
  }

  let fireworksInterval = null;
  function runFireworks(duration){
    if (fireworksInterval) clearInterval(fireworksInterval);
    spawnFirework();
    fireworksInterval = setInterval(spawnFirework, 450);
    setTimeout(() => {
      clearInterval(fireworksInterval);
      fireworksInterval = null;
    }, duration);
  }

  function ensureFxLoop(){
    if (!fxAnimating){
      fxAnimating = true;
      requestAnimationFrame(animateFx);
    }
  }

  function animateFx(){
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);

    fxParticles.forEach(p => {
      p.life++;
      p.vy += p.gravity;
      p.x += p.vx;
      p.y += p.vy;

      if (p.type === 'confetti'){
        p.rotation += p.rotSpeed;
        const alpha = 1 - p.life / p.maxLife;
        fxCtx.save();
        fxCtx.translate(p.x, p.y);
        fxCtx.rotate((p.rotation * Math.PI) / 180);
        fxCtx.globalAlpha = Math.max(alpha, 0);
        fxCtx.fillStyle = p.color;
        fxCtx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        fxCtx.restore();
      } else if (p.type === 'firework'){
        const alpha = 1 - p.life / p.maxLife;
        fxCtx.beginPath();
        fxCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        fxCtx.fillStyle = p.color;
        fxCtx.globalAlpha = Math.max(alpha, 0);
        fxCtx.shadowBlur = 8;
        fxCtx.shadowColor = p.color;
        fxCtx.fill();
        fxCtx.shadowBlur = 0;
      }
    });
    fxCtx.globalAlpha = 1;

    fxParticles = fxParticles.filter(p => p.life < p.maxLife && p.y < fxCanvas.height + 40);

    if (fxParticles.length > 0){
      requestAnimationFrame(animateFx);
    } else {
      fxAnimating = false;
    }
  }

  /* ---------------------------------------------------------
     17. SECRET ENDING
     When Akhil scrolls all the way down to the footer, the page
     goes dark, teases him to stay, then bursts into fireworks +
     confetti before revealing a final thank-you note.
  --------------------------------------------------------- */
  const secretEnding = document.getElementById('secret-ending');
  const secretCloseBtn = document.getElementById('secret-close-btn');
  const footerEl = document.querySelector('.site-footer');
  let secretEndingShown = false;

  function triggerSecretEnding(){
    if (secretEndingShown) return;
    secretEndingShown = true;

    secretEnding.classList.add('active');

    // 1. Screen fades to black, then "Wait... Don't Leave Yet" appears
    setTimeout(() => secretEnding.classList.add('phase-wait'), 350);

    // 2. That message fades back out, leaving pure black
    setTimeout(() => secretEnding.classList.remove('phase-wait'), 350 + 2200);

    // 3. Fireworks + confetti burst over the dark screen
    setTimeout(() => {
      runFireworks(4200);
      burstConfetti(160);
    }, 350 + 2200 + 400);

    // 4. Final thank-you note fades in
    setTimeout(() => {
      secretEnding.classList.add('phase-final');
    }, 350 + 2200 + 400 + 4200 + 400);
  }

  if (footerEl){
    const footerObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting && entry.intersectionRatio > 0.6){
          triggerSecretEnding();
        }
      });
    }, { threshold: [0.6] });
    footerObserver.observe(footerEl);
  }

  secretCloseBtn.addEventListener('click', () => {
    secretEnding.classList.remove('active', 'phase-wait', 'phase-final');
  });

});
