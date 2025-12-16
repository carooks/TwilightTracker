import { useEffect, useRef, useState } from 'react';
import { Application, Sprite, Graphics, Container, Texture, Assets, BlurFilter } from 'pixi.js';
import { CombatUnit } from '../types';

interface BattleCanvasProps {
  attackerFleet: CombatUnit[];
  defenderFleet: CombatUnit[];
  attackerColor: string;
  defenderColor: string;
  attackerRolls?: number[];
  defenderRolls?: number[];
  currentStep: string;
  attackerRetreating?: boolean;
  defenderRetreating?: boolean;
  combatType?: 'space' | 'ground';
}

interface ShipSprite {
  sprite: Sprite | Graphics;
  targetX: number;
  targetY: number;
  unit: CombatUnit;
  side: 'attacker' | 'defender';
  flashTimer: number;
}

export function BattleCanvas({
  attackerFleet,
  defenderFleet,
  attackerColor,
  defenderColor,
  attackerRolls = [],
  defenderRolls = [],
  currentStep,
  attackerRetreating = false,
  defenderRetreating = false,
  combatType = 'space',
}: BattleCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);
  const shipsRef = useRef<ShipSprite[]>([]);
  const starsContainerRef = useRef<Container | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoTextureRef = useRef<Texture | null>(null);
  const [isAppReady, setIsAppReady] = useState(false);
  
  // Initialize PixiJS application
  useEffect(() => {
    if (!containerRef.current) return;

    const app = new Application();
    appRef.current = app;

    let disposed = false;
    let cleanupDone = false;
    let video: HTMLVideoElement | null = null;

    const safeCleanup = () => {
      if (cleanupDone) return;
      cleanupDone = true;

      if (appRef.current === app) {
        appRef.current = null;
      }

      try {
        if (video) {
          try {
            video.pause();
          } catch {
            // ignore
          }
          video.removeAttribute('src');
          video.load();
        }
      } catch {
        // ignore
      }

      try {
        if (app.canvas?.parentNode) {
          app.canvas.parentNode.removeChild(app.canvas);
        }
      } catch {
        // ignore
      }

      try {
        if (app.stage) {
          app.stage.removeChildren();
        }
      } catch {
        // ignore
      }

      // In React StrictMode (dev), effects mount/unmount rapidly.
      // Pixi's ResizePlugin can throw if destroy() runs before init() completes.
      try {
        app.destroy(true);
      } catch (error) {
        console.warn('[BattleCanvasPixi] Pixi destroy failed, continuing:', error);
        try {
          // Best-effort cleanup
          (app as any).renderer?.destroy?.(true);
        } catch {
          // ignore
        }
      }
    };

    const initPromise = (async () => {
      await app.init({
        width: 1200,
        height: 600,
        backgroundColor: 0x050814,
        antialias: true,
      });

      if (disposed) return;

      setIsAppReady(true);

      containerRef.current?.appendChild(app.canvas);
      // Make canvas responsive: scale to container, keep 2:1 aspect.
      try {
        app.canvas.style.display = 'block';
        app.canvas.style.width = '100%';
        app.canvas.style.height = '100%';
      } catch {
        // ignore
      }

      // Try to load video background, fall back to starfield
      const createdVideo = document.createElement('video');
      video = createdVideo;
      videoRef.current = createdVideo;
      createdVideo.src = combatType === 'ground'
        ? '/Ground%20Combat%20background%20video%20for%20battle.mp4'
        : '/Space%20Combat%20Animated.mp4';
      createdVideo.loop = true;
      createdVideo.muted = true;
      createdVideo.playsInline = true;
      createdVideo.autoplay = true;

      createdVideo.onloadeddata = () => {
        if (disposed) return;
        if (appRef.current !== app) return;
        if (!app.stage) return;
        const videoTexture = Texture.from(createdVideo);
        videoTextureRef.current = videoTexture;
        const videoSprite = new Sprite(videoTexture);
        videoSprite.width = 1200;
        videoSprite.height = 600;
        videoSprite.alpha = 0.7; // Brighter background for readability
        app.stage.addChildAt(videoSprite, 0); // Add to back
        createdVideo.play();
      };

      createdVideo.onerror = () => {
        // Fallback to starfield if video doesn't load
        if (disposed) return;
        if (appRef.current !== app) return;
        if (!app.stage) return;
        console.log('Video background not found, using starfield');
        const starsContainer = new Container();
        starsContainerRef.current = starsContainer;
        app.stage.addChildAt(starsContainer, 0);

        // Create animated stars (3 layers for depth)
        for (let layer = 0; layer < 3; layer++) {
          const count = [100, 50, 30][layer];
          const alpha = [0.2, 0.4, 0.6][layer];
          const size = [1, 1.5, 2][layer];

          for (let i = 0; i < count; i++) {
            const star = new Graphics();
            star.circle(0, 0, size);
            star.fill({ color: 0xffffff, alpha });
            star.x = Math.random() * 1200;
            star.y = Math.random() * 600;
            starsContainer.addChild(star);
          }
        }

        // Animate stars
        app.ticker.add(() => {
          starsContainer.children.forEach((star, index) => {
            const layer = index < 100 ? 0 : index < 150 ? 1 : 2;
            const speed = [0.2, 0.5, 1.0][layer];
            
            star.x += speed;
            if (star.x > 1200) star.x = 0;
            
            // Twinkling effect for close stars
            if (layer === 2) {
              star.alpha = 0.4 + Math.sin(Date.now() * 0.003 + index) * 0.2;
            }
          });
        });
      };

      // Animate ships
      app.ticker.add(() => {
        shipsRef.current.forEach((ship) => {
          // Smooth movement
          const dx = ship.targetX - ship.sprite.x;
          const dy = ship.targetY - ship.sprite.y;
          ship.sprite.x += dx * 0.1;
          ship.sprite.y += dy * 0.1;

          const baseTint = interpolateColor(
            0xffffff,
            ship.side === 'attacker' ? hexToNumber(attackerColor) : hexToNumber(defenderColor),
            0.65
          );

          // Flash effect when hit
          if (ship.flashTimer > 0) {
            ship.flashTimer--;
            const flashIntensity = ship.flashTimer / 30;
            ship.sprite.tint = interpolateColor(0xffffff, baseTint, 1 - flashIntensity);
            ship.sprite.alpha = 0.8 + flashIntensity * 0.2;
          } else {
            ship.sprite.tint = baseTint;
            ship.sprite.alpha = 1;
          }
        });
      });
    })();

    return () => {
      disposed = true;
      void initPromise.finally(() => {
        safeCleanup();
      });
    };
  }, []);

  // Initialize ships
  useEffect(() => {
    if (!isAppReady) return;
    const app = appRef.current;
    if (!app) return;
    if (!app.stage) return;

    // Clear existing ships
    shipsRef.current.forEach(ship => ship.sprite.destroy());
    shipsRef.current = [];

    const leftZone = 300;
    const rightZone = 900;

    // Create attacker ships
    (async () => {
      for (let index = 0; index < attackerFleet.length; index++) {
        const unit = attackerFleet[index];
        const row = Math.floor(index / 3);
        const col = index % 3;
        const ship = await createShipSprite(unit, attackerColor);
        
        if (!app.stage) {
          ship.destroy();
          return;
        }
        
        ship.x = -100; // Start off-screen
        ship.y = 300;
        ship.rotation = 0;
        
        const targetX = leftZone + (col - 1) * 80;
        const targetY = 300 + (row - Math.floor(attackerFleet.length / 6)) * 80;
        
        app.stage.addChild(ship);
        shipsRef.current.push({
          sprite: ship,
          targetX,
          targetY,
          unit,
          side: 'attacker',
          flashTimer: 0,
        });
      }
    })();

    // Create defender ships
    (async () => {
      for (let index = 0; index < defenderFleet.length; index++) {
        const unit = defenderFleet[index];
        const row = Math.floor(index / 3);
        const col = index % 3;
        const ship = await createShipSprite(unit, defenderColor);
        
        if (!app.stage) {
          ship.destroy();
          return;
        }
        
        ship.x = 1300; // Start off-screen
        ship.y = 300;
        ship.rotation = Math.PI;
        
        const targetX = rightZone + (col - 1) * 80;
        const targetY = 300 + (row - Math.floor(defenderFleet.length / 6)) * 80;
        
        app.stage.addChild(ship);
        shipsRef.current.push({
          sprite: ship,
          targetX,
          targetY,
          unit,
          side: 'defender',
          flashTimer: 0,
        });
      }
    })();
  }, [isAppReady, attackerFleet.length, defenderFleet.length, attackerColor, defenderColor]);

  // Handle combat hits - IMPACT FLASH EFFECT
  useEffect(() => {
    if (currentStep === 'assign-hits' && (attackerRolls.length > 0 || defenderRolls.length > 0)) {
      const attackerHits = attackerRolls.filter((roll, idx) => {
        const unit = attackerFleet[idx];
        const threshold = unit?.combat ?? 7;
        return roll <= threshold;
      }).length;
      const defenderHits = defenderRolls.filter((roll, idx) => {
        const unit = defenderFleet[idx];
        const threshold = unit?.combat ?? 7;
        return roll <= threshold;
      }).length;

      // Flash defender ships when hit
      if (attackerHits > 0) {
        const defenderShips = shipsRef.current.filter(s => s.side === 'defender' && s.sprite.alpha > 0);
        for (let i = 0; i < Math.min(attackerHits, defenderShips.length); i++) {
          defenderShips[i].flashTimer = 30; // Flash for 30 frames
          createExplosion(defenderShips[i].sprite.x, defenderShips[i].sprite.y);
        }
      }

      // Flash attacker ships when hit
      if (defenderHits > 0) {
        const attackerShips = shipsRef.current.filter(s => s.side === 'attacker' && s.sprite.alpha > 0);
        for (let i = 0; i < Math.min(defenderHits, attackerShips.length); i++) {
          attackerShips[i].flashTimer = 30; // Flash for 30 frames
          createExplosion(attackerShips[i].sprite.x, attackerShips[i].sprite.y);
        }
      }
    }
  }, [currentStep, attackerRolls, defenderRolls]);

  // Retreat animation
  useEffect(() => {
    if (currentStep === 'retreat') {
      shipsRef.current.forEach(ship => {
        if ((ship.side === 'attacker' && attackerRetreating) || (ship.side === 'defender' && defenderRetreating)) {
          ship.targetX = ship.side === 'attacker' ? -200 : 1400;
        }
      });
    }
  }, [currentStep, attackerRetreating, defenderRetreating]);

  // Create ship sprite - uses actual PNG sprites
  async function createShipSprite(unit: CombatUnit, color: string): Promise<Sprite | Graphics> {
    // Map ship types to available sprite files
    const spriteMap: Record<string, string> = {
      'Fighter': 'Fighter',
      'Destroyer': 'Destroyer',
      'Cruiser': 'Destroyer', // Use Destroyer sprite for Cruisers
      'Carrier': 'Dreadnought', // Use Dreadnought sprite for Carriers
      'Dreadnought': 'Dreadnought',
      'Flagship': 'Flagship',
      'War Sun': 'War%20Sun',
      'PDS': 'PDS',
      'Infantry': 'Infantry',
      'Mech': 'Mech',
    };
    
    const shipType = spriteMap[unit.type] || 'Fighter';
    const size = getShipSize(unit.type);

    const url = `/${shipType}.png`;

    try {
      // Try to load the actual ship sprite
      const texture = await Assets.load(url);
      const sprite = new Sprite(texture);
      
      // Scale sprite to appropriate size
      const spriteSize = size * 3;
      sprite.width = spriteSize;
      sprite.height = spriteSize;
      sprite.anchor.set(0.5);
      
      // Apply a lighter tint so the sprite doesn't get too dark
      sprite.tint = interpolateColor(0xffffff, hexToNumber(color), 0.65);
      
      return sprite;
    } catch (error) {
      console.warn(`Failed to load sprite for ${unit.type} from ${url}, using fallback`, error);
      
      // Fallback to simple graphics if sprite doesn't load
      const ship = new Graphics();
      const colorNum = hexToNumber(color);

      ship.circle(0, 0, size);
      ship.fill({ color: colorNum, alpha: 0.8 });
      ship.circle(0, 0, size * 0.7);
      ship.fill({ color: 0xffffff, alpha: 0.3 });
      
      // Add engine glow
      ship.circle(-size * 1.2, 0, size * 0.4);
      ship.fill({ color: colorNum, alpha: 0.5 });

      const blurFilter = new BlurFilter();
      blurFilter.blur = 2;
      ship.filters = [blurFilter];

      return ship;
    }
  }

  // Create explosion particles
  function createExplosion(x: number, y: number) {
    const app = appRef.current;
    if (!app || !app.stage) return;

    const container = new Container();
    container.x = x;
    container.y = y;
    app.stage.addChild(container);

    // Create radial explosion particles
    for (let i = 0; i < 30; i++) {
      const particle = new Graphics();
      const angle = (Math.PI * 2 * i) / 30;
      const speed = 2 + Math.random() * 4;
      const size = 2 + Math.random() * 4;
      const colors = [0xff6b35, 0xffd700, 0xff4444];
      const color = colors[Math.floor(Math.random() * colors.length)];

      particle.circle(0, 0, size);
      particle.fill({ color, alpha: 1 });
      
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      let life = 60;

      container.addChild(particle);

      // Animate particle
      const tick = () => {
        particle.x += vx;
        particle.y += vy + 0.1; // Gravity
        particle.alpha = life / 60;
        life--;

        if (life <= 0) {
          try {
            app.ticker.remove(tick);
          } catch {
            // ignore
          }
          particle.destroy();
          if (container.children.length === 0) {
            container.destroy();
          }
        }
      };

      app.ticker.add(tick);
    }

    // Create sparks
    for (let i = 0; i < 15; i++) {
      const spark = new Graphics();
      spark.rect(0, 0, 2, 6);
      spark.fill({ color: 0xffff00, alpha: 1 });
      
      const vx = (Math.random() - 0.5) * 8;
      const vy = (Math.random() - 0.5) * 8;
      let life = 30;

      container.addChild(spark);

      const tick = () => {
        spark.x += vx;
        spark.y += vy;
        spark.alpha = life / 30;
        life--;

        if (life <= 0) {
          try {
            app.ticker.remove(tick);
          } catch {
            // ignore
          }
          spark.destroy();
        }
      };

      app.ticker.add(tick);
    }
  }

  function getShipSize(type: string): number {
    if (type === 'Fighter') return 10;
    if (type === 'Destroyer' || type === 'Cruiser') return 15;
    if (type === 'Carrier') return 18;
    if (type === 'Dreadnought' || type === 'Battleship') return 20;
    if (type === 'War Sun' || type === 'Flagship') return 25;
    if (type === 'PDS') return 12;
    if (type === 'Infantry') return 9;
    if (type === 'Mech') return 13;
    return 15;
  }

  function hexToNumber(hex: string): number {
    return parseInt(hex.replace('#', ''), 16);
  }

  function interpolateColor(color1: number, color2: number, factor: number): number {
    const r1 = (color1 >> 16) & 0xff;
    const g1 = (color1 >> 8) & 0xff;
    const b1 = color1 & 0xff;

    const r2 = (color2 >> 16) & 0xff;
    const g2 = (color2 >> 8) & 0xff;
    const b2 = color2 & 0xff;

    const r = Math.round(r1 + (r2 - r1) * factor);
    const g = Math.round(g1 + (g2 - g1) * factor);
    const b = Math.round(b1 + (b2 - b1) * factor);

    return (r << 16) | (g << 8) | b;
  }

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        aspectRatio: '2 / 1',
        maxWidth: '1200px',
        border: '2px solid #fbbf24',
        borderRadius: '8px',
        boxShadow: '0 0 20px rgba(251, 191, 36, 0.3)',
        overflow: 'hidden',
      }}
    />
  );
}
