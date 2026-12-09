"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import ScrollCard, { ScrollPhysicsState } from '@/components/ScrollCard';

const PROJECTS = [
  {
    id: "calendar",
    title: "カレンダーアプリ",
    category: "JavaScript / HTML / CSS",
    desc: "直感的な操作で予定の登録・時間管理・一括コピー・URL共有までが行えるWebベースのカレンダーアプリケーション。",
    date: "2026.11",
    image: "/works/calendar-app.svg",
    alt: "予定の登録・一括コピー・URL共有ができるカレンダーアプリの画面"
  },
  {
    id: "tetris",
    title: "ブラウザテトリスゲーム",
    category: "JavaScript / Canvas",
    desc: "ホールド機能やドロップ予測、スコア計算機能を備えたWebベースのテトリスゲーム。",
    date: "2026.09",
    image: "/works/tetris-game.svg",
    alt: "HOLD・NEXT・スコア表示のあるブラウザテトリスゲームのプレイ画面"
  },
  {
    id: "portfolio",
    title: "ポートフォリオWebサイト",
    category: "Next.js / Tailwind CSS",
    desc: "Next.jsとCloudflare Pagesを活用した高速表示のポートフォリオサイト。",
    date: "2026.10",
    image: "/works/portfolio-site.svg",
    alt: "巻物風UIのポートフォリオサイトのトップ画面"
  }
];

const createInitialStates = (): Record<string, ScrollPhysicsState> => {
  const initial: Record<string, ScrollPhysicsState> = {};
  PROJECTS.forEach((p) => {
    initial[p.id] = {
      id: p.id,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      height: 300,
      rotation: 0,
      vRot: 0,
      isDragging: false,
    };
  });
  return initial;
};

interface PropState {
  id: string;
  emoji: string;
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  vRot: number;
  size: number;
  isDragging: boolean;
}

// 無重力モードで遊べる小物たち
const PROP_DEFS = [
  { id: "fan", emoji: "🪭", label: "扇子", side: "left", y: 40, size: 56 },
  { id: "tea", emoji: "🍵", label: "湯呑み", side: "right", y: 240, size: 52 },
  { id: "brush", emoji: "🖌️", label: "筆", side: "left", y: 440, size: 52 },
  { id: "lantern", emoji: "🏮", label: "提灯", side: "right", y: 640, size: 58 },
  { id: "sakura", emoji: "🌸", label: "桜", side: "left", y: 840, size: 50 },
  { id: "bell", emoji: "🎐", label: "風鈴", side: "right", y: 1040, size: 54 },
] as const;

