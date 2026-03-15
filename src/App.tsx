/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, RotateCcw, Play, Pause, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Volume2, VolumeX, Heart, Settings, X, Music } from 'lucide-react';

// Constants
const GRID_SIZE = 20;
const INITIAL_SNAKE = [
  { x: 10, y: 10 },
  { x: 10, y: 11 },
  { x: 10, y: 12 },
];
const INITIAL_DIRECTION = 'UP';
const SPEED = 150;

const THEMES = {
  classic: {
    name: 'Clássico',
    bg: '#FDFBF0',
    boardBg: '#FFFFFF',
    snake: ['#FF8B8B', '#4ECDC4', '#FFD93D', '#6C5CE7', '#A8E6CF'],
    food: '#FFD93D',
    accent: '#FF8B8B',
    tape: '#FFD93D',
    text: '#4A4A4A'
  },
  forest: {
    name: 'Floresta',
    bg: '#E8F5E9',
    boardBg: '#F1F8E9',
    snake: ['#9C27B0', '#4CAF50', '#CDDC39', '#FFEB3B', '#FF9800'],
    food: '#FF4081',
    accent: '#4CAF50',
    tape: '#CDDC39',
    text: '#2E7D32'
  },
  ocean: {
    name: 'Oceano',
    bg: '#E1F5FE',
    boardBg: '#E0F7FA',
    snake: ['#FF9800', '#03A9F4', '#00BCD4', '#009688', '#4CAF50'],
    food: '#FFFFFF',
    accent: '#03A9F4',
    tape: '#00BCD4',
    text: '#01579B'
  }
};

type Point = { x: number; y: number };
type FoodType = 'NORMAL' | 'GOLDEN' | 'SPEED' | 'GHOST' | 'SLOW' | 'WALLPASS';
type Food = Point & { type: FoodType };
type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type ThemeKey = keyof typeof THEMES;

type PowerUpType = 'speed' | 'ghost' | 'slow' | 'wallpass';

type Particle = {
  id: number;
  x: number;
  y: number;
  color: string;
};

type ControlSettings = {
  scale: number;
  bottomOffset: number;
  horizontalPosition: 'left' | 'center' | 'right';
};

const DEFAULT_CONTROL_SETTINGS: ControlSettings = {
  scale: 1,
  bottomOffset: 48,
  horizontalPosition: 'center'
};

