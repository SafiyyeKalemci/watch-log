"use client";

import { geoCentroid, geoDistance, geoGraticule10, geoOrthographic, geoPath, type GeoPermissibleObjects } from "d3-geo";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { PlaceTitle } from "@/lib/places";
import { Poster } from "./poster";

export type GlobeCountry = {
  /** ISO 3166-1 numeric, as the world map knows it ("410") */
  numeric: string | null;
  name: string;
  count: number;
  color: string;
  titles: PlaceTitle[];
};

const SIZE = 300;
const R = 140;
const C = SIZE / 2;
const MAX_ZOOM = 6;
const LAND = "#EAE2D4";
const INK = "#3E3A4F";
const SVG_NS = "http://www.w3.org/2000/svg";

type Placed = GlobeCountry & { center: [number, number] | null };

/**
 * A slowly turning globe: my countries colored, a count on each, drag to turn,
 * +/− (or pinch, or Ctrl + wheel) to zoom; a count on the globe or a country in
 * the list flies there and shows the titles I watched from it.
 * Drawn as flat SVG in the notebook's colors; the map only loads on this page.
 */
export function PlacesGlobe({ countries }: { countries: GlobeCountry[] }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const api = useRef<{
    flyTo: (c: Placed) => void;
    zoomBy: (f: number) => void;
    reset: () => void;
    highlight: (name: string | null) => void;
  } | null>(null);
  const [placed, setPlaced] = useState<Placed[]>(countries.map((c) => ({ ...c, center: null })));
  const [status, setStatus] = useState("Harita yükleniyor…");
  const [selected, setSelected] = useState<string | null>(null);
  // The effect below draws outside React; it reaches the latest click handler through this
  const onPick = useRef<(name: string) => void>(() => {});

  /** A count or a country was picked: fly there and show its titles; picking it again closes them */
  const pick = (name: string) => {
    const c = placed.find((p) => p.name === name);
    if (!c) return;
    if (selected === name) {
      setSelected(null);
      api.current?.highlight(null);
      setStatus("");
      return;
    }
    setSelected(name);
    api.current?.highlight(name);
    if (c.center) {
      api.current?.flyTo(c);
      setStatus(`${c.name}: ${c.count} yapım`);
    } else setStatus(`${c.name}: ${c.count} yapım (haritada görünmeyecek kadar küçük)`);
  };
  useEffect(() => {
    onPick.current = pick;
  });

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    let cancelled = false;
    let frame = 0;

    (async () => {
      const topo = (await import("world-atlas/countries-110m.json")).default as unknown as Topology<{
        countries: GeometryCollection;
      }>;
      if (cancelled) return;
      const shapes = feature(topo, topo.objects.countries).features;
      const byNumeric = new Map(shapes.map((f) => [String(f.id).padStart(3, "0"), f]));
      const mine = countries.map((c) => {
        const shape = c.numeric ? byNumeric.get(c.numeric) : undefined;
        return { ...c, center: shape ? (geoCentroid(shape) as [number, number]) : null };
      });
      setPlaced(mine);
      setStatus("");
      const colorOf = new Map(mine.filter((c) => c.numeric).map((c) => [c.numeric!, c.color]));

      // Start over my most visited country
      const first = mine.find((c) => c.center)?.center ?? [127, 30];
      const home: [number, number] = [-first[0], -Math.max(-50, Math.min(50, first[1]))];
      const projection = geoOrthographic().scale(R).translate([C, C]).rotate(home).clipAngle(90);
      const path = geoPath(projection);
      let zoom = 1;

      const el = (name: string, attrs: Record<string, string | number>, parent: Element = svg) => {
        const node = document.createElementNS(SVG_NS, name);
        for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
        parent.appendChild(node);
        return node;
      };
      svg.replaceChildren();
      const clip = el("clipPath", { id: "globe-frame" }, el("defs", {}));
      el("circle", { cx: C, cy: C, r: R }, clip);
      const root = el("g", { "clip-path": "url(#globe-frame)" });
      const ocean = el("circle", { cx: C, cy: C, fill: "#E7EEF0" }, root);
      const grid = el("path", { fill: "none", stroke: "#D5DEE1", "stroke-width": 0.5 }, root);
      const land = shapes.map((f) =>
        el("path", { fill: colorOf.get(String(f.id).padStart(3, "0")) ?? LAND, stroke: "#B9AE9C", "stroke-width": 0.4 }, root),
      );
      el("circle", { cx: C, cy: C, r: R, fill: "none", stroke: INK, "stroke-width": 1.2 });
      // Each count is a button: tap, or focus and press Enter / Space
      const pins = mine
        .filter((c) => c.center)
        .map((c) => {
          const g = el("g", {
            role: "button",
            tabindex: 0,
            "aria-label": `${c.name}, ${c.count} yapım`,
            "data-pin": c.name,
            class: "cursor-pointer outline-none",
          }, root);
          const dot = el("circle", { r: 11, fill: "#FFFDF8", stroke: INK, "stroke-width": 1.2 }, g);
          const t = el("text", {
            "text-anchor": "middle",
            dy: "0.35em",
            "font-size": 12,
            "font-weight": 700,
            fill: INK,
            "pointer-events": "none",
          }, g);
          t.textContent = String(c.count);
          g.addEventListener("keydown", (e) => {
            const key = (e as KeyboardEvent).key;
            if (key === "Enter" || key === " ") {
              e.preventDefault();
              onPick.current(c.name);
            }
          });
          g.addEventListener("focus", () => dot.setAttribute("stroke-width", "2.5"));
          g.addEventListener("blur", () => dot.setAttribute("stroke-width", "1.2"));
          return { g, dot, text: t, name: c.name, center: c.center! };
        });
      const highlight = (name: string | null) => {
        for (const p of pins) {
          const on = p.name === name;
          p.dot.setAttribute("fill", on ? INK : "#FFFDF8");
          p.text.setAttribute("fill", on ? "#FFFDF8" : INK);
          p.dot.setAttribute("r", on ? "13" : "11");
        }
      };

      const draw = () => {
        projection.scale(R * zoom);
        ocean.setAttribute("r", String(R * zoom));
        grid.setAttribute("d", path(geoGraticule10()) ?? "");
        shapes.forEach((f, i) => land[i].setAttribute("d", path(f as GeoPermissibleObjects) ?? ""));
        const [lambda, phi] = projection.rotate();
        const front: [number, number] = [-lambda, -phi];
        for (const p of pins) {
          const xy = projection(p.center);
          const visible = xy && geoDistance(p.center, front) < Math.PI / 2 - 0.05;
          p.g.setAttribute("opacity", visible ? "1" : "0");
          if (xy) p.g.setAttribute("transform", `translate(${xy[0]},${xy[1]})`);
        }
      };
      draw();

      // Turning by itself, unless the visitor asked for less motion; any touch stops it
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let spinning = !reduce;
      let last = performance.now();
      let flight: { from: number[]; to: number[]; z0: number; z1: number; start: number } | null = null;
      const loop = (now: number) => {
        if (flight) {
          const t = Math.min(1, (now - flight.start) / 700);
          const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
          const lerp = (a: number, b: number) => a + (b - a) * e;
          projection.rotate([lerp(flight.from[0], flight.to[0]), lerp(flight.from[1], flight.to[1])]);
          zoom = lerp(flight.z0, flight.z1);
          draw();
          if (t === 1) flight = null;
        } else if (spinning) {
          const [lambda, phi] = projection.rotate();
          projection.rotate([lambda + (now - last) * 0.006, phi]);
          draw();
        }
        last = now;
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);

      const go = (rotate: [number, number], z: number) => {
        spinning = false;
        const from = projection.rotate();
        // Take the short way round
        const to = [from[0] + ((((rotate[0] - from[0]) % 360) + 540) % 360) - 180, rotate[1]];
        if (reduce) {
          projection.rotate([to[0], to[1]]);
          zoom = z;
          draw();
        } else flight = { from, to, z0: zoom, z1: z, start: performance.now() };
      };
      api.current = {
        flyTo: (c) => c.center && go([-c.center[0], -c.center[1]], Math.max(zoom, 3)),
        zoomBy: (f) => go([projection.rotate()[0], projection.rotate()[1]], Math.max(1, Math.min(MAX_ZOOM, zoom * f))),
        reset: () => go(home, 1),
        highlight,
      };

      // Drag to turn (slower when zoomed in), two fingers to zoom
      const pointers = new Map<number, [number, number]>();
      let pinch: { distance: number; zoom: number } | null = null;
      // A tap on a count (pressed and let go without dragging) picks it
      let press: { pin: string | null; x: number; y: number } | null = null;
      const distance = () => {
        const [a, b] = [...pointers.values()];
        return Math.hypot(a[0] - b[0], a[1] - b[1]);
      };
      svg.onpointerdown = (e) => {
        const pin = (e.target as Element).closest("[data-pin]")?.getAttribute("data-pin") ?? null;
        press = pointers.size === 0 ? { pin, x: e.clientX, y: e.clientY } : null;
        svg.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, [e.clientX, e.clientY]);
        spinning = false;
        flight = null;
        if (pointers.size === 2) pinch = { distance: distance(), zoom };
      };
      svg.onpointermove = (e) => {
        const prev = pointers.get(e.pointerId);
        if (!prev) return;
        pointers.set(e.pointerId, [e.clientX, e.clientY]);
        if (pointers.size === 2 && pinch) {
          zoom = Math.max(1, Math.min(MAX_ZOOM, (pinch.zoom * distance()) / pinch.distance));
        } else {
          const [lambda, phi] = projection.rotate();
          const k = 0.4 / zoom;
          projection.rotate([lambda + (e.clientX - prev[0]) * k, Math.max(-80, Math.min(80, phi - (e.clientY - prev[1]) * k))]);
        }
        draw();
      };
      svg.onpointerup = (e) => {
        if (press?.pin && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 5) onPick.current(press.pin);
        press = null;
        pointers.delete(e.pointerId);
        if (pointers.size < 2) pinch = null;
      };
      svg.onpointercancel = (e) => {
        press = null;
        pointers.delete(e.pointerId);
        if (pointers.size < 2) pinch = null;
      };
      // The wheel alone keeps scrolling the page; with Ctrl/⌘ it zooms
      svg.onwheel = (e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        spinning = false;
        zoom = Math.max(1, Math.min(MAX_ZOOM, zoom * Math.exp(-e.deltaY * 0.002)));
        draw();
      };
    })().catch(() => setStatus("Harita şu an yüklenemedi."));

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [countries]);

  const chosen = placed.find((c) => c.name === selected) ?? null;
  const zoomButton =
    "flex h-8 w-8 items-center justify-center rounded-full border border-line bg-card text-ink hover:border-ink-soft";

  return (
    <div className="grid items-center gap-5 sm:grid-cols-[300px_minmax(0,1fr)]">
      <div className="relative mx-auto w-[300px] max-w-full">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={`Dünya küresi: ${countries.map((c) => `${c.name} ${c.count}`).join(", ")}`}
          className="block w-full cursor-grab touch-none active:cursor-grabbing"
        />
        <div className="absolute bottom-1 right-0 flex flex-col gap-1.5">
          <button type="button" aria-label="Yakınlaştır" className={zoomButton} onClick={() => api.current?.zoomBy(1.6)}>
            +
          </button>
          <button type="button" aria-label="Uzaklaştır" className={zoomButton} onClick={() => api.current?.zoomBy(1 / 1.6)}>
            −
          </button>
          <button
            type="button"
            aria-label="Küreyi baştaki hâline getir"
            className={zoomButton}
            onClick={() => {
              api.current?.reset();
              api.current?.highlight(null);
              setSelected(null);
              setStatus("");
            }}
          >
            ↺
          </button>
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-bold text-ink-soft">Ülkeler · tıklayınca küre oraya gider</h3>
        <ul className="flex flex-wrap gap-1.5">
          {placed.map((c) => (
            <li key={c.name}>
              <button
                type="button"
                aria-pressed={selected === c.name}
                onClick={() => pick(c.name)}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${
                  selected === c.name ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink-soft"
                }`}
              >
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: c.color }} />
                {c.name} · {c.count}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-ink-soft">Bilgisayarda Ctrl (Mac&apos;te ⌘) + tekerlek, telefonda iki parmakla da yakınlaşır.</p>
        <p aria-live="polite" aria-atomic="true" className="mt-1 min-h-4 text-xs text-ink-soft">
          {status}
        </p>
      </div>

      {/* The picked country's titles, under the globe */}
      {chosen && (
        <div className="sm:col-span-2">
          <h3 className="mb-2 font-serif text-lg">
            {chosen.name} <span className="text-sm text-ink-soft">· {chosen.count} yapım</span>
          </h3>
          <ul className="flex flex-wrap gap-3">
            {chosen.titles.map((t) => (
              <li key={t.id}>
                <Link href={`/titles/${t.id}`} className="group flex w-[76px] flex-col gap-1">
                  <Poster
                    path={t.posterPath}
                    title={t.title}
                    width={76}
                    className="transition-transform group-hover:-translate-y-0.5 group-hover:-rotate-1"
                  />
                  <span className="line-clamp-2 text-xs font-semibold leading-snug">{t.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
