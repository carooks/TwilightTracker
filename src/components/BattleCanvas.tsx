import { useEffect, useRef, useState } from 'react';
import { CombatUnit } from '../types';

// Ship sprite image cache
const shipImages: Record<string, HTMLImageElement> = {};
const imageLoadPromises: Record<string, Promise<void>> = {};

// Preload ship images
function loadShipImage(shipType: string): Promise<void> {
  const normalizedType = shipType.replace(' ', '%20'); // Handle "War Sun"
  
  if (shipType in imageLoadPromises) {
    return imageLoadPromises[shipType];
  }

  imageLoadPromises[shipType] = new Promise((resolve) => {
    const img = new Image();
    img.src = `/${normalizedType}.png`;
    img.onload = () => {
      shipImages[shipType] = img;
      resolve();
    };
    img.onerror = () => {
      console.warn(`Failed to load sprite for ${shipType}, will use fallback shape`);
      resolve();
    };
  });

  return imageLoadPromises[shipType];
}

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
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  type?: 'explosion' | 'laser' | 'shield' | 'spark';
  targetX?: number;
  targetY?: number;
}

interface ShipSprite {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  unit: CombatUnit;
  color: string;
  side: 'attacker' | 'defender';
  scale: number;
  rotation: number;
  destroying: boolean;
  alpha: number;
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
}: BattleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [ships, setShips] = useState<ShipSprite[]>([]);
  const animationFrameRef = useRef<number>();

  // Preload ship sprites on mount
  useEffect(() => {
    const shipTypes = ['Fighter', 'Destroyer', 'Cruiser', 'Carrier', 'Dreadnought', 'War Sun', 'Flagship', 'PDS'];
    Promise.all(shipTypes.map(type => loadShipImage(type)))
      .then(() => console.log('All ship sprites loaded'))
      .catch(err => console.warn('Some ship sprites failed to load:', err));
    
    // Note: If sprites have white backgrounds, you can:
    // 1. Run: python remove_backgrounds.py (in project root)
    // 2. Use online tool: remove.bg
    // 3. Use Photoshop/GIMP magic wand tool
    // 4. The canvas will add team colors regardless
  }, []);

  // Initialize ships when fleet changes
  useEffect(() => {
    const newShips: ShipSprite[] = [];
    const canvas = canvasRef.current;
    if (!canvas) return;

    const width = canvas.width;
    const height = canvas.height;
    const leftZone = width * 0.25;
    const rightZone = width * 0.75;

    // Create attacker ships
    attackerFleet.forEach((unit, index) => {
      const row = Math.floor(index / 3);
      const col = index % 3;
      newShips.push({
        x: -100, // Start off-screen
        y: height / 2,
        targetX: leftZone + (col - 1) * 60,
        targetY: height / 2 + (row - Math.floor(attackerFleet.length / 6)) * 60,
        unit,
        color: attackerColor,
        side: 'attacker',
        scale: 1,
        rotation: 0,
        destroying: false,
        alpha: 1,
      });
    });

    // Create defender ships
    defenderFleet.forEach((unit, index) => {
      const row = Math.floor(index / 3);
      const col = index % 3;
      newShips.push({
        x: width + 100, // Start off-screen
        y: height / 2,
        targetX: rightZone + (col - 1) * 60,
        targetY: height / 2 + (row - Math.floor(defenderFleet.length / 6)) * 60,
        unit,
        color: defenderColor,
        side: 'defender',
        scale: 1,
        rotation: Math.PI,
        destroying: false,
        alpha: 1,
      });
    });

    setShips(newShips);
  }, [attackerFleet.length, defenderFleet.length, attackerColor, defenderColor]);

  // Create explosion effect when hits occur
  useEffect(() => {
    if (currentStep === 'assign-hits' && (attackerRolls.length > 0 || defenderRolls.length > 0)) {
      const newParticles: Particle[] = [];
      const canvas = canvasRef.current;
      if (!canvas) return;

      const attackerHits = attackerRolls.filter(r => r <= 7).length;
      const defenderHits = defenderRolls.filter(r => r <= 7).length;

      // Create explosions for defender casualties
      if (attackerHits > 0) {
        const defenderShips = ships.filter(s => s.side === 'defender' && !s.destroying);
        for (let i = 0; i < Math.min(attackerHits, defenderShips.length); i++) {
          const ship = defenderShips[i];
          
          // Explosion particles
          for (let j = 0; j < 30; j++) {
            const angle = (Math.PI * 2 * j) / 30;
            const speed = 2 + Math.random() * 4;
            newParticles.push({
              x: ship.targetX,
              y: ship.targetY,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              life: 60,
              maxLife: 60,
              color: ['#ff6b35', '#ffd700', '#ff4444'][Math.floor(Math.random() * 3)],
              size: 2 + Math.random() * 4,
              type: 'explosion',
            });
          }
          
          // Sparks
          for (let j = 0; j < 15; j++) {
            newParticles.push({
              x: ship.targetX,
              y: ship.targetY,
              vx: (Math.random() - 0.5) * 8,
              vy: (Math.random() - 0.5) * 8,
              life: 30,
              maxLife: 30,
              color: '#ffff00',
              size: 1,
              type: 'spark',
            });
          }
        }
      }

      // Create explosions for attacker casualties
      if (defenderHits > 0) {
        const attackerShips = ships.filter(s => s.side === 'attacker' && !s.destroying);
        for (let i = 0; i < Math.min(defenderHits, attackerShips.length); i++) {
          const ship = attackerShips[i];
          
          // Explosion particles
          for (let j = 0; j < 30; j++) {
            const angle = (Math.PI * 2 * j) / 30;
            const speed = 2 + Math.random() * 4;
            newParticles.push({
              x: ship.targetX,
              y: ship.targetY,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              life: 60,
              maxLife: 60,
              color: ['#ff6b35', '#ffd700', '#ff4444'][Math.floor(Math.random() * 3)],
              size: 2 + Math.random() * 4,
              type: 'explosion',
            });
          }
          
          // Sparks
          for (let j = 0; j < 15; j++) {
            newParticles.push({
              x: ship.targetX,
              y: ship.targetY,
              vx: (Math.random() - 0.5) * 8,
              vy: (Math.random() - 0.5) * 8,
              life: 30,
              maxLife: 30,
              color: '#ffff00',
              size: 1,
              type: 'spark',
            });
          }
        }
      }

      setParticles(prev => [...prev, ...newParticles]);
    }
  }, [currentStep, attackerRolls, defenderRolls]);

  // Animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const animate = () => {
      // Clear canvas
      ctx.fillStyle = 'rgba(11, 16, 32, 0.3)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw animated starfield background with depth layers
      const time = Date.now() * 0.0001;
      
      // Layer 1: Distant stars (slow)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      for (let i = 0; i < 100; i++) {
        const x = ((i * 123 + time * 2) % canvas.width);
        const y = (i * 456) % canvas.height;
        ctx.fillRect(x, y, 1, 1);
      }
      
      // Layer 2: Medium stars
      ctx.fillStyle = 'rgba(200, 220, 255, 0.4)';
      for (let i = 0; i < 50; i++) {
        const x = ((i * 234 + time * 5) % canvas.width);
        const y = (i * 567) % canvas.height;
        ctx.fillRect(x, y, 1.5, 1.5);
      }
      
      // Layer 3: Close stars (fast twinkle)
      for (let i = 0; i < 30; i++) {
        const x = ((i * 345 + time * 10) % canvas.width);
        const y = (i * 678) % canvas.height;
        const twinkle = 0.3 + Math.sin(time * 20 + i) * 0.2;
        ctx.fillStyle = `rgba(255, 255, 255, ${twinkle})`;
        ctx.fillRect(x, y, 2, 2);
      }

      // Update and draw particles
      setParticles(prev => {
        const updated = prev
          .map(p => {
            const newP = {
              ...p,
              x: p.x + p.vx,
              y: p.y + p.vy,
              vy: p.type === 'laser' ? p.vy : p.vy + 0.1, // No gravity for lasers
              life: p.life - 1,
            };
            
            // Lasers move toward target
            if (p.type === 'laser' && p.targetX !== undefined && p.targetY !== undefined) {
              const dx = p.targetX - newP.x;
              const dy = p.targetY - newP.y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              if (dist < 10) newP.life = 0; // Hit target
            }
            
            return newP;
          })
          .filter(p => p.life > 0);

        // Draw particles
        updated.forEach(p => {
          const alpha = p.life / p.maxLife;
          
          if (p.type === 'laser') {
            // Draw laser beam
            ctx.strokeStyle = p.color;
            ctx.globalAlpha = alpha * 0.8;
            ctx.lineWidth = 2;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
          } else if (p.type === 'spark') {
            // Draw spark as line
            ctx.strokeStyle = p.color;
            ctx.globalAlpha = alpha;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.vx * 2, p.y - p.vy * 2);
            ctx.stroke();
          } else {
            // Draw explosion particle with glow
            ctx.fillStyle = p.color;
            ctx.globalAlpha = alpha;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = p.size * 2;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        });
        ctx.globalAlpha = 1;

        return updated;
      });

      // Update and draw ships
      setShips(prev => {
        return prev.map(ship => {
          let targetX = ship.targetX;
          let targetY = ship.targetY;
          let alpha = ship.alpha;

          // Retreat animation - ships fly off screen
          if (currentStep === 'retreat') {
            if ((ship.side === 'attacker' && attackerRetreating) || (ship.side === 'defender' && defenderRetreating)) {
              // Move towards off-screen
              targetX = ship.side === 'attacker' ? -200 : canvas.width + 200;
              targetY = ship.y; // Keep same vertical position
              alpha = Math.max(0, alpha - 0.02); // Fade out
            }
          }

          // Move towards target position
          const dx = targetX - ship.x;
          const dy = targetY - ship.y;
          const newShip = {
            ...ship,
            x: ship.x + dx * 0.1,
            y: ship.y + dy * 0.1,
            targetX,
            targetY,
            alpha,
          };

          // Draw ship
          ctx.save();
          ctx.translate(newShip.x, newShip.y);
          ctx.rotate(newShip.rotation);
          ctx.globalAlpha = newShip.alpha;

          // Try to use sprite image, fall back to shape if not loaded
          const sprite = shipImages[newShip.unit.type];
          const size = getShipSize(newShip.unit.type);

          if (sprite && sprite.complete) {
            // Draw sprite image with enhanced visual effects
            const spriteSize = size * 3.5; // Scale up sprites more for better visibility
            
            // Draw colored glow behind sprite
            if (!newShip.destroying) {
              ctx.shadowColor = newShip.color;
              ctx.shadowBlur = 20;
              ctx.shadowOffsetX = 0;
              ctx.shadowOffsetY = 0;
            }
            
            // Draw the sprite (PNG transparency will show through)
            ctx.drawImage(sprite, -spriteSize / 2, -spriteSize / 2, spriteSize, spriteSize);
            ctx.shadowBlur = 0;
            
            // Add team color tint overlay
            ctx.globalCompositeOperation = 'multiply';
            ctx.fillStyle = newShip.color;
            ctx.globalAlpha = 0.25 * newShip.alpha;
            ctx.fillRect(-spriteSize / 2, -spriteSize / 2, spriteSize, spriteSize);
            
            // Reset composite mode
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = newShip.alpha;
          } else {
            // Fallback to shape rendering
            ctx.fillStyle = newShip.color;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;

            if (newShip.unit.type === 'Fighter') {
              // Small triangle
              ctx.beginPath();
              ctx.moveTo(size, 0);
              ctx.lineTo(-size / 2, -size / 2);
              ctx.lineTo(-size / 2, size / 2);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else if (newShip.unit.type === 'War Sun') {
              // Large hexagon
              ctx.beginPath();
              for (let i = 0; i < 6; i++) {
                const angle = (Math.PI / 3) * i;
                const x = Math.cos(angle) * size;
                const y = Math.sin(angle) * size;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              }
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else if (newShip.unit.type.includes('Dreadnought') || newShip.unit.type.includes('Flagship')) {
              // Rectangle (capital ship)
              ctx.fillRect(-size / 2, -size * 0.6, size, size * 1.2);
              ctx.strokeRect(-size / 2, -size * 0.6, size, size * 1.2);
            } else if (newShip.unit.type === 'PDS') {
              // Circle
              ctx.beginPath();
              ctx.arc(0, 0, size * 0.8, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            } else {
              // Default diamond shape
              ctx.beginPath();
              ctx.moveTo(size, 0);
              ctx.lineTo(0, -size / 2);
              ctx.lineTo(-size, 0);
              ctx.lineTo(0, size / 2);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
          }

          // Draw engine glow
          if (!newShip.destroying) {
            const glowSize = size * 0.3;
            const gradient = ctx.createRadialGradient(-size * 1.2, 0, 0, -size * 1.2, 0, glowSize);
            gradient.addColorStop(0, `${newShip.color}88`);
            gradient.addColorStop(1, `${newShip.color}00`);
            ctx.fillStyle = gradient;
            ctx.fillRect(-size * 1.5, -glowSize / 2, glowSize * 2, glowSize);
          }

          ctx.restore();

          return newShip;
        });
      });

      // Draw laser beams during combat
      if (currentStep === 'roll-dice') {
        const attackerShips = ships.filter(s => s.side === 'attacker');
        const defenderShips = ships.filter(s => s.side === 'defender');
        const time = Date.now() * 0.01;
        
        // Randomly fire lasers between ships
        attackerShips.forEach((aShip, i) => {
          defenderShips.forEach((dShip, j) => {
            if (Math.sin(time + i * 1.5 + j * 2.3) > 0.7) {
              // Draw glowing laser beam
              const gradient = ctx.createLinearGradient(aShip.x, aShip.y, dShip.x, dShip.y);
              gradient.addColorStop(0, aShip.color);
              gradient.addColorStop(0.5, '#ffffff');
              gradient.addColorStop(1, dShip.color);
              
              ctx.strokeStyle = gradient;
              ctx.lineWidth = 2;
              ctx.shadowColor = '#ffffff';
              ctx.shadowBlur = 10;
              ctx.globalAlpha = 0.6;
              
              ctx.beginPath();
              ctx.moveTo(aShip.x, aShip.y);
              ctx.lineTo(dShip.x, dShip.y);
              ctx.stroke();
              
              ctx.shadowBlur = 0;
              ctx.globalAlpha = 1;
              
              // Add impact flash at defender
              ctx.fillStyle = '#ffff00';
              ctx.globalAlpha = 0.5;
              ctx.beginPath();
              ctx.arc(dShip.x, dShip.y, 5, 0, Math.PI * 2);
              ctx.fill();
              ctx.globalAlpha = 1;
            }
          });
        });
      }

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [ships, particles, currentStep]);

  const getShipSize = (type: string): number => {
    if (type === 'Fighter') return 8;
    if (type === 'Destroyer' || type === 'Cruiser') return 12;
    if (type === 'Carrier') return 14;
    if (type === 'Dreadnought' || type === 'Battleship') return 16;
    if (type === 'War Sun' || type === 'Flagship') return 20;
    if (type === 'PDS') return 10;
    return 12;
  };

  return (
    <canvas
      ref={canvasRef}
      width={1200}
      height={600}
      style={{
        width: '100%',
        maxWidth: '1200px',
        height: 'auto',
        border: '2px solid #fbbf24',
        borderRadius: '8px',
        background: 'radial-gradient(circle at 50% 50%, #0f1729, #050814)',
        boxShadow: '0 0 20px rgba(251, 191, 36, 0.3)',
      }}
    />
  );
}