export default function App() {
  const [snake, setSnake] = useState<Point[]>(INITIAL_SNAKE);
  const [food, setFood] = useState<Food>({ x: 5, y: 5, type: 'NORMAL' });
  const [direction, setDirection] = useState<Direction>(INITIAL_DIRECTION);
  const [isGameOver, setIsGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('snakeHighScore');
    return saved ? parseInt(saved, 10) : 0;
  });
  const [isPaused, setIsPaused] = useState(true);
  const [level, setLevel] = useState(1);
  const [isMuted, setIsMuted] = useState(() => {
    return localStorage.getItem('snakeMuted') === 'true';
  });
  const [isMusicMuted, setIsMusicMuted] = useState(() => {
    return localStorage.getItem('snakeMusicMuted') === 'true';
  });
  const [lives, setLives] = useState(3);
  const [themeKey, setThemeKey] = useState<ThemeKey>(() => {
    const saved = localStorage.getItem('snakeThemeKey');
    return (saved as ThemeKey) || 'classic';
  });
  const [isNewHighScore, setIsNewHighScore] = useState(false);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [showLifeLostFlash, setShowLifeLostFlash] = useState(false);
  const [showTutorial, setShowTutorial] = useState(() => {
    return localStorage.getItem('snakeTutorialShown') !== 'true';
  });
  const [tutorialStep, setTutorialStep] = useState(0);
  const [powerUps, setPowerUps] = useState<Record<PowerUpType, number>>({
    speed: 0,
    ghost: 0,
    slow: 0,
    wallpass: 0
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [customPalette, setCustomPalette] = useState<string[]>(() => {
    const saved = localStorage.getItem('snakeCustomPalette');
    return saved ? JSON.parse(saved) : THEMES.classic.snake;
  });
  const [useCustomPalette, setUseCustomPalette] = useState(() => {
    return localStorage.getItem('snakeUseCustomPalette') === 'true';
  });
  const [controlSettings, setControlSettings] = useState<ControlSettings>(() => {
    const saved = localStorage.getItem('snakeControlSettings');
    return saved ? JSON.parse(saved) : DEFAULT_CONTROL_SETTINGS;
  });
  
  const currentTheme = THEMES[themeKey];
  const snakeColors = useCustomPalette ? customPalette : currentTheme.snake;

  const getFoodColor = useCallback((type: FoodType) => {
    switch (type) {
      case 'GOLDEN': return '#FFD700';
      case 'SPEED': return '#FF4500';
      case 'GHOST': return '#9370DB';
      case 'SLOW': return '#1E90FF';
      case 'WALLPASS': return '#00FA9A';
      default: return currentTheme.food;
    }
  }, [currentTheme.food]);

  // Save settings
  useEffect(() => {
    localStorage.setItem('snakeControlSettings', JSON.stringify(controlSettings));
    localStorage.setItem('snakeCustomPalette', JSON.stringify(customPalette));
    localStorage.setItem('snakeUseCustomPalette', useCustomPalette.toString());
    localStorage.setItem('snakeMuted', isMuted.toString());
    localStorage.setItem('snakeMusicMuted', isMusicMuted.toString());
    localStorage.setItem('snakeThemeKey', themeKey);
  }, [controlSettings, customPalette, useCustomPalette, isMuted, isMusicMuted, themeKey]);
  
  const gameLoopRef = useRef<NodeJS.Timeout | null>(null);
  const foodMoveRef = useRef<NodeJS.Timeout | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const musicRef = useRef<HTMLAudioElement | null>(null);

  // Background Music Logic
  useEffect(() => {
    if (!musicRef.current) {
      musicRef.current = new Audio('https://cdn.pixabay.com/audio/2021/08/04/audio_bbd1314358.mp3');
      musicRef.current.loop = true;
      musicRef.current.volume = 0.2;
    }

    if (!isMusicMuted) {
      musicRef.current.play().catch(() => {
        // Autoplay might be blocked until user interaction
        const playOnInteract = () => {
          if (!isMusicMuted && musicRef.current) {
            musicRef.current.play();
          }
          window.removeEventListener('click', playOnInteract);
          window.removeEventListener('keydown', playOnInteract);
        };
        window.addEventListener('click', playOnInteract);
        window.addEventListener('keydown', playOnInteract);
      });
    } else {
      musicRef.current.pause();
    }

    return () => {
      if (musicRef.current) {
        musicRef.current.pause();
      }
    };
  }, [isMusicMuted]);

  // Sound Synthesis
  const playSFX = useCallback((type: 'eat' | 'gameOver' | 'pause' | 'lifeLost') => {
    if (isMuted) return;
    
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    
    const ctx = audioContextRef.current;
    if (ctx.state === 'suspended') ctx.resume();
    
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    const now = ctx.currentTime;
    
    switch (type) {
      case 'eat':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.exponentialRampToValueAtTime(800, now + 0.1);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      case 'gameOver':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.linearRampToValueAtTime(100, now + 0.5);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.5);
        osc.start(now);
        osc.stop(now + 0.5);
        break;
      case 'lifeLost':
        osc.type = 'square';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.linearRampToValueAtTime(50, now + 0.3);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
        break;
      case 'pause':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, now);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
    }
  }, [isMuted]);

  // Calculate level based on score
  useEffect(() => {
    const newLevel = Math.floor(score / 50) + 1;
    if (newLevel !== level) {
      setLevel(newLevel);
    }
  }, [score, level]);

  // Generate random food position
  const generateFood = useCallback((currentSnake: Point[]): Food => {
    let newPos: Point;
    while (true) {
      newPos = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      // Check if food is on snake
      const isOnSnake = currentSnake.some(segment => segment.x === newPos.x && segment.y === newPos.y);
      if (!isOnSnake) break;
    }

    const rand = Math.random();
    let type: FoodType = 'NORMAL';
    if (rand > 0.96) type = 'GOLDEN';
    else if (rand > 0.92) type = 'SPEED';
    else if (rand > 0.88) type = 'GHOST';
    else if (rand > 0.84) type = 'SLOW';
    else if (rand > 0.80) type = 'WALLPASS';

    return { ...newPos, type };
  }, []);

  // Moving food logic for higher levels
  useEffect(() => {
    if (isPaused || isGameOver || level < 2) {
      if (foodMoveRef.current) clearInterval(foodMoveRef.current);
      return;
    }

    // Food moves more frequently in higher levels
    // Level 2: 4s, Level 3: 3.5s, Level 4: 3s, ..., Level 8+: 1s
    const moveInterval = Math.max(1000, 4500 - (level * 500));
    
    foodMoveRef.current = setInterval(() => {
      setFood(prevFood => {
        // Try to move food to an adjacent cell
        const directions = [
          { x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 }
        ];
        const randomDir = directions[Math.floor(Math.random() * directions.length)];
        const nextFood = {
          x: Math.max(0, Math.min(GRID_SIZE - 1, prevFood.x + randomDir.x)),
          y: Math.max(0, Math.min(GRID_SIZE - 1, prevFood.y + randomDir.y))
        };
        
        // Don't move food onto the snake
        const isOnSnake = snake.some(segment => segment.x === nextFood.x && segment.y === nextFood.y);
        return isOnSnake ? prevFood : nextFood;
      });
    }, moveInterval);

    return () => {
      if (foodMoveRef.current) clearInterval(foodMoveRef.current);
    };
  }, [level, isPaused, isGameOver, snake]);

  const resetGame = () => {
    setSnake(INITIAL_SNAKE);
    setDirection(INITIAL_DIRECTION);
    setScore(0);
    setLevel(1);
    setLives(3);
    setIsGameOver(false);
    setIsPaused(false);
    setTutorialStep(0);
    setPowerUps({ speed: 0, ghost: 0, slow: 0, wallpass: 0 });
    setFood(generateFood(INITIAL_SNAKE));
  };

  const moveSnake = useCallback(() => {
    if (isGameOver || isPaused) return;

    const head = snake[0];
    const newHead = { ...head };

    switch (direction) {
      case 'UP': newHead.y -= 1; break;
      case 'DOWN': newHead.y += 1; break;
      case 'LEFT': newHead.x -= 1; break;
      case 'RIGHT': newHead.x += 1; break;
    }

    // Check collisions
    const isGhostActive = powerUps.ghost > Date.now();
    const isWallPassActive = powerUps.wallpass > Date.now();
    const selfCollision = snake.some(segment => segment.x === newHead.x && segment.y === newHead.y);

    // Handle Wall Pass (Wrap around)
    if (isWallPassActive) {
      if (newHead.x < 0) newHead.x = GRID_SIZE - 1;
      else if (newHead.x >= GRID_SIZE) newHead.x = 0;
      if (newHead.y < 0) newHead.y = GRID_SIZE - 1;
      else if (newHead.y >= GRID_SIZE) newHead.y = 0;
    }

    if (
      (!isWallPassActive && (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE)) ||
      (selfCollision && !isGhostActive)
    ) {
      if (lives > 1) {
        setLives(l => l - 1);
        setShowLifeLostFlash(true);
        setTimeout(() => setShowLifeLostFlash(false), 500);
        setSnake(INITIAL_SNAKE);
        setDirection(INITIAL_DIRECTION);
        setIsPaused(true);
        playSFX('lifeLost');
      } else {
        setLives(0);
        setIsGameOver(true);
        setIsPaused(true);
        playSFX('gameOver');
      }
      return;
    }

    const newSnake = [newHead, ...snake];

    // Check if food eaten
    if (newHead.x === food.x && newHead.y === food.y) {
      let scoreGain = 10;
      if (food.type === 'GOLDEN') scoreGain = 50;
      if (food.type === 'SPEED') {
        scoreGain = 20;
        setPowerUps(prev => ({ ...prev, speed: Date.now() + 5000 }));
      }
      if (food.type === 'GHOST') {
        scoreGain = 20;
        setPowerUps(prev => ({ ...prev, ghost: Date.now() + 8000 }));
      }
      if (food.type === 'SLOW') {
        scoreGain = 20;
        setPowerUps(prev => ({ ...prev, slow: Date.now() + 6000 }));
      }
      if (food.type === 'WALLPASS') {
        scoreGain = 20;
        setPowerUps(prev => ({ ...prev, wallpass: Date.now() + 10000 }));
      }

      setScore(s => s + scoreGain);
      setFood(generateFood(newSnake));
      playSFX('eat');
      
      // Add particles
      const newParticles = Array.from({ length: 8 }).map((_, idx) => ({
        id: Date.now() + idx,
        x: food.x,
        y: food.y,
        color: snakeColors[Math.floor(Math.random() * snakeColors.length)]
      }));
      setParticles(prev => [...prev, ...newParticles]);
      setTimeout(() => {
        setParticles(prev => prev.filter(p => !newParticles.find(np => np.id === p.id)));
      }, 1000);
    } else {
      newSnake.pop();
    }

    setSnake(newSnake);
  }, [snake, direction, food, isGameOver, isPaused, lives, generateFood, playSFX]);

  useEffect(() => {
    if (!isPaused && !isGameOver) {
      // Speed increases with level (interval decreases)
      // Level 1: 150ms, Level 2: 140ms, Level 3: 130ms, ..., Level 10+: 60ms
      const isSpeedActive = powerUps.speed > Date.now();
      const isSlowActive = powerUps.slow > Date.now();
      const baseSpeed = Math.max(60, SPEED - (level - 1) * 10);
      
      let currentSpeed = baseSpeed;
      if (isSpeedActive) currentSpeed = baseSpeed * 0.6;
      else if (isSlowActive) currentSpeed = baseSpeed * 1.6;
      
      gameLoopRef.current = setInterval(moveSnake, currentSpeed);
    } else {
      if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    }
    return () => {
      if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    };
  }, [moveSnake, isPaused, isGameOver, level]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showTutorial) {
        setShowTutorial(false);
        localStorage.setItem('snakeTutorialShown', 'true');
      }
      switch (e.key) {
        case 'ArrowUp': if (direction !== 'DOWN') setDirection('UP'); break;
        case 'ArrowDown': if (direction !== 'UP') setDirection('DOWN'); break;
        case 'ArrowLeft': if (direction !== 'RIGHT') setDirection('LEFT'); break;
        case 'ArrowRight': if (direction !== 'LEFT') setDirection('RIGHT'); break;
        case ' ': 
          setIsPaused(p => {
            const next = !p;
            playSFX('pause');
            return next;
          }); 
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [direction, playSFX]);

  useEffect(() => {
    if (score > highScore && score > 0) {
      if (!isNewHighScore) {
        setIsNewHighScore(true);
        setTimeout(() => setIsNewHighScore(false), 5000);
      }
      setHighScore(score);
    }
  }, [score, highScore, isNewHighScore]);

  useEffect(() => {
    localStorage.setItem('snakeHighScore', highScore.toString());
  }, [highScore]);

  return (
    <div 
      className="min-h-screen flex flex-col items-center justify-center p-4 font-sans relative overflow-hidden transition-colors duration-500"
      style={{ backgroundColor: currentTheme.bg, color: currentTheme.text }}
    >
      {/* Theme Selector */}
      <div className="absolute top-4 left-4 z-50 flex gap-2">
        {(Object.keys(THEMES) as ThemeKey[]).map((key) => (
          <button
            key={key}
            onClick={() => setThemeKey(key)}
            className={`w-8 h-8 rounded-full border-2 border-[#4A4A4A] shadow-[2px_2px_0px_0px_#4A4A4A] transition-transform hover:scale-110 active:scale-95 ${themeKey === key ? 'scale-110 border-black' : 'opacity-60'}`}
            style={{ backgroundColor: THEMES[key].accent }}
            title={THEMES[key].name}
          />
        ))}
      </div>

      {/* Mute & Settings Toggles */}
      <div className="absolute top-4 right-4 z-50 flex gap-2">
        <button 
          onClick={() => setIsSettingsOpen(true)}
          className="p-3 bg-white rounded-full border-2 border-[#4A4A4A] shadow-[4px_4px_0px_0px_#4A4A4A] hover:bg-[#FDFBF0] transition-colors"
          title="Configurações de Controle"
        >
          <Settings size={20} />
        </button>
        <button 
          onClick={() => setIsMusicMuted(!isMusicMuted)}
          className={`p-3 bg-white rounded-full border-2 border-[#4A4A4A] shadow-[4px_4px_0px_0px_#4A4A4A] hover:bg-[#FDFBF0] transition-colors ${!isMusicMuted ? 'text-emerald-500' : 'text-gray-400'}`}
          title={isMusicMuted ? "Ligar Música" : "Desligar Música"}
        >
          <Music size={20} className={!isMusicMuted ? "animate-pulse" : ""} />
        </button>
        <button 
          onClick={() => setIsMuted(!isMuted)}
          className="p-3 bg-white rounded-full border-2 border-[#4A4A4A] shadow-[4px_4px_0px_0px_#4A4A4A] hover:bg-[#FDFBF0] transition-colors"
          title={isMuted ? "Ligar Efeitos" : "Desligar Efeitos"}
        >
          {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
      </div>
      {/* Decorative Doodles */}
      <div className="absolute top-10 left-10 opacity-20 rotate-12 pointer-events-none">
        <svg width="100" height="100" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="50" cy="50" r="30" strokeDasharray="5 5" />
          <path d="M20 20L40 40M80 20L60 40" />
        </svg>
      </div>
      <div className="absolute bottom-10 right-10 opacity-20 -rotate-12 pointer-events-none">
        <svg width="120" height="120" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="20" y="20" width="60" height="60" rx="10" strokeDasharray="8 4" />
          <path d="M50 10V30M10 50H30" />
        </svg>
      </div>

      {/* Header with "Washi Tape" effect */}
      <motion.div 
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="mb-10 text-center relative"
      >
        <div 
          className="absolute -top-4 left-1/2 -translate-x-1/2 w-32 h-8 -rotate-2 z-0 opacity-40" 
          style={{ backgroundColor: currentTheme.tape }}
        />
        <h1 
          className="text-6xl font-black tracking-tight mb-4 drop-shadow-[2px_2px_0px_rgba(0,0,0,0.1)] relative z-10"
          style={{ color: currentTheme.accent }}
        >
          Aventura da Cobrinha
        </h1>
        
        <div className="flex gap-4 justify-center items-center">
          <div className="bg-white px-4 py-2 rounded-lg border-2 border-[#4A4A4A] shadow-[4px_4px_0px_0px_#4A4A4A] flex gap-1">
            {[...Array(3)].map((_, i) => (
              <Heart 
                key={i} 
                size={16} 
                className={i < lives ? "" : "text-[#A8A8A8]"} 
                style={{ fill: i < lives ? currentTheme.accent : 'none', color: i < lives ? currentTheme.accent : '#A8A8A8' }}
              />
            ))}
          </div>
          <div className="bg-white px-6 py-2 rounded-lg border-2 border-[#4A4A4A] shadow-[4px_4px_0px_0px_#4A4A4A] rotate-1">
            <span className="text-xs uppercase font-black text-[#A8A8A8] block">Nível</span>
            <span className="text-2xl font-black" style={{ color: currentTheme.tape }}>{level}</span>
          </div>
          <div className="bg-white px-6 py-2 rounded-lg border-2 border-[#4A4A4A] shadow-[4px_4px_0px_0px_#4A4A4A] -rotate-1">
            <span className="text-xs uppercase font-black text-[#A8A8A8] block">Pontos</span>
            <span className="text-2xl font-black" style={{ color: currentTheme.accent }}>{score}</span>
          </div>
          <motion.div 
            animate={isNewHighScore ? {
              scale: [1, 1.1, 1],
              boxShadow: [
                `0px 0px 0px 0px ${currentTheme.accent}`,
                `0px 0px 20px 5px ${currentTheme.accent}`,
                `0px 0px 0px 0px ${currentTheme.accent}`
              ]
            } : {}}
            transition={isNewHighScore ? {
              repeat: Infinity,
              duration: 1
            } : {}}
            className="bg-white px-6 py-2 rounded-lg border-2 border-[#4A4A4A] shadow-[4px_4px_0px_0px_#4A4A4A] rotate-2 relative overflow-visible"
          >
            {isNewHighScore && (
              <div className="absolute inset-0 pointer-events-none">
                {[...Array(10)].map((_, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                    animate={{ 
                      opacity: [0, 1, 0],
                      scale: [0, 1, 0.5],
                      x: (Math.random() - 0.5) * 100,
                      y: (Math.random() - 0.5) * 100 - 50,
                      rotate: Math.random() * 360
                    }}
                    transition={{
                      duration: 1.5,
                      repeat: Infinity,
                      delay: i * 0.1
                    }}
                    className="absolute left-1/2 top-1/2 w-2 h-2 rounded-sm"
                    style={{ backgroundColor: THEMES[themeKey].snake[i % THEMES[themeKey].snake.length] }}
                  />
                ))}
              </div>
            )}
            <span className="text-xs uppercase font-black text-[#A8A8A8] block">Recorde</span>
            <span className="text-2xl font-black" style={{ color: currentTheme.accent }}>{highScore}</span>
          </motion.div>
        </div>

        {/* Power-up Indicators */}
        <div className="flex gap-2 justify-center mt-4">
          <AnimatePresence>
            {powerUps.speed > Date.now() && (
              <motion.div
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                className="bg-orange-100 border-2 border-orange-400 px-3 py-1 rounded-full flex items-center gap-2 shadow-sm"
              >
                <span className="text-orange-600 text-xs font-black uppercase">Velocidade</span>
                <div className="w-12 h-1 bg-orange-200 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: "100%" }}
                    animate={{ width: "0%" }}
                    transition={{ duration: (powerUps.speed - Date.now()) / 1000, ease: "linear" }}
                    className="h-full bg-orange-500"
                  />
                </div>
              </motion.div>
            )}
            {powerUps.ghost > Date.now() && (
              <motion.div
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                className="bg-purple-100 border-2 border-purple-400 px-3 py-1 rounded-full flex items-center gap-2 shadow-sm"
              >
                <span className="text-purple-600 text-xs font-black uppercase">Fantasma</span>
                <div className="w-12 h-1 bg-purple-200 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: "100%" }}
                    animate={{ width: "0%" }}
                    transition={{ duration: (powerUps.ghost - Date.now()) / 1000, ease: "linear" }}
                    className="h-full bg-purple-500"
                  />
                </div>
              </motion.div>
            )}
            {powerUps.slow > Date.now() && (
              <motion.div
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                className="bg-blue-100 border-2 border-blue-400 px-3 py-1 rounded-full flex items-center gap-2 shadow-sm"
              >
                <span className="text-blue-600 text-xs font-black uppercase">Lento</span>
                <div className="w-12 h-1 bg-blue-200 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: "100%" }}
                    animate={{ width: "0%" }}
                    transition={{ duration: (powerUps.slow - Date.now()) / 1000, ease: "linear" }}
                    className="h-full bg-blue-500"
                  />
                </div>
              </motion.div>
            )}
            {powerUps.wallpass > Date.now() && (
              <motion.div
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                className="bg-emerald-100 border-2 border-emerald-400 px-3 py-1 rounded-full flex items-center gap-2 shadow-sm"
              >
                <span className="text-emerald-600 text-xs font-black uppercase">Paredes</span>
                <div className="w-12 h-1 bg-emerald-200 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: "100%" }}
                    animate={{ width: "0%" }}
                    transition={{ duration: (powerUps.wallpass - Date.now()) / 1000, ease: "linear" }}
                    className="h-full bg-emerald-500"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      {/* Game Board - "Notebook" Style */}
      <motion.div 
        className="relative group"
        animate={showLifeLostFlash ? {
          x: [0, -5, 5, -5, 5, 0],
          rotate: [0, -1, 1, -1, 1, 0]
        } : {}}
        transition={{ duration: 0.4 }}
      >
        <div 
          className="p-1 rounded-xl border-4 border-[#4A4A4A] shadow-[8px_8px_0px_0px_#4A4A4A] relative overflow-hidden transition-colors duration-500"
          style={{ 
            width: 'min(90vw, 440px)', 
            height: 'min(90vw, 440px)',
            display: 'grid',
            gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
            gridTemplateRows: `repeat(${GRID_SIZE}, 1fr)`,
            backgroundColor: currentTheme.boardBg,
            backgroundImage: `
              linear-gradient(to right, rgba(0,0,0,0.05) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(0,0,0,0.05) 1px, transparent 1px)
            `,
            backgroundSize: `${100 / GRID_SIZE}% ${100 / GRID_SIZE}%`
          }}
        >
          {/* Tutorial Overlay */}
          <AnimatePresence>
            {showTutorial && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-[2px]"
                onClick={() => {
                  setShowTutorial(false);
                  localStorage.setItem('snakeTutorialShown', 'true');
                }}
              >
                <motion.div
                  initial={{ scale: 0.8, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  className="bg-white p-6 rounded-2xl border-4 border-[#4A4A4A] shadow-[8px_8px_0px_0px_#4A4A4A] max-w-[80%] relative"
                >
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-8 h-8 bg-white border-t-4 border-l-4 border-[#4A4A4A] rotate-45" />
                  <div className="space-y-4 text-center">
                    <div className="text-4xl">👋</div>
                    <h3 className="font-black text-xl uppercase italic">Bem-vindo!</h3>
                    <p className="text-sm font-medium text-[#4A4A4A] leading-relaxed">
                      Use as <span className="font-bold text-black">setas</span> para se mover. 
                      Coma as <span className="font-bold text-black">estrelas</span> para crescer e ganhar pontos. 
                      Evite bater nas <span className="font-bold text-black">paredes</span> ou em <span className="font-bold text-black">si mesmo</span>!
                    </p>
                    <div className="pt-2">
                      <span className="text-[10px] uppercase font-black text-[#A8A8A8] animate-pulse">
                        Pressione qualquer tecla para começar
                      </span>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Life Lost Flash Overlay */}
          <AnimatePresence>
            {showLifeLostFlash && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.4, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="absolute inset-0 z-40 bg-red-500 pointer-events-none"
              />
            )}
          </AnimatePresence>

          {/* Food - "Star Sticker" */}
          <AnimatePresence mode="popLayout">
            <motion.div
              key={`food-${food.x}-${food.y}-${food.type}`}
              className="z-20 flex items-center justify-center"
              style={{
                gridColumn: food.x + 1,
                gridRow: food.y + 1,
              }}
              initial={{ scale: 0, opacity: 0, rotate: -180, filter: "blur(10px)" }}
              animate={{ 
                scale: [1, 1.15, 1],
                opacity: 1,
                rotate: 0,
                filter: "blur(0px)",
                boxShadow: [
                  `0 0 5px ${getFoodColor(food.type)}44`,
                  `0 0 15px ${getFoodColor(food.type)}88`,
                  `0 0 5px ${getFoodColor(food.type)}44`
                ]
              }}
              exit={{ 
                scale: 2.5, 
                opacity: 0, 
                filter: "blur(15px)",
                rotate: 90,
                transition: { duration: 0.4, ease: "easeOut" }
              }}
              transition={{ 
                initial: { duration: 0.5, type: "spring" },
                animate: {
                  scale: { repeat: Infinity, duration: 2, ease: "easeInOut" },
                  boxShadow: { repeat: Infinity, duration: 2, ease: "easeInOut" },
                  rotate: { duration: 0.5 }
                }
              }}
            >
              <div 
                className="w-full h-full rounded-full border-2 border-[#4A4A4A] shadow-[2px_2px_0px_0px_#4A4A4A] flex items-center justify-center transition-colors duration-300"
                style={{ 
                  backgroundColor: getFoodColor(food.type)
                }}
              >
                <span className="text-[10px]">
                  {food.type === 'GOLDEN' ? '💎' : 
                   food.type === 'SPEED' ? '⚡' : 
                   food.type === 'GHOST' ? '👻' : 
                   food.type === 'SLOW' ? '🐢' : 
                   food.type === 'WALLPASS' ? '🌀' : 
                   '⭐'}
                </span>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Eat Particles */}
          <AnimatePresence>
            {particles.map((particle) => (
              <motion.div
                key={particle.id}
                initial={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                animate={{ 
                  opacity: 0, 
                  scale: 0,
                  x: (Math.random() - 0.5) * 60,
                  y: (Math.random() - 0.5) * 60,
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
                className="z-30 absolute w-2 h-2 rounded-full border border-[#4A4A4A]"
                style={{
                  left: `${(particle.x / GRID_SIZE) * 100 + (50 / GRID_SIZE)}%`,
                  top: `${(particle.y / GRID_SIZE) * 100 + (50 / GRID_SIZE)}%`,
                  backgroundColor: particle.color,
                  transform: 'translate(-50%, -50%)'
                }}
              />
            ))}
          </AnimatePresence>

          {/* Snake - "Bead Chain" Style */}
          {snake.map((segment, i) => {
            const baseColor = i === 0 ? '#4A4A4A' : snakeColors[i % snakeColors.length];
            
            // Refined trail effect: 
            // Head (i=0) is always solid and full size.
            // Tail segments progressively fade and shrink for a smoother visual flow.
            const isGhostActive = powerUps.ghost > Date.now();
            const isWallPassActive = powerUps.wallpass > Date.now();
            const baseOpacity = i === 0 ? 1 : Math.max(0.3, 1 - (i / snake.length) * 0.7);
            let finalOpacity = isGhostActive && i > 0 ? baseOpacity * 0.4 : baseOpacity;
            if (isWallPassActive && i > 0) finalOpacity = Math.min(finalOpacity, baseOpacity * 0.8);
            
            const baseScale = (i === 0 ? 1 : Math.max(0.6, 1 - (i / snake.length) * 0.4)) * (showLifeLostFlash ? 0.5 : 1);
            
            // Generate random values for disintegration once per segment
            const randomX = (Math.random() - 0.5) * 400;
            const randomY = (Math.random() - 0.5) * 400 - 150; // Explosion with upward bias
            const randomRotate = Math.random() * 720 - 360;
            
            return (
              <motion.div
                key={`${i}-${segment.x}-${segment.y}`}
                className="z-10 flex items-center justify-center p-[1px]"
                initial={false}
                animate={isGameOver ? {
                  scale: [baseScale, baseScale * 1.4, 0],
                  opacity: [finalOpacity, 1, 0],
                  rotate: [0, randomRotate],
                  x: [0, randomX],
                  y: [0, randomY],
                } : { 
                  scale: baseScale,
                  opacity: finalOpacity,
                  x: 0,
                  y: 0,
                  rotate: 0
                }}
                transition={isGameOver ? {
                  duration: 1.2,
                  delay: i * 0.015, // Faster cascade
                  times: [0, 0.2, 1], // Pop quickly, then drift away
                  ease: "circOut"
                } : { 
                  type: 'spring', 
                  stiffness: 250, 
                  damping: 25,
                  mass: 0.8
                }}
                style={{
                  gridColumn: segment.x + 1,
                  gridRow: segment.y + 1,
                }}
              >
                <motion.div 
                  animate={isGameOver ? {
                    backgroundColor: ['#FF0000', '#FFFFFF', baseColor, '#FF0000'],
                    boxShadow: [
                      '0px 0px 0px rgba(255,0,0,0)',
                      '0px 0px 20px rgba(255,255,255,0.8)',
                      '0px 0px 0px rgba(255,0,0,0)'
                    ]
                  } : {
                    backgroundColor: baseColor,
                    boxShadow: '2px 2px 0px 0px rgba(0,0,0,0.1)'
                  }}
                  transition={isGameOver ? {
                    repeat: Infinity,
                    duration: 0.3
                  } : {}}
                  className={`w-full h-full rounded-full border-2 border-[#4A4A4A] flex items-center justify-center`}
                >
                  {i === 0 && (
                    <div className="flex gap-1 bg-white p-0.5 rounded-full">
                      <div className="w-1 h-1 bg-black rounded-full animate-bounce" />
                      <div className="w-1 h-1 bg-black rounded-full animate-bounce delay-75" />
                    </div>
                  )}
                </motion.div>
              </motion.div>
            );
          })}
        </div>
      </motion.div>

        {/* Overlays - "Paper Scrap" Style */}
        <AnimatePresence>
          {(isPaused || isGameOver) && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-30 flex items-center justify-center p-6"
            >
              <motion.div 
                initial={{ scale: 0.8, rotate: -5 }}
                animate={{ scale: 1, rotate: 0 }}
                className="bg-[#FFF9E6] p-10 rounded-lg border-4 border-[#4A4A4A] shadow-[12px_12px_0px_0px_#4A4A4A] text-center max-w-xs w-full relative"
              >
                {/* Tape decorations */}
                <div className="absolute -top-4 -left-4 w-16 h-6 bg-[#4ECDC4]/60 -rotate-45" />
                <div className="absolute -bottom-4 -right-4 w-16 h-6 bg-[#FF8B8B]/60 -rotate-45" />

                {isGameOver ? (
                  <>
                    <h2 className="text-4xl font-black text-[#4A4A4A] mb-4 uppercase tracking-tighter">Ops!</h2>
                    <div className="space-y-1 mb-8">
                      <p className="text-xl font-bold" style={{ color: currentTheme.accent }}>Nível {level}</p>
                      <p className="text-lg font-bold text-[#A8A8A8]">{score} pontos</p>
                    </div>
                    <button 
                      onClick={resetGame}
                      className="w-full text-white font-black py-4 px-6 rounded-xl border-4 border-[#4A4A4A] shadow-[4px_4px_0px_0px_#4A4A4A] active:shadow-none active:translate-x-[4px] active:translate-y-[4px] transition-all flex items-center justify-center gap-3 text-xl"
                      style={{ backgroundColor: currentTheme.accent }}
                    >
                      <RotateCcw className="w-6 h-6" />
                      TENTAR DE NOVO
                    </button>
                  </>
                ) : (
                  <>
                    <h2 className="text-4xl font-black text-[#4A4A4A] mb-6 uppercase tracking-tighter">Pausa!</h2>
                    <div className="mb-10 p-4 bg-white rounded-lg border-2 border-dashed border-[#4A4A4A]">
                      <p className="text-[#4A4A4A] font-bold text-sm">
                        {level >= 3 ? "A maçã está fugindo! 🍎💨" : "A maçã está esperando por você... 🍎"}
                      </p>
                    </div>
                    <button 
                      onClick={() => {
                        setIsPaused(false);
                        playSFX('pause');
                      }}
                      className="w-full text-white font-black py-4 px-6 rounded-xl border-4 border-[#4A4A4A] shadow-[4px_4px_0px_0px_#4A4A4A] active:shadow-none active:translate-x-[4px] active:translate-y-[4px] transition-all flex items-center justify-center gap-3 text-xl"
                      style={{ backgroundColor: currentTheme.accent }}
                    >
                      <Play className="w-8 h-8 fill-current" />
                      CONTINUAR
                    </button>
                  </>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Control Customization Modal */}
        <AnimatePresence>
          {isSettingsOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 flex items-center justify-center p-6 bg-black/20 backdrop-blur-sm"
            >
              <motion.div 
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                className="bg-white p-8 rounded-2xl border-4 border-[#4A4A4A] shadow-[12px_12px_0px_0px_#4A4A4A] max-w-sm w-full relative"
              >
                <button 
                  onClick={() => setIsSettingsOpen(false)}
                  className="absolute top-4 right-4 p-1 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <X size={24} />
                </button>

                <h3 className="text-2xl font-black text-[#4A4A4A] mb-6 uppercase tracking-tight">Ajustar Controles</h3>
                
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-bold text-[#4A4A4A] mb-2 uppercase tracking-wider">Tamanho: {Math.round(controlSettings.scale * 100)}%</label>
                    <input 
                      type="range" 
                      min="0.5" 
                      max="1.5" 
                      step="0.1"
                      value={controlSettings.scale}
                      onChange={(e) => setControlSettings(prev => ({ ...prev, scale: parseFloat(e.target.value) }))}
                      className="w-full accent-[#4A4A4A]"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-[#4A4A4A] mb-2 uppercase tracking-wider">Posição Vertical</label>
                    <input 
                      type="range" 
                      min="0" 
                      max="200" 
                      step="10"
                      value={controlSettings.bottomOffset}
                      onChange={(e) => setControlSettings(prev => ({ ...prev, bottomOffset: parseInt(e.target.value) }))}
                      className="w-full accent-[#4A4A4A]"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-[#4A4A4A] mb-2 uppercase tracking-wider">Alinhamento</label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['left', 'center', 'right'] as const).map((pos) => (
                        <button
                          key={pos}
                          onClick={() => setControlSettings(prev => ({ ...prev, horizontalPosition: pos }))}
                          className={`py-2 text-xs font-black rounded-lg border-2 border-[#4A4A4A] transition-all ${controlSettings.horizontalPosition === pos ? 'bg-[#4A4A4A] text-white' : 'bg-white text-[#4A4A4A]'}`}
                        >
                          {pos === 'left' ? 'ESQ' : pos === 'center' ? 'CENTRO' : 'DIR'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button 
                    onClick={() => setControlSettings(DEFAULT_CONTROL_SETTINGS)}
                    className="w-full py-3 mt-4 text-[#A8A8A8] font-bold text-xs uppercase tracking-widest hover:text-[#4A4A4A] transition-colors"
                  >
                    Resetar para o padrão
                  </button>

                  <div className="pt-6 border-t-2 border-dashed border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                      <label className="text-sm font-bold text-[#4A4A4A] uppercase tracking-wider">Cores da Cobra</label>
                      <button 
                        onClick={() => setUseCustomPalette(!useCustomPalette)}
                        className={`px-3 py-1 rounded-full text-[10px] font-black border-2 border-[#4A4A4A] transition-all ${useCustomPalette ? 'bg-emerald-400' : 'bg-gray-200'}`}
                      >
                        {useCustomPalette ? 'CUSTOM' : 'TEMA'}
                      </button>
                    </div>

                    {useCustomPalette && (
                      <>
                        <div className="flex justify-between gap-2">
                          {customPalette.map((color, idx) => (
                            <div key={idx} className="relative group">
                              <input 
                                type="color" 
                                value={color}
                                onChange={(e) => {
                                  const newPalette = [...customPalette];
                                  newPalette[idx] = e.target.value;
                                  setCustomPalette(newPalette);
                                }}
                                className="w-10 h-10 rounded-lg border-2 border-[#4A4A4A] cursor-pointer overflow-hidden"
                              />
                              <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-white rounded-full border border-[#4A4A4A] flex items-center justify-center text-[8px] font-bold">
                                {idx + 1}
                              </div>
                            </div>
                          ))}
                        </div>
                        <button 
                          onClick={() => setCustomPalette(currentTheme.snake)}
                          className="w-full mt-3 text-[9px] text-[#A8A8A8] font-black uppercase tracking-tighter hover:text-emerald-500 transition-colors"
                        >
                          Resetar para cores do tema
                        </button>
                      </>
                    )}
                    <p className="mt-2 text-[10px] text-[#A8A8A8] font-bold italic">
                      {useCustomPalette ? "Clique nos quadrados para mudar as cores!" : "Usando as cores do tema selecionado."}
                    </p>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Controls - "Button" Style */}
      <div 
        className={`mt-12 grid grid-cols-3 gap-4 md:hidden transition-all duration-300`}
        style={{
          transform: `scale(${controlSettings.scale})`,
          marginBottom: `${controlSettings.bottomOffset}px`,
          marginLeft: controlSettings.horizontalPosition === 'left' ? '20px' : controlSettings.horizontalPosition === 'right' ? 'auto' : 'auto',
          marginRight: controlSettings.horizontalPosition === 'right' ? '20px' : controlSettings.horizontalPosition === 'left' ? 'auto' : 'auto',
          transformOrigin: 'bottom center'
        }}
      >
        <div />
        <ControlButton icon={<ArrowUp />} onClick={() => direction !== 'DOWN' && setDirection('UP')} color={currentTheme.snake[2]} />
        <div />
        <ControlButton icon={<ArrowLeft />} onClick={() => direction !== 'RIGHT' && setDirection('LEFT')} color={currentTheme.snake[0]} />
        <ControlButton icon={isPaused ? <Play /> : <Pause />} onClick={() => {
          setIsPaused(p => !p);
          playSFX('pause');
        }} color={currentTheme.accent} />
        <ControlButton icon={<ArrowRight />} onClick={() => direction !== 'LEFT' && setDirection('RIGHT')} color={currentTheme.snake[3]} />
        <div />
        <ControlButton icon={<ArrowDown />} onClick={() => direction !== 'UP' && setDirection('DOWN')} color={currentTheme.snake[4]} />
        <div />
      </div>

      <div className="mt-10 flex items-center gap-4 opacity-40 grayscale hover:grayscale-0 transition-all cursor-default">
        <div className="h-px w-12 bg-[#4A4A4A]" />
        <p className="text-[#4A4A4A] font-black text-xs uppercase tracking-[0.3em]">
          Feito com carinho
        </p>
        <div className="h-px w-12 bg-[#4A4A4A]" />
      </div>

      <p className="mt-8 text-[#A8A8A8] font-bold text-sm uppercase tracking-widest hidden md:block">
        Use as setas do teclado para jogar
      </p>
    </div>
  );
}

function ControlButton({ icon, onClick, color }: { icon: React.ReactNode, onClick: () => void, color: string }) {
  return (
    <button 
      onClick={onClick}
      style={{ backgroundColor: color }}
      className="w-16 h-16 rounded-xl flex items-center justify-center text-white border-4 border-[#4A4A4A] shadow-[4px_4px_0px_0px_#4A4A4A] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all"
    >
      {React.cloneElement(icon as React.ReactElement, { size: 32, strokeWidth: 3 })}
    </button>
  );
}