export default function Home() {
  const [isZeroGravity, setIsZeroGravity] = useState<boolean>(false);
  const [physics, setPhysics] = useState<Record<string, ScrollPhysicsState>>(createInitialStates);
  const physicsRef = useRef(physics);
  physicsRef.current = physics;

  const containerRef = useRef<HTMLDivElement>(null);

  const [props, setProps] = useState<PropState[]>([]);
  const propsInitialized = useRef(false);
  const propDrag = useRef<{
    id: string;
    startX: number;
    startY: number;
    propX: number;
    propY: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    samples: { x: number; y: number; t: number }[];
  } | null>(null);

  const handleUpdateState = useCallback(
    (id: string, updater: (prev: ScrollPhysicsState) => ScrollPhysicsState) => {
      setPhysics((prev) => ({
        ...prev,
        [id]: updater(prev[id]),
      }));
    },
    []
  );

  // 無重力モードのON/OFF切り替え
  const handleToggleZeroGravity = () => {
    setIsZeroGravity((prev) => {
      const nextMode = !prev;
      if (!nextMode) {
        // 通常モードに戻すときは位置と速度をリセットして綺麗に整列
        setPhysics((curr) => {
          const resetState: Record<string, ScrollPhysicsState> = {};
          PROJECTS.forEach((p) => {
            resetState[p.id] = {
              ...curr[p.id],
              x: 0,
              y: 0,
              vx: 0,
              vy: 0,
              rotation: 0,
              vRot: 0,
              isDragging: false,
            };
          });
          return resetState;
        });
      } else {
        // 無重力モードを再開しても勝手には動かない（ドラッグと慣性でのみ動く）
        setPhysics((curr) => {
          const floatState: Record<string, ScrollPhysicsState> = {};
          PROJECTS.forEach((p, idx) => {
            floatState[p.id] = {
              ...curr[p.id],
              vx: (idx % 2 === 0 ? 1 : -1) * 0.25,
              vy: (idx === 1 ? -1 : 1) * 0.2,
              vRot: 0,
            };
          });
          return floatState;
        });
      }
      return nextMode;
    });
  };

  // 60fps 物理演算ループ（無重力モードがONのときのみ実行）
  useEffect(() => {
    if (!isZeroGravity) return;

    let animationFrameId: number;

    const updatePhysics = () => {
      setPhysics((prev) => {
      const current = { ...prev };
      const ids = PROJECTS.map((p) => p.id);
      const containerWidth = containerRef.current?.clientWidth || 800;

      // 1. 慣性移動と減衰・回転の更新
      ids.forEach((id) => {
        const item = { ...current[id] };
        if (!item.isDragging) {
          item.x += item.vx;
          item.y += item.vy;
          item.rotation += item.vRot;

          // 摩擦で慣性は徐々に弱まり、やがて完全に止まる
          item.vx *= 0.98;
          item.vy *= 0.98;
          if (Math.hypot(item.vx, item.vy) < 0.05) {
            item.vx = 0;
            item.vy = 0;
          }
          item.vRot *= 0.98;
          item.vRot -= item.rotation * 0.0015;
          if (Math.abs(item.vRot) < 0.001 && Math.abs(item.rotation) < 0.01) {
            item.vRot = 0;
            item.rotation = 0;
          }

          // 壁では位置を戻さず、速度だけ跳ね返す（ドラッグで壁の外まで
          // 持っていって離しても、瞬間移動せず慣性のまま跳ね返る）
          const maxOffsetX = Math.max(40, (window.innerWidth - containerWidth) / 2 + 20);
          if (item.x < -maxOffsetX && item.vx < 0) {
            item.vx = Math.abs(item.vx) * 0.85;
          } else if (item.x > maxOffsetX && item.vx > 0) {
            item.vx = -Math.abs(item.vx) * 0.85;
          }

          if (item.y < -120 && item.vy < 0) {
            item.vy = Math.abs(item.vy) * 0.85;
          } else if (item.y > 260 && item.vy > 0) {
            item.vy = -Math.abs(item.vy) * 0.85;
          }
        }
        current[id] = item;
      });

      // 2. 巻物同士の衝突判定
      const basePositionsY: Record<string, number> = {};
      let accY = 0;
      ids.forEach((id) => {
        basePositionsY[id] = accY;
        accY += current[id].height + 40 + 48;
      });

      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const a = { ...current[ids[i]] };
          const b = { ...current[ids[j]] };

          const w = containerWidth;
          const hA = a.height + 40;
          const hB = b.height + 40;

          const centerAx = a.x + w / 2;
          const centerAy = basePositionsY[a.id] + a.y + hA / 2;
          const centerBx = b.x + w / 2;
          const centerBy = basePositionsY[b.id] + b.y + hB / 2;

          const dx = centerBx - centerAx;
          const dy = centerBy - centerAy;
          const overlapX = w - Math.abs(dx);
          const overlapY = (hA + hB) / 2 - Math.abs(dy);

          if (overlapX > 0 && overlapY > 0) {
            const restitution = 0.85;
            // ドラッグ中のカードは押し戻されず、相手をその分だけ押し出す
            const aShare = a.isDragging ? 0 : b.isDragging ? 1 : 0.5;
            const bShare = b.isDragging ? 0 : a.isDragging ? 1 : 0.5;

            if (overlapX < overlapY) {
              const sign = dx >= 0 ? 1 : -1;
              a.x -= sign * overlapX * aShare;
              b.x += sign * overlapX * bShare;

              const tempVx = a.vx;
              if (!a.isDragging) {
                a.vx = b.isDragging ? b.vx * restitution : b.vx * restitution;
              }
              if (!b.isDragging) {
                b.vx = a.isDragging ? tempVx : tempVx * restitution;
              }
            } else {
              const sign = dy >= 0 ? 1 : -1;
              a.y -= sign * overlapY * aShare;
              b.y += sign * overlapY * bShare;

              const tempVy = a.vy;
              if (!a.isDragging) {
                a.vy = b.isDragging ? b.vy : b.vy * restitution;
              }
              if (!b.isDragging) {
                b.vy = a.isDragging ? tempVy : tempVy * restitution;
              }

              if (!a.isDragging && !b.isDragging) {
                a.vRot += (Math.random() - 0.5) * 0.4;
                b.vRot += (Math.random() - 0.5) * 0.4;
              } else if (a.isDragging && !b.isDragging) {
                b.vRot += a.vx * 0.01;
              } else if (b.isDragging && !a.isDragging) {
                a.vRot += b.vx * 0.01;
              }
            }

            current[ids[i]] = a;
            current[ids[j]] = b;
          }
        }
      }

      return current;
      });
      animationFrameId = requestAnimationFrame(updatePhysics);
    };

    animationFrameId = requestAnimationFrame(updatePhysics);
    return () => cancelAnimationFrame(animationFrameId);
  }, [isZeroGravity]);

  // 小物をカードの周りに配置する（無重力モードONのときだけ表示）
  useEffect(() => {
    if (!isZeroGravity) return;
    if (!propsInitialized.current) {
      propsInitialized.current = true;
      const width = containerRef.current?.clientWidth || 800;
      const wide = width > 640;
      setProps(
        PROP_DEFS.map((def) => ({
          id: def.id,
          emoji: def.emoji,
          label: def.label,
          x: def.side === "left" ? (wide ? -84 : 4) : wide ? width + 28 : width - def.size - 4,
          y: def.y,
          vx: 0,
          vy: 0,
          rotation: 0,
          vRot: 0,
          size: def.size,
          isDragging: false,
        }))
      );
    } else {
      // 再度ONにしたときは勝手に動かないよう速度だけ止める
      setProps((prev) => prev.map((prop) => ({ ...prop, vx: 0, vy: 0, vRot: 0 })));
    }
  }, [isZeroGravity]);

  const handlePropPointerDown = (e: React.PointerEvent, prop: PropState) => {
    e.stopPropagation();
    e.preventDefault();
    const now = performance.now();
    propDrag.current = {
      id: prop.id,
      startX: e.clientX,
      startY: e.clientY,
      propX: prop.x,
      propY: prop.y,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: now,
      samples: [{ x: e.clientX, y: e.clientY, t: now }],
    };
    setProps((prev) =>
      prev.map((p) => (p.id === prop.id ? { ...p, isDragging: true, vx: 0, vy: 0, vRot: 0 } : p))
    );
  };

  // 小物のドラッグ（離したときは慣性が残る）
  useEffect(() => {
    if (!isZeroGravity) return;

    const handleMove = (e: PointerEvent) => {
      const drag = propDrag.current;
      if (!drag) return;
      const now = performance.now();
      const dt = Math.max(1, now - drag.lastTime);
      const vx = Math.max(-25, Math.min(25, ((e.clientX - drag.lastX) / dt) * 16 * 0.85));
      const vy = Math.max(-25, Math.min(25, ((e.clientY - drag.lastY) / dt) * 16 * 0.85));
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.lastTime = now;
      drag.samples.push({ x: e.clientX, y: e.clientY, t: now });
      drag.samples = drag.samples.filter((sample) => now - sample.t <= 150);
      setProps((prev) =>
        prev.map((p) =>
          p.id === drag.id
            ? {
                ...p,
                x: drag.propX + (e.clientX - drag.startX),
                y: drag.propY + (e.clientY - drag.startY),
                vx,
                vy,
              }
            : p
        )
      );
    };

    const handleUp = (e: PointerEvent) => {
      const drag = propDrag.current;
      if (!drag) return;
      const now = performance.now();
      // 直近約90msの移動から離した瞬間の速度を求める（弾きの慣性）
      const sample =
        drag.samples.find((s) => now - s.t <= 120) ?? drag.samples[drag.samples.length - 1];
      const dt = Math.max(1, now - sample.t);
      const stopped = now - drag.lastTime > 150;
      const vx = stopped
        ? 0
        : Math.max(-25, Math.min(25, ((e.clientX - sample.x) / dt) * 16 * 0.85));
      const vy = stopped
        ? 0
        : Math.max(-25, Math.min(25, ((e.clientY - sample.y) / dt) * 16 * 0.85));
      propDrag.current = null;
      setProps((prev) =>
        prev.map((p) =>
          p.id === drag.id
            ? { ...p, isDragging: false, vx, vy, vRot: vx * 0.04 }
            : p
        )
      );
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [isZeroGravity]);

  // 小物の物理演算（慣性・摩擦・壁とカードと小物同士の衝突）
  useEffect(() => {
    if (!isZeroGravity) return;

    let animationFrameId: number;

    const updateProps = () => {
      setProps((prev) => {
        if (prev.length === 0) return prev;
        const width = containerRef.current?.clientWidth || 800;
        const cards = PROJECTS.map((project, idx) => {
          const state = physicsRef.current[project.id];
          const baseY = PROJECTS.slice(0, idx).reduce(
            (acc, q) => acc + physicsRef.current[q.id].height + 40 + 48,
            0
          );
          return {
            x: state.x,
            y: baseY + state.y,
            w: width,
            h: state.height + 40,
            vx: state.vx,
            vy: state.vy,
          };
        });
        const listHeight = cards.reduce((acc, c) => Math.max(acc, c.y + c.h), 0);

        const next = prev.map((prop) => ({ ...prop }));

        next.forEach((prop) => {
          if (prop.isDragging) return;
          prop.x += prop.vx;
          prop.y += prop.vy;
          prop.rotation += prop.vRot;
          prop.vx *= 0.98;
          prop.vy *= 0.98;
          prop.vRot *= 0.98;
          if (Math.hypot(prop.vx, prop.vy) < 0.05) {
            prop.vx = 0;
            prop.vy = 0;
          }
          if (Math.abs(prop.vRot) < 0.001) prop.vRot = 0;

          // 壁で跳ね返る
          if (prop.x < -100 && prop.vx < 0) prop.vx = Math.abs(prop.vx) * 0.85;
          if (prop.x > width + 44 && prop.vx > 0) prop.vx = -Math.abs(prop.vx) * 0.85;
          if (prop.y < -80 && prop.vy < 0) prop.vy = Math.abs(prop.vy) * 0.85;
          if (prop.y > listHeight + 40 && prop.vy > 0) prop.vy = -Math.abs(prop.vy) * 0.85;

          // カードにぶつかると押し出されて跳ね返る（カードの速度も伝わる）
          const r = prop.size / 2;
          const cx = prop.x + r;
          const cy = prop.y + r;
          cards.forEach((card) => {
            const closestX = Math.max(card.x, Math.min(cx, card.x + card.w));
            const closestY = Math.max(card.y, Math.min(cy, card.y + card.h));
            const dx = cx - closestX;
            const dy = cy - closestY;
            const distSq = dx * dx + dy * dy;
            if (distSq < r * r && distSq > 0.01) {
              const dist = Math.sqrt(distSq);
              const nx = dx / dist;
              const ny = dy / dist;
              prop.x += nx * (r - dist);
              prop.y += ny * (r - dist);
              const relVn = (prop.vx - card.vx) * nx + (prop.vy - card.vy) * ny;
              if (relVn < 0) {
                prop.vx -= 1.85 * relVn * nx;
                prop.vy -= 1.85 * relVn * ny;
                prop.vRot += (Math.random() - 0.5) * 0.6;
              }
            }
          });
        });

        // 小物同士の衝突
        for (let i = 0; i < next.length; i++) {
          for (let j = i + 1; j < next.length; j++) {
            const a = next[i];
            const b = next[j];
            const ra = a.size / 2;
            const rb = b.size / 2;
            const dx = b.x + rb - (a.x + ra);
            const dy = b.y + rb - (a.y + ra);
            const dist = Math.hypot(dx, dy);
            const minDist = ra + rb;
            if (dist > 0.01 && dist < minDist) {
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = minDist - dist;
              const aShare = a.isDragging ? 0 : b.isDragging ? 1 : 0.5;
              const bShare = b.isDragging ? 0 : a.isDragging ? 1 : 0.5;
              a.x -= nx * overlap * aShare;
              a.y -= ny * overlap * aShare;
              b.x += nx * overlap * bShare;
              b.y += ny * overlap * bShare;
              const relVn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (relVn < 0) {
                const impulse = -relVn * 0.925;
                if (!a.isDragging) {
                  a.vx -= impulse * nx * (b.isDragging ? 2 : 1);
                  a.vy -= impulse * ny * (b.isDragging ? 2 : 1);
                }
                if (!b.isDragging) {
                  b.vx += impulse * nx * (a.isDragging ? 2 : 1);
                  b.vy += impulse * ny * (a.isDragging ? 2 : 1);
                }
              }
            }
          }
        }

        return next;
      });
      animationFrameId = requestAnimationFrame(updateProps);
    };

    animationFrameId = requestAnimationFrame(updateProps);
    return () => cancelAnimationFrame(animationFrameId);
  }, [isZeroGravity]);

  return (
    <main className="min-h-screen bg-amber-50/40 py-16 px-4 sm:px-8 overflow-x-clip">
      <div ref={containerRef} className="max-w-4xl mx-auto">
        <header className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-widest text-stone-800 mb-3">
            ようたのポートフォリオ
          </h1>
          <p className="text-stone-600 font-medium mb-5">滋賀大学 データサイエンス学部</p>

          {/* 無重力モード 切り替えコントロール */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={handleToggleZeroGravity}
              className={`text-xs px-4 py-2 rounded-full font-bold transition-all cursor-pointer shadow-sm flex items-center gap-1.5 ${
                isZeroGravity
                  ? "bg-indigo-600 text-white hover:bg-indigo-700"
                  : "bg-stone-200 text-stone-800 hover:bg-stone-300"
              }`}
            >
              <span>{isZeroGravity ? "🚀 無重力モード: ON" : "📌 通常モード（整列）"}</span>
            </button>

            <p className="text-xs text-amber-900/80 bg-amber-100/80 px-4 py-2 rounded-full font-medium">
              {isZeroGravity
                ? "💡 軸をドラッグで伸縮 ／ 紙を弾いて無重力衝突"
                : "💡 軸をドラッグで伸縮 ／ クリックで詳細へ移動"}
            </p>
          </div>
        </header>

        <section>
          <h2 className="text-2xl font-bold text-stone-800 mb-10 border-b-2 border-amber-800/30 pb-2 inline-block">
            制作実績一覧
          </h2>

          <div className="relative flex flex-col gap-12 pb-32">
            {isZeroGravity &&
              props.map((prop) => (
                <div
                  key={prop.id}
                  title={`${prop.label}（ドラッグで動かせるよ）`}
                  onPointerDown={(e) => handlePropPointerDown(e, prop)}
                  style={{
                    transform: `translate(${prop.x}px, ${prop.y}px) rotate(${prop.rotation}deg)`,
                    width: prop.size,
                    height: prop.size,
                    fontSize: prop.size * 0.82,
                    zIndex: prop.isDragging ? 50 : 30,
                  }}
                  className={`absolute left-0 top-0 flex items-center justify-center select-none touch-none will-change-transform drop-shadow-md ${
                    prop.isDragging ? "cursor-grabbing" : "cursor-grab"
                  }`}
                >
                  {prop.emoji}
                </div>
              ))}
            {PROJECTS.map((project) => (
              <ScrollCard
                key={project.id}
                id={project.id}
                state={physics[project.id]}
                isZeroGravity={isZeroGravity}
                onUpdateState={handleUpdateState}
              >
                <Link
                  href={`/works/${project.id}`}
                  className="group flex flex-col sm:flex-row gap-5"
                  draggable={false}
                >
                  <div className="relative w-full sm:w-72 shrink-0 aspect-[8/5] overflow-hidden rounded-md border border-amber-900/20">
                    <Image
                      src={project.image}
                      alt={project.alt}
                      fill
                      sizes="(max-width: 640px) 100vw, 288px"
                      className="object-cover"
                      draggable={false}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-bold text-amber-900 bg-amber-100 px-3 py-1 rounded-full w-fit">
                      {project.category}
                    </span>
                    <span className="text-sm text-stone-500 font-mono">
                      {project.date}
                    </span>
                  </div>

                  <h3 className="text-2xl font-bold text-stone-800 mb-2 group-hover:text-amber-900 transition-colors flex items-center justify-between">
                    <span>{project.title}</span>
                    <span className="text-stone-400 text-lg group-hover:translate-x-1 transition-transform">詳細を見る →</span>
                  </h3>
                  <p className="text-stone-700 leading-relaxed">
                    {project.desc}
                  </p>
                  </div>
                </Link>
              </ScrollCard>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
