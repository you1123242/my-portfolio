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

export default function Home() {
  const [isZeroGravity, setIsZeroGravity] = useState<boolean>(false);
  const [physics, setPhysics] = useState<Record<string, ScrollPhysicsState>>(createInitialStates);
  const physicsRef = useRef(physics);
  physicsRef.current = physics;

  const containerRef = useRef<HTMLDivElement>(null);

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

          <div className="flex flex-col gap-12 pb-32">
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
